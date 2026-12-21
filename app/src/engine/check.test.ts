import { describe, expect, it } from 'vitest';
import { days } from './__fixtures__/weather';
import { GEAR, HOERNLI, HOME, IBERGEREGG, INPUT, NIEDERHORN, OLD_TOWN, PROFILE, SPOTS } from './__fixtures__/scenario';
import { checkKind, checkPlan, factChanges, isCheckTime, isOver } from './check';
import { suggest, type PlanContext } from './suggest';
import type { SpotWeather, Suggestion } from './types';

const SAT = '2026-12-12';
const SUN = '2026-12-13';
const GOOD: SpotWeather = { point: days(SAT, 3, { cloudCover: 35, cloudHigh: 40, cloudMid: 20 }), valley: days(SAT, 3) };
const RAIN: SpotWeather = { point: days(SAT, 3, { cloudCover: 100, cloudLow: 100, cloudMid: 100, cloudHigh: 100, precipitation: 1.5, windGusts: 70, visibility: 2000 }), valley: days(SAT, 3) };

const ctx = (weather: Record<string, SpotWeather>, patch: Partial<PlanContext> = {}): PlanContext => ({
  input: INPUT,
  profile: PROFILE,
  gear: GEAR,
  spots: SPOTS,
  weather,
  days: { sat: SAT, sun: SUN },
  startPoint: HOME,
  ...patch,
});
const all = (w: SpotWeather) => Object.fromEntries(SPOTS.map((s) => [s.id, w]));
const planFor = (spotId: string, c = ctx(all(GOOD), { spots: SPOTS.filter((s) => s.id === spotId) })): Suggestion => {
  const s = suggest({ ...c, input: { ...c.input, allowOvernight: false } }).suggestions[0];
  if (!s) throw new Error('no suggestion');
  return s;
};

describe('evening check', () => {
  const plan = planFor('hoernli');

  it('same weather: the plan holds and nothing changed', () => {
    const r = checkPlan(ctx(all(GOOD)), plan, '2026-12-11');
    expect(r.status).toBe('holds');
    expect(r.shoots[0]).toMatchObject({ spotId: 'hoernli', holds: true, changes: [] });
  });

  it('rain at the spot, fine elsewhere: switch, with what changed and an alternative that day', () => {
    const r = checkPlan(ctx({ ...all(GOOD), hoernli: RAIN }), plan, '2026-12-11');
    expect(r.status).toBe('switch');
    expect(r.reason?.key).toBe('check.reason.weather');
    // Also when the shoot is hopeless now: say how bad, and why.
    expect(r.shoots[0]!.after).toBeLessThan(40);
    expect(r.shoots[0]!.changes.map((x) => x.fact)).toEqual(expect.arrayContaining(['precip', 'cloud', 'wind']));
    expect(r.alternative?.shoots[0]?.spotId).not.toBe('hoernli');
    expect(r.alternative?.shoots[0]?.date).toBe(plan.shoots[0]?.date);
  });

  it('bad everywhere: switch without pretending an alternative', () => {
    const r = checkPlan(ctx(all(RAIN), { spots: [HOERNLI, IBERGEREGG] }), plan, '2026-12-11');
    expect(r.status).toBe('switch');
    expect(r.alternative).toBeUndefined();
  });

  it('settings changed since choosing do not break the check', () => {
    const c = ctx(all(GOOD), { input: { ...INPUT, windows: { sat: [], sun: [] }, focus: 'street', maxTravelHours: 1 }, profile: { ...PROFILE, maxWalkMinutes: 5 } });
    expect(checkPlan(c, plan, '2026-12-11').status).toBe('holds');
  });

  it('a cable car that no longer runs is named as the reason', () => {
    const wild = planFor('niederhorn', ctx(all(GOOD), { spots: [NIEDERHORN], input: { ...INPUT, maxTravelHours: 3, windows: { sat: ['day'], sun: [] } } }));
    const closed = { ...NIEDERHORN, lift: { ...NIEDERHORN.lift!, closed: [{ from: SAT, to: SUN }] } };
    const r = checkPlan(ctx(all(GOOD), { spots: [closed, OLD_TOWN] }), wild, '2026-12-11');
    expect(r).toMatchObject({ status: 'switch', reason: { key: 'check.reason.lift' } });
  });

  it('keeps the known Plan B when it is about as good as the best alternative', () => {
    const planB = planFor('ibergeregg');
    const day = plan.shoots[0]!.date;
    const known = planB.shoots[0]!.date === day ? planB : { ...planB, shoots: [{ ...planB.shoots[0]!, date: day }] };
    const r = checkPlan(ctx({ ...all(GOOD), hoernli: RAIN }), plan, '2026-12-11', known);
    expect(r.alternative).toBeDefined();
  });

  it('two days: only the shoots still ahead are checked', () => {
    const sunday = { ...plan.shoots[0]!, date: SUN, day: 'sun' as const, window: 'sunrise' as const };
    const two: Suggestion = { ...plan, kind: 'twoDay', shoots: [{ ...plan.shoots[0]!, date: SAT, day: 'sat', window: 'sunset' }, sunday] };
    expect(checkPlan(ctx(all(GOOD)), two, SUN).shoots.map((s) => s.date)).toEqual([SUN]);
  });

  it('names only changes that matter', () => {
    const a = { tempMin: 0, tempMax: 2, cloudMean: 20, lowCloudMean: 5, gustMax: 20, precipSum: 0 };
    expect(factChanges(a, { ...a, cloudMean: 85, gustMax: 25, precipSum: 1.2 })).toEqual([
      { fact: 'precip', from: 0, to: 1.2 },
      { fact: 'cloud', from: 20, to: 85 },
    ]);
  });
});

describe('when the check runs', () => {
  const sat: Suggestion = { ...planFor('hoernli'), shoots: [{ ...planFor('hoernli').shoots[0]!, date: SAT, day: 'sat', onSpot: { start: 960, end: 1040 } }] };
  it('from 16:00 on the eve until the light is over', () => {
    expect(isCheckTime(sat, '2026-12-10', 1200)).toBe(false);
    expect(isCheckTime(sat, '2026-12-11', 15 * 60)).toBe(false);
    expect(isCheckTime(sat, '2026-12-11', 17 * 60)).toBe(true);
    expect(isCheckTime(sat, SAT, 7 * 60)).toBe(true);
    expect(isCheckTime(sat, SAT, 1041)).toBe(false);
    expect(isOver(sat, SAT, 1041)).toBe(true);
    expect(checkKind(sat, '2026-12-11')).toBe('evening');
    expect(checkKind(sat, SAT)).toBe('morning');
    expect(checkKind(sat, '2026-12-08')).toBe('early');
  });
});
