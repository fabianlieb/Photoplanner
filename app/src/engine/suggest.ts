// The decision engine, as in the Weekendplanner in four steps:
// 1. Exclusion (genre off, gear, season, window not ticked, travel, walk, timing)
// 2. Conditions (weather, sun and moon → 0–100)
// 3. Fit (interest, new spot, focus, travel, darkness)
// 4. Selection (3 different suggestions + Plan B; a two-day trip may replace the weakest)

import { conditions } from './conditions';
import { gearExclusion, kitFor } from './gear';
import { approachMinutes, planTiming, scheduleItems, type ShootTiming } from './schedule';
import { seasonFor } from './season';
import type { KpEntry } from './aurora';
import { THRESHOLDS } from './thresholds';
import { earliestDeparture, estimateMinutes, travelDestination, travelFor } from './travel';
import type {
  DayKey,
  DayWindows,
  ExclusionReason,
  Gear,
  Genre,
  IsoDate,
  LightWindow,
  Minutes,
  PlanResult,
  Profile,
  Shoot,
  Spot,
  SpotWeather,
  StartPoint,
  Suggestion,
  TravelTime,
  WeekendInput,
} from './types';
import { DAY_KEYS } from './types';
import { clamp, haversineKm } from './util';
import { computeDayWindows } from './windows';

export interface PlanContext {
  input: WeekendInput;
  profile: Profile;
  gear: Gear;
  spots: Spot[];
  weather: Record<string, SpotWeather>;
  days: Partial<Record<DayKey, IsoDate>>;
  startPoint: StartPoint;
  /** Planning on the weekend itself: windows that have started are skipped. */
  now?: { date: IsoDate; minutes: Minutes };
  /** Kp forecast for the aurora check. */
  kp?: readonly KpEntry[];
  /** Checking a chosen plan again: settings and limits (genres, windows, travel, walk) no longer matter. */
  recheck?: boolean;
}

/** A shoot that passed all filters, before selection. */
export interface Option {
  id: string;
  spot: Spot;
  shoot: Shoot;
  dw: DayWindows;
  travel: TravelTime;
  timing: ShootTiming;
  fit: number;
  score: number;
  /** Only reachable with the longer travel limit of a two-day trip. */
  overnightOnly: boolean;
}

const START_ELEVATION = 500;

export function maxTravelMinutes(input: WeekendInput, overnight = false): number {
  return input.maxTravelHours * 60 + (overnight ? THRESHOLDS.time.overnightExtraTravelMinutes : 0);
}

/** Light windows of the weekend at the start point (for the settings screen). */
export function weekendWindows(days: Partial<Record<DayKey, IsoDate>>, startPoint: StartPoint, profile: Pick<Profile, 'nightUntil'>): Partial<Record<DayKey, DayWindows>> {
  const out: Partial<Record<DayKey, DayWindows>> = {};
  for (const k of DAY_KEYS) {
    const date = days[k];
    if (date) out[k] = computeDayWindows(date, { lat: startPoint.lat, lon: startPoint.lon, elevation: START_ELEVATION }, profile.nightUntil);
  }
  return out;
}

export function fitScore(spot: Spot, genre: Genre, travel: number, ctx: Pick<PlanContext, 'profile' | 'input'>): number {
  const s = THRESHOLDS.scoring;
  let fit = s.interest[ctx.profile.genres[genre].interest];
  if ((spot.shotCount ?? 0) === 0) fit += s.newSpotBonus;
  if (ctx.input.focus === genre) fit += s.focusBonus;
  fit -= (travel / maxTravelMinutes(ctx.input)) * s.travelMalus;
  if (genre === 'astro' && spot.bortle !== undefined) fit += s.bortle[spot.bortle] ?? 0;
  return clamp(fit, 0, 100);
}

const combine = (condition: number, fit: number) => THRESHOLDS.scoring.conditionWeight * condition + THRESHOLDS.scoring.fitWeight * fit;

