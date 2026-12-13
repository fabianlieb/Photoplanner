// Computes and stores the weekend plan: profile + gear + spots + weather → engine → IndexedDB.

import { maxTravelMinutes, suggest } from '../engine/suggest';
import { THRESHOLDS } from '../engine/thresholds';
import { travelFor } from '../engine/travel';
import type { DayKey, Genre, IsoDate, LatLon, StartPoint, Suggestion, WeekendInput } from '../engine/types';
import { upcomingWeekend, zurichHour, zurichMinutes, zurichToday } from '../engine/util';
import type { PhotoDB, WeekendPlan } from './db';
import { getGear, getInput, getProfile, listSpots } from './repositories';
import { attachRoutedTravel, type RoutingFetch } from './routing';
import { loadKp } from './aurora';
import { fogOutlook, type FogOutlook } from '../engine/fogSea';
import { loadWeather } from './weatherService';

/** A plan older than this is recomputed when the home screen opens, hours. */
export const PLAN_MAX_AGE_HOURS = 3;

export class NoStartPointError extends Error {
  constructor() {
    super('no start point');
    this.name = 'NoStartPointError';
  }
}

/** The weekend the app looks at. On Sunday evening (from 18:00) the next one. */
export function currentWeekend(now: Date = new Date()): Partial<Record<DayKey, IsoDate>> {
  const today = zurichToday(now);
  const days = upcomingWeekend(today);
  if (days.sat === undefined && zurichHour(now) >= 18) {
    const [y, m, d] = today.split('-').map(Number);
    const nextSat = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + 6)).toISOString().slice(0, 10);
    return upcomingWeekend(nextSat);
  }
  return days;
}

export const weekendKey = (days: Partial<Record<DayKey, IsoDate>>): IsoDate => (days.sat ?? days.sun) as IsoDate;

export function resolveStartPoint(input: WeekendInput, startPoints: StartPoint[], here?: LatLon): StartPoint | undefined {
  if (input.startPointId === 'here') return here ? { id: 'here', name: 'here', lat: here.lat, lon: here.lon } : startPoints[0];
  return startPoints.find((s) => s.id === input.startPointId) ?? startPoints[0];
}

export async function getCurrentPlan(db: PhotoDB, now: Date = new Date()): Promise<WeekendPlan | undefined> {
  return db.plans.get(weekendKey(currentWeekend(now)));
}

export function planIsStale(plan: WeekendPlan | undefined, input: WeekendInput, now: Date = new Date()): boolean {
  if (!plan) return true;
  if (JSON.stringify(plan.input) !== JSON.stringify(input)) return true;
  return now.getTime() - Date.parse(plan.createdAt) > PLAN_MAX_AGE_HOURS * 3600000;
}

export async function computePlan(db: PhotoDB, opts: { now?: Date; force?: boolean; here?: LatLon; routingFetch?: RoutingFetch } = {}): Promise<WeekendPlan> {
  const now = opts.now ?? new Date();
  const [profile, gear, input, allSpots] = await Promise.all([getProfile(db), getGear(db), getInput(db), listSpots(db)]);
  const startPoint = resolveStartPoint(input, profile.startPoints, opts.here);
  if (!startPoint) throw new NoStartPointError();

  const days = currentWeekend(now);
  const weekend = weekendKey(days);
  const enabled = (Object.keys(profile.genres) as Genre[]).filter((g) => profile.genres[g].enabled);
  // Spots roughly within reach get real travel times (OSRM / timetable, cached); only those really within
  // reach get a weather request. The engine checks travel again in detail.
  const limit = maxTravelMinutes(input, input.allowOvernight);
  const near = allSpots.filter(
    (s) => !s.hidden && enabled.some((g) => s.genres[g]) && travelFor(s, startPoint, input.travelMode).minutes <= limit * THRESHOLDS.routing.prefilterFactor,
  );
  const routed = await attachRoutedTravel(db, near, startPoint, input.travelMode, {
    now,
    fetchMissing: true,
    ...(days.sat || days.sun ? { date: (days.sat ?? days.sun) as IsoDate } : {}),
    priority: near.filter((s) => s.favorite).map((s) => s.id),
    ...(opts.routingFetch ? { fetchFn: opts.routingFetch } : {}),
  });
  const spots = routed.filter((s) => travelFor(s, startPoint, input.travelMode).minutes <= limit);

  const [weather, kp] = await Promise.all([loadWeather(db, spots, { now, forceRefresh: opts.force === true }), loadKp(db, now)]);
  const today = zurichToday(now);
  const result = suggest({
    input,
    profile,
    gear,
    spots,
    weather: weather.weather,
    days,
    startPoint,
    kp,
    ...(today === days.sat || today === days.sun ? { now: { date: today, minutes: zurichMinutes(now, today) } } : {}),
  });

  const fog = (['sat', 'sun'] as const)
    .map((k) => days[k])
    .filter((d): d is IsoDate => !!d)
    .map((d) => fogOutlook(spots, weather.weather, d))
    .filter((f): f is FogOutlook => !!f);

  const previous = await db.plans.get(weekend);
  const plan: WeekendPlan = {
    weekend,
    createdAt: now.toISOString(),
    computedOn: today,
    input,
    startPoint,
    result,
    ...(previous?.chosen ? { chosen: previous.chosen } : {}),
    ...(previous?.packed ? { packed: previous.packed } : {}),
    weather: {
      ...(weather.fetchedAt ? { fetchedAt: weather.fetchedAt } : {}),
      fromStaleCache: weather.fromStaleCache,
      ...(weather.error ? { error: weather.error } : {}),
    },
    ...(fog.length ? { fog } : {}),
  };
  await db.plans.put(plan);
  return plan;
}

/** A suggestion of the plan by id: the suggestions, Plan B or the chosen snapshot. */
export function findSuggestion(plan: WeekendPlan | undefined, id: string): Suggestion | undefined {
  if (!plan) return undefined;
  return [...plan.result.suggestions, ...(plan.result.planB ? [plan.result.planB] : []), ...(plan.chosen ? [plan.chosen] : [])].find((s) => s.id === id);
}

export async function choose(db: PhotoDB, weekend: IsoDate, s: Suggestion | undefined): Promise<void> {
  const plan = await db.plans.get(weekend);
  if (!plan) return;
  if (s) plan.chosen = s;
  else delete plan.chosen;
  await db.plans.put(plan);
}

export async function setPacked(db: PhotoDB, weekend: IsoDate, suggestionId: string, refs: string[]): Promise<void> {
  const plan = await db.plans.get(weekend);
  if (!plan) return;
  plan.packed = { ...plan.packed, [suggestionId]: refs };
  await db.plans.put(plan);
}
