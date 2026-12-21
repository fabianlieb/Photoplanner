// Evening check (and morning check on the day itself): the chosen plan is scored again with the newest weather.
// «The plan holds» or «switch», with what changed and the best alternative. Follows the Weekendplanner's check.

import { evaluate, optionId, toSingle, type Option, type PlanContext } from './suggest';
import { THRESHOLDS } from './thresholds';
import type { ConditionFacts, ExclusionReason, Genre, IsoDate, LightWindow, Minutes, Shoot, Suggestion, Text } from './types';
import { addDays } from './util';

export type ChangedFact = 'cloud' | 'lowCloud' | 'precip' | 'wind' | 'fogSea';

export interface FactChange {
  fact: ChangedFact;
  from: number;
  to: number;
}

/** One shoot of the plan, then and now. */
export interface ShootCheck {
  spotId: string;
  genre: Genre;
  date: IsoDate;
  window: LightWindow;
  before: number;
  /** Undefined: no longer possible (see `reason`) or no weather. */
  after?: number;
  facts?: ConditionFacts;
  changes: FactChange[];
  holds: boolean;
  reason?: ExclusionReason;
}

export interface CheckResult {
  status: 'holds' | 'switch';
  shoots: ShootCheck[];
  /** Why to switch. */
  reason?: Text;
  alternative?: Suggestion;
}

export type CheckKind = 'early' | 'evening' | 'morning';

/** Is the plan over (all shoots done)? */
export function isOver(s: Suggestion, today: IsoDate, minutes: Minutes): boolean {
  const last = s.shoots[s.shoots.length - 1];
  if (!last) return true;
  return last.date < today || (last.date === today && minutes >= last.onSpot.end);
}

export function checkKind(s: Suggestion, today: IsoDate): CheckKind {
  const next = s.shoots.find((sh) => sh.date >= today) ?? s.shoots[0];
  if (!next) return 'early';
  return next.date === today ? 'morning' : addDays(today, 1) === next.date ? 'evening' : 'early';
}

/** The check runs by itself from 16:00 on the eve until the last shoot starts. */
export function isCheckTime(s: Suggestion, today: IsoDate, minutes: Minutes): boolean {
  if (isOver(s, today, minutes)) return false;
  const kind = checkKind(s, today);
  if (kind === 'evening') return minutes >= THRESHOLDS.check.eveFromHour * 60;
  return kind === 'morning';
}

export function factChanges(a: ConditionFacts, b: ConditionFacts): FactChange[] {
  const c = THRESHOLDS.check.change;
  const pairs: [ChangedFact, number, number, number][] = [
    ['fogSea', a.fogSea ?? 0, b.fogSea ?? 0, c.fogSea],
    ['precip', a.precipSum, b.precipSum, c.precip],
    ['cloud', a.cloudMean, b.cloudMean, c.cloud],
    ['lowCloud', a.lowCloudMean, b.lowCloudMean, c.lowCloud],
    ['wind', a.gustMax, b.gustMax, c.wind],
  ];
  return pairs.filter(([, from, to, min]) => Math.abs(to - from) >= min).map(([fact, from, to]) => ({ fact, from, to }));
}

const REASON_KEY: Partial<Record<ExclusionReason, string>> = {
  liftClosed: 'check.reason.lift',
  noGear: 'check.reason.gear',
  focalTooShort: 'check.reason.gear',
};

function checkShoot(sh: Shoot, options: Option[], dropped: Map<string, ExclusionReason>): ShootCheck {
  const c = THRESHOLDS.check;
  const id = optionId(sh);
  const now = options.find((o) => o.id === id);
  const base = { spotId: sh.spotId, genre: sh.genre, date: sh.date, window: sh.window, before: sh.conditions.score };
  if (!now) {
    const reason = dropped.get(id);
    return { ...base, changes: [], holds: false, ...(reason ? { reason } : {}) };
  }
  const after = now.shoot.conditions.score;
  return {
    ...base,
    after,
    facts: now.shoot.conditions.facts,
    changes: factChanges(sh.conditions.facts, now.shoot.conditions.facts),
    holds: after >= c.stillGood || (after >= THRESHOLDS.scoring.minConditionScore && base.before - after <= c.maxDrop),
  };
}

/**
 * `ctx`: the plan's settings with fresh weather; its spots must include the plan's own. `now` in the context keeps
 * alternatives that can no longer be reached out.
 */
export function checkPlan(ctx: PlanContext, plan: Suggestion, today: IsoDate, planB?: Suggestion): CheckResult {
  const own = new Set(plan.shoots.map((sh) => sh.spotId));
  // The plan's own shoots are scored without the settings that may have changed since (windows, focus, limits).
  const { now: _now, ...rest } = ctx;
  const mine = evaluate({ ...rest, spots: ctx.spots.filter((s) => own.has(s.id)), recheck: true });
  const shoots = plan.shoots.filter((sh) => sh.date >= today).map((sh) => checkShoot(sh, mine.options, mine.dropped));
  const failed = shoots.find((s) => !s.holds);
  if (!failed) return { status: 'holds', shoots };

  const reason: Text = { key: (failed.reason && REASON_KEY[failed.reason]) ?? (failed.after === undefined ? 'check.reason.other' : 'check.reason.weather') };
  const alternative = findAlternative(ctx, plan, failed, planB);
  return { status: 'switch', shoots, reason, ...(alternative ? { alternative } : {}) };
}

function findAlternative(ctx: PlanContext, plan: Suggestion, failed: ShootCheck, planB?: Suggestion): Suggestion | undefined {
  const c = THRESHOLDS.check;
  const first = plan.shoots[0];
  const valid = evaluate(ctx).options.filter((o) => !o.overnightOnly);
  if (plan.kind === 'twoDay' && first && failed.date !== first.date) {
    // Only the second day fails: do the first one as a day trip, if it is close enough and still ahead.
    const single = valid.find((o) => o.id === optionId(first));
    return single && toSingle(single);
  }
  const own = new Set(plan.shoots.map((sh) => sh.spotId));
  const min = Math.max(c.minAlternative, (failed.after ?? 0) + c.alternativeMargin);
  const candidates = valid.filter((o) => o.shoot.date === failed.date && !own.has(o.spot.id) && o.shoot.conditions.score >= min).sort((a, b) => b.score - a.score);
  const best = candidates[0];
  if (!best) return undefined;
  const known = planB?.shoots[0] ? candidates.find((o) => o.id === optionId(planB.shoots[0] as Shoot)) : undefined;
  return toSingle(known && best.score - known.score <= c.keepPlanBTolerance ? known : best);
}