const canStayOvernight = ({ input, days }: Pick<PlanContext, 'input' | 'days'>) =>
  input.allowOvernight && !!days.sat && !!days.sun && input.windows.sat.length > 0 && input.windows.sun.length > 0;

export const optionId = (o: { spotId: string; genre: Genre; date: IsoDate; window: LightWindow }) => `${o.spotId}|${o.genre}|${o.date}|${o.window}`;

export interface Evaluation {
  options: Option[];
  excluded: Partial<Record<ExclusionReason, number>>;
  /** Why a single shoot was dropped, by `optionId` (only reasons that depend on the day or window). */
  dropped: Map<string, ExclusionReason>;
}

/** Steps 1–3: every shoot that passes the filters, with its conditions and score. */
export function evaluate(ctx: PlanContext): Evaluation {
  const { input, profile, gear, spots, weather, days, startPoint } = ctx;
  const excluded: Partial<Record<ExclusionReason, number>> = {};
  const dropped = new Map<string, ExclusionReason>();
  const drop = (r: ExclusionReason, id?: string) => {
    excluded[r] = (excluded[r] ?? 0) + 1;
    if (id) dropped.set(id, r);
  };
  // By train not before the first connections.
  const departFrom = { earliestStart: ctx.recheck ? -1440 : earliestDeparture(profile.earliestStart, input.travelMode) };
  const twoDayPossible = canStayOvernight(ctx);
  const limits = !ctx.recheck;
  const options: Option[] = [];

  for (const spot of spots) {
    if (limits && spot.hidden) {
      drop('hidden');
      continue;
    }
    const travel = travelFor(spot, startPoint, input.travelMode);
    for (const genre of Object.keys(spot.genres) as Genre[]) {
      const g = spot.genres[genre];
      if (!g) continue;
      if (limits && !profile.genres[genre].enabled) {
        drop('genreOff');
        continue;
      }
      if (limits && input.focus && input.focus !== genre) {
        drop('focus');
        continue;
      }
      const gearOut = gearExclusion(gear, genre, spot);
      if (gearOut) {
        drop(gearOut);
        continue;
      }
      if (limits && spot.walkMinutes > profile.maxWalkMinutes) {
        drop('walk');
        continue;
      }
      const overnightOnly = travel.minutes > maxTravelMinutes(input) && travel.minutes <= maxTravelMinutes(input, true);
      if (limits && travel.minutes > maxTravelMinutes(input, twoDayPossible)) {
        drop('travel');
        continue;
      }
      for (const day of DAY_KEYS) {
        const date = days[day];
        if (!date) continue;
        if (g.months && !g.months.includes(Number(date.slice(5, 7)))) {
          drop('season');
          continue;
        }
        const dw = computeDayWindows(date, spot.point, profile.nightUntil);
        for (const window of g.windows) {
          const id = optionId({ spotId: spot.id, genre, date, window });
          if (limits && !input.windows[day].includes(window)) {
            drop('windowNotTicked', id);
            continue;
          }
          const timing = planTiming(spot, dw, window, genre, travel.minutes, departFrom);
          if (typeof timing === 'string') {
            drop(timing, id);
            continue;
          }
          if (ctx.now && ctx.now.date === date && timing.departure < ctx.now.minutes + THRESHOLDS.time.readyMinutes) {
            drop('past', id);
            continue;
          }
          const w = weather[spot.id];
          const cond = w ? conditions({ genre, window, date, dw, spot, weather: w, ...(ctx.kp ? { kp: ctx.kp } : {}) }) : undefined;
          if (!cond) {
            drop('noWeather', id);
            continue;
          }
          if (limits && cond.score < THRESHOLDS.scoring.minConditionScore) {
            drop('weakConditions', id);
            continue;
          }
          const kit = kitFor(gear, { genre, window, spot, month: Number(date.slice(5, 7)) });
          const fit = fitScore(spot, genre, travel.minutes, ctx);
          // In season (rut, larch gold …): bonus on the total and the reason first.
          const season = seasonFor(spot, genre, date)[0];
          const condWithSeason = season ? { ...cond, reasons: [{ key: 'r.season', params: { item: `@season.${season.id}` } }, ...cond.reasons].slice(0, 3) } : cond;
          const shoot: Shoot = {
            spotId: spot.id,
            spotName: spot.name,
            ...(spot.nameDe ? { spotNameDe: spot.nameDe } : {}),
            genre,
            day,
            date,
            window,
            onSpot: timing.onSpot,
            conditions: condWithSeason,
            kit: kit.items,
            settings: kit.settings,
            ...(window === 'sunrise' ? { sunAzimuth: Math.round(dw.astro.sunriseAzimuth) } : window === 'sunset' ? { sunAzimuth: Math.round(dw.astro.sunsetAzimuth) } : {}),
          };
          options.push({ id, spot, shoot, dw, travel, timing, fit, score: combine(cond.score, fit) + (season?.bonus ?? 0), overnightOnly });
        }
      }
    }
  }

  return { options, excluded, dropped };
}

