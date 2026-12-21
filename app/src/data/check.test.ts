import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { days } from '../engine/__fixtures__/weather';
import { GEAR, INPUT, PROFILE } from '../engine/__fixtures__/scenario';
import { checkIsDue, latestCheck, runCheck } from './check';
import { PhotoDB } from './db';
import { choose, computePlan, getCurrentPlan, planIsStale, weekendKey } from './planner';
import { listSpots, saveGear, saveInput, saveProfile } from './repositories';
import type { RoutingFetch } from './routing';
import { pointKey } from './weatherService';

let n = 0;
const offline: RoutingFetch = async () => {
  throw new Error('offline');
};
const FRI_NOON = new Date('2026-12-11T11:00:00Z');
const FRI_EVE = new Date('2026-12-11T17:30:00Z');
const SUN_MORNING = new Date('2026-12-13T05:30:00Z');

async function fill(db: PhotoDB, at: Date, patch = {}) {
  const base = { cloudCover: 35, cloudHigh: 40, cloudMid: 20, ...patch };
  const rows = (await listSpots(db)).flatMap((s) => [s.point, ...(s.valley ? [s.valley] : [])]).map((p) => ({ key: pointKey(p), fetchedAt: at.toISOString(), days: days('2026-12-10', 6, base) }));
  await db.weatherCache.bulkPut(rows);
  await db.settings.put({ key: 'kp', value: { fetchedAt: at.toISOString(), entries: [] } });
}

async function planned() {
  const db = new PhotoDB(`check-${++n}`);
  await saveProfile(db, PROFILE);
  await saveGear(db, GEAR);
  await saveInput(db, { ...INPUT, allowOvernight: false, windows: { sat: [], sun: ['sunrise', 'sunset'] } });
  await fill(db, FRI_NOON);
  const plan = await computePlan(db, { now: FRI_NOON, routingFetch: offline });
  const s = plan.result.suggestions[0]!;
  await choose(db, plan.weekend, s);
  return { db, s };
}

describe('check of the chosen plan', () => {
  it('a plan for Sunday is still there on Sunday (stored under the Saturday)', async () => {
    const { db, s } = await planned();
    expect(weekendKey({ sun: '2026-12-13' })).toBe('2026-12-12');
    const sunday = await getCurrentPlan(db, SUN_MORNING);
    expect(sunday?.chosen?.id).toBe(s.id);
    expect(planIsStale(sunday, sunday!.input, SUN_MORNING)).toBe(true);
    await fill(db, SUN_MORNING);
    const again = await computePlan(db, { now: SUN_MORNING, routingFetch: offline });
    expect(again.chosen?.id).toBe(s.id);
  });

  it('is due on the eve, stores its result and is not repeated at once', async () => {
    const { db } = await planned();
    const sat = new Date('2026-12-12T16:30:00Z');
    expect(checkIsDue(await getCurrentPlan(db, FRI_EVE), FRI_EVE)).toBe(false); // Sunday's plan: eve is Saturday
    expect(checkIsDue(await getCurrentPlan(db, sat), sat)).toBe(true);
    await fill(db, sat);
    const r = await runCheck(db, { now: sat, routingFetch: offline });
    if (r.status !== 'checked') throw new Error(r.status);
    expect(r.check).toMatchObject({ kind: 'evening', result: { status: 'holds' } });
    const plan = await getCurrentPlan(db, sat);
    expect(latestCheck(plan)?.at).toBe(sat.toISOString());
    expect(checkIsDue(plan, sat)).toBe(false);
  });

  it('worse weather: switch; no weather at all: neither yes nor no', async () => {
    const { db, s } = await planned();
    const sat = new Date('2026-12-12T16:30:00Z');
    await fill(db, sat, { cloudCover: 100, cloudLow: 100, cloudMid: 100, cloudHigh: 100, precipitation: 2, windGusts: 80, visibility: 1500 });
    const r = await runCheck(db, { now: sat, routingFetch: offline });
    if (r.status !== 'checked') throw new Error(r.status);
    expect(s.shoots[0]!.genre === 'street' ? ['holds', 'switch'] : ['switch']).toContain(r.check.result.status);

    const later = new Date('2026-12-12T20:00:00Z');
    const old = globalThis.fetch;
    globalThis.fetch = (async () => {
      throw new Error('offline');
    }) as typeof fetch;
    const off = await runCheck(db, { now: later, routingFetch: offline });
    globalThis.fetch = old;
    if (off.status !== 'checked') throw new Error(off.status);
    expect(off.check.result.status).toBe('unknown');
  });
});
