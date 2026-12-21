// Computes and stores the weekend plan: profile + gear + spots + weather → engine → IndexedDB.

import { maxTravelMinutes, suggest, type PlanContext } from '../engine/suggest';
import { THRESHOLDS } from '../engine/thresholds';
import { travelFor } from '../engine/travel';
import type { DayKey, Genre, IsoDate, LatLon, StartPoint, Suggestion, WeekendInput } from '../engine/types';
import { addDays, upcomingWeekend, zurichHour, zurichMinutes, zurichToday } from '../engine/util';
import type { PhotoDB, WeekendPlan } from './db';
import { getGear, getInput, getProfile, listSpots } from './repositories';
import { attachRoutedTravel, type RoutingFetch } from './routing';
import { loadKp } from './aurora';
import { attachLiftTimes, PLAN_BUDGET_MS } from './lifts';
import { fogOutlook, type FogOutlook } from '../engine/fogSea';
import { loadWeather, type WeatherLoadResult } from './weatherService';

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

/** Plans are stored under the weekend's Saturday – also on the Sunday itself, so a chosen plan stays until it is over. */
export const weekendKey = (days: Partial<Record<DayKey, IsoDate>>): IsoDate => days.sat ?? addDays(days.sun as IsoDate, -1);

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
  // Made without new weather: try again at the next opening, not only after hours.
  if (plan.weather?.error && globalThis.navigator?.onLine !== false) return true;
  // A new day: windows that are over drop out.
  if (plan.computedOn !== zurichToday(now)) return true;
  return now.getTime() - Date.parse(plan.createdAt) > PLAN_MAX_AGE_HOURS * 3600000;
}

interface PrepareOptions {
  input: WeekendInput;
  startPoint: StartPoint;
  days: Partial<Record<DayKey, IsoDate>>;
  now: Date;
  force?: boolean;
  weatherMaxAgeMinutes?: number;
  liftMaxAgeHours?: number;
  /** Spots that must be in the context even outside the limits (the chosen plan). */
  include?: ReadonlySet<string>;
  routingFetch?: RoutingFetch;
}

/** Profile, gear, reachable spots with travel times, weather and Kp forecast → the engine's context. */
export async function prepare(db: PhotoDB, o: PrepareOptions): Promise<{ ctx: PlanContext; weather: WeatherLoadResult }> {
  const { input, startPoint, days, now } = o;
  const [profile, gear, allSpots] = await Promise.all([getProfile(db), getGear(db), listSpots(db)]);
  const enabled = (Object.keys(profile.genres) as Genre[]).filter((g) => profile.genres[g].enabled);
  // Spots roughly within reach get real travel times (OSRM / timetable, cached); only those really within
  // reach get a weather request. The engine checks travel again in detail.
  const limit = maxTravelMinutes(input, input.allowOvernight);
  const near = allSpots.filter(
    (s) =>
      o.include?.has(s.id) ||
      (!s.hidden && enabled.some((g) => s.genres[g]) && travelFor(s, startPoint, input.travelMode).minutes <= limit * THRESHOLDS.routing.prefilterFactor),
  );
  const routed = await attachRoutedTravel(db, near, startPoint, input.travelMode, {
    now,
    fetchMissing: true,
    ...(days.sat || days.sun ? { date: (days.sat ?? days.sun) as IsoDate } : {}),
    priority: near.filter((s) => s.favorite || o.include?.has(s.id)).map((s) => s.id),
    ...(o.routingFetch ? { fetchFn: o.routingFetch } : {}),
  });
  const within = routed.filter((s) => o.include?.has(s.id) || travelFor(s, startPoint, input.travelMode).minutes <= limit);

  const [spots, weather, kp] = await Promise.all([
    attachLiftTimes(db, within, [days.sat, days.sun].filter((d): d is IsoDate => !!d), {
      now,
      budgetMs: PLAN_BUDGET_MS,
      ...(o.liftMaxAgeHours !== undefined ? { maxAgeHours: o.liftMaxAgeHours } : {}),
      ...(o.routingFetch ? { fetchFn: o.routingFetch } : {}),
    }),
    loadWeather(db, within, { now, forceRefresh: o.force === true, ...(o.weatherMaxAgeMinutes !== undefined ? { maxAgeMinutes: o.weatherMaxAgeMinutes } : {}) }),
    loadKp(db, now),
  ]);
  const today = zurichToday(now);
  return {
    weather,
    ctx: {
      input,
      profile,
      gear,
      spots,
      weather: weather.weather,
      days,
      startPoint,
      kp,
      ...(today === days.sat || today === days.sun ? { now: { date: today, minutes: zurichMinutes(now, today) } } : {}),
    },
  };
}

export async function computePlan(db: PhotoDB, opts: { now?: Date; force?: boolean; here?: LatLon; routingFetch?: RoutingFetch } = {}): Promise<WeekendPlan> {
  const now = opts.now ?? new Date();
  const [profile, input] = await Promise.all([getProfile(db), getInput(db)]);
  const startPoint = resolveStartPoint(input, profile.startPoints, opts.here);
  if (!startPoint) throw new NoStartPointError();

  const days = currentWeekend(now);
  const weekend = weekendKey(days);
  const { ctx, weather } = await prepare(db, { input, startPoint, days, now, force: opts.force === true, ...(opts.routingFetch ? { routingFetch: opts.routingFetch } : {}) });
  const { spots } = ctx;
  const today = zurichToday(now);
  const result = suggest(ctx);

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
    ...(previous?.checks ? { checks: previous.checks } : {}),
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