export function suggest(ctx: PlanContext): PlanResult {
  const { profile, days, startPoint } = ctx;
  const { options, excluded } = evaluate(ctx);
  const twoDayPossible = canStayOvernight(ctx);
  const singles = options.filter((o) => !o.overnightOnly).sort((a, b) => b.score - a.score);
  const picked = selectDiverse(singles);
  const suggestions: Suggestion[] = picked.map(toSingle);

  if (twoDayPossible) {
    // If the list is full, the two-day trip would replace the weakest suggestion: its spot is free again.
    const full = picked.length >= THRESHOLDS.selection.count;
    const keep = full ? picked.slice(0, -1) : picked;
    const two = bestTwoDay(options, ctx, keep);
    if (two) {
      const weakest = suggestions[suggestions.length - 1];
      if (!full) suggestions.push(two);
      else if (weakest && two.score >= weakest.score - THRESHOLDS.selection.twoDayTolerance) suggestions[suggestions.length - 1] = two;
    }
  }
  suggestions.sort((a, b) => b.score - a.score);

  const planB = choosePlanB(singles, suggestions);
  return { suggestions, ...(planB ? { planB } : {}), excluded, days: weekendWindows(days, startPoint, profile) };
}

// ---------------------------------------------------------------------------
// Selection

function selectDiverse(sorted: Option[]): Option[] {
  const s = THRESHOLDS.selection;
  const picked: Option[] = [];
  const pool = [...sorted];
  while (picked.length < s.count && pool.length > 0) {
    let best: Option | undefined;
    let bestValue = -Infinity;
    for (const o of pool) {
      if (picked.some((p) => p.spot.id === o.spot.id)) continue;
      let value = o.score;
      if (picked.some((p) => p.shoot.genre === o.shoot.genre)) value -= s.sameGenreMalus;
      if (picked.some((p) => p.shoot.date === o.shoot.date && p.shoot.window === o.shoot.window)) value -= s.sameSlotMalus;
      if (value > bestValue) {
        bestValue = value;
        best = o;
      }
    }
    if (!best) break;
    picked.push(best);
    pool.splice(pool.indexOf(best), 1);
  }
  // At least one new spot, if one is close enough.
  if (picked.length === s.count && !picked.some((p) => (p.spot.shotCount ?? 0) === 0)) {
    const weakest = picked[picked.length - 1] as Option;
    const fresh = sorted.find((o) => (o.spot.shotCount ?? 0) === 0 && !picked.some((p) => p.spot.id === o.spot.id));
    if (fresh && fresh.score >= weakest.score - s.newSpotTolerance) picked[picked.length - 1] = fresh;
  }
  return picked;
}

export function toSingle(o: Option): Suggestion {
  return {
    id: o.id,
    kind: 'single',
    shoots: [o.shoot],
    score: Math.round(o.score),
    conditionScore: o.shoot.conditions.score,
    isNew: (o.spot.shotCount ?? 0) === 0,
    travel: o.travel,
    departure: o.timing.departure,
    returnHome: o.timing.returnHome,
    schedule: scheduleItems(o.spot, o.dw, o.shoot.window, o.timing, { from: 'home', to: 'home' }),
  };
}

