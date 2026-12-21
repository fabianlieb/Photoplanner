// Runs the evening / morning check of the chosen plan: fresh weather → engine → stored with the plan.

import { checkKind, checkPlan, isCheckTime, isOver } from '../engine/check';
import { THRESHOLDS } from '../engine/thresholds';
import type { Suggestion } from '../engine/types';
import { zurichMinutes, zurichToday } from '../engine/util';
import type { PhotoDB, PlanCheck, WeekendPlan } from './db';
import { currentWeekend, getCurrentPlan, prepare } from './planner';
import type { RoutingFetch } from './routing';

/** Checks kept per weekend. */
const KEEP = 10;

export type CheckOutcome =
  | { status: 'noPlan' }
  | { status: 'over'; plan: WeekendPlan; chosen: Suggestion }
  | { status: 'checked'; plan: WeekendPlan; chosen: Suggestion; check: PlanCheck; error?: string };

/** The newest check of the plan that is chosen now. */
export const latestCheck = (plan: WeekendPlan | undefined): PlanCheck | undefined => [...(plan?.checks ?? [])].reverse().find((c) => c.planId === plan?.chosen?.id);

/** Time for a check that runs by itself: on the eve or the day itself, and none in the last hours. */
export function checkIsDue(plan: WeekendPlan | undefined, now: Date = new Date()): boolean {
  if (!plan?.chosen) return false;
  const today = zurichToday(now);
  if (!isCheckTime(plan.chosen, today, zurichMinutes(now, today))) return false;
  const last = latestCheck(plan);
  return !last || last.result.status === 'unknown' || now.getTime() - Date.parse(last.at) > THRESHOLDS.check.repeatHours * 3600000;
}

export async function runCheck(db: PhotoDB, opts: { now?: Date; routingFetch?: RoutingFetch; force?: boolean } = {}): Promise<CheckOutcome> {
  const now = opts.now ?? new Date();
  const today = zurichToday(now);
  const plan = await getCurrentPlan(db, now);
  const chosen = plan?.chosen;
  if (!plan || !chosen) return { status: 'noPlan' };
  if (isOver(chosen, today, zurichMinutes(now, today))) return { status: 'over', plan, chosen };

  const planB = plan.result.planB;
  const include = new Set([...chosen.shoots, ...(planB?.shoots ?? [])].map((sh) => sh.spotId));
  const { ctx, weather } = await prepare(db, {
    input: plan.input,
    startPoint: plan.startPoint,
    days: currentWeekend(now),
    now,
    include,
    weatherMaxAgeMinutes: opts.force ? 0 : THRESHOLDS.check.weatherMaxAgeMinutes,
    liftMaxAgeHours: THRESHOLDS.check.liftMaxAgeHours,
    ...(opts.routingFetch ? { routingFetch: opts.routingFetch } : {}),
  });
  // Without current weather the check says nothing – better no answer than an old one.
  const check: PlanCheck = {
    at: now.toISOString(),
    kind: checkKind(chosen, today),
    planId: chosen.id,
    result: weather.error ? { status: 'unknown' } : checkPlan(ctx, chosen, today, planB),
  };
  // Read again: the plan may have been recomputed or changed while the weather was loading.
  const stored = (await db.plans.get(plan.weekend)) ?? plan;
  const next: WeekendPlan = { ...stored, checks: [...(stored.checks ?? []), check].slice(-KEEP) };
  await db.plans.put(next);
  return { status: 'checked', plan: next, chosen, check, ...(weather.error ? { error: weather.error } : {}) };
}