/** Plan B: a different spot, ideally a genre that does not depend on the same weather as suggestion 1. */
function choosePlanB(singles: Option[], suggestions: Suggestion[]): Suggestion | undefined {
  const first = suggestions[0]?.shoots[0];
  if (!first) return undefined;
  const used = new Set(suggestions.flatMap((s) => s.shoots.map((sh) => sh.spotId)));
  const robust: Genre[] = ['street', 'wildlife'];
  let best: Option | undefined;
  let bestValue = -Infinity;
  for (const o of singles) {
    if (used.has(o.spot.id)) continue;
    let value = o.score;
    if (o.shoot.date === first.date) value += 10;
    if (o.shoot.genre !== first.genre && robust.includes(o.shoot.genre) && !robust.includes(first.genre)) value += 15;
    else if (o.shoot.genre !== first.genre) value += 5;
    if (value > bestValue) {
      bestValue = value;
      best = o;
    }
  }
  return best ? { ...toSingle(best), id: `planB|${best.id}` } : undefined;
}

// ---------------------------------------------------------------------------
// Two-day trips: Saturday sunset/night + Sunday sunrise/day at spots close to each other

const DAY1: LightWindow[] = ['sunset', 'night'];
const DAY2: LightWindow[] = ['sunrise', 'day'];

function bestTwoDay(options: Option[], ctx: PlanContext, picked: Option[]): Suggestion | undefined {
  const t = THRESHOLDS.time;
  const firsts = options.filter((o) => o.shoot.day === 'sat' && DAY1.includes(o.shoot.window));
  const seconds = options.filter((o) => o.shoot.day === 'sun' && DAY2.includes(o.shoot.window));
  const usedSpots = new Set(picked.map((p) => p.spot.id));
  let best: Suggestion | undefined;
  for (const a of firsts) {
    if (usedSpots.has(a.spot.id)) continue;
    for (const b of seconds) {
      if (usedSpots.has(b.spot.id)) continue;
      if (haversineKm(a.spot.point, b.spot.point) > t.overnightMaxDistanceKm) continue;
      // Worth staying overnight: at least one spot is beyond a day trip, or the journey is long anyway.
      if (!a.overnightOnly && !b.overnightOnly && a.travel.minutes < t.overnightWorthTravelMinutes) continue;
      const between = a.spot.id === b.spot.id ? 0 : estimateMinutes(travelDestination(a.spot), travelDestination(b.spot), ctx.input.travelMode);
      const bTiming = planTiming(b.spot, b.dw, b.shoot.window, b.shoot.genre, between, { earliestStart: earliestDeparture(ctx.profile.earliestStart, ctx.input.travelMode) }, b.travel.minutes);
      if (typeof bTiming === 'string') continue;
      const aTiming = a.timing;
      const score = (a.score + b.score) / 2 + THRESHOLDS.selection.twoDayBonus;
      if (best && score <= best.score) continue;
      best = {
        id: `two|${a.id}|${b.id}`,
        kind: 'twoDay',
        shoots: [a.shoot, b.shoot],
        score: Math.round(score),
        conditionScore: Math.round((a.shoot.conditions.score + b.shoot.conditions.score) / 2),
        isNew: (a.spot.shotCount ?? 0) === 0 || (b.spot.shotCount ?? 0) === 0,
        travel: a.travel,
        departure: aTiming.departure,
        returnHome: bTiming.returnHome,
        schedule: [
          ...scheduleItems(a.spot, a.dw, a.shoot.window, aTiming, { day: 'sat', from: 'home', to: 'overnight' }),
          ...scheduleItems(b.spot, b.dw, b.shoot.window, bTiming, { day: 'sun', from: 'overnight', to: 'home' }),
        ],
      };
    }
  }
  return best;
}

/** For tests and the «why not» view: approach minutes of a spot. */
export const approach = approachMinutes;
