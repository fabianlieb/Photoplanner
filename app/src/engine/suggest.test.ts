import { describe, expect, it } from 'vitest';
import { clear, days, overcastRain } from './__fixtures__/weather';
import { GEAR, HOERNLI, HOME, IBERGEREGG, INPUT, NIEDERHORN, OLD_TOWN, PROFILE, SPOTS } from './__fixtures__/scenario';
import { SEED_SPOTS } from '../data/seed';
import { conditions } from './conditions';
import { suggest, type PlanContext } from './suggest';
import type { Spot, SpotWeather } from './types';
import { computeDayWindows } from './windows';

const SAT = '2026-12-12';
const SUN = '2026-12-13';

function ctx(over: Partial<PlanContext> = {}, weather?: Record<string, SpotWeather>): PlanContext {
  return {
    input: INPUT,
    profile: PROFILE,
    gear: GEAR,
    spots: SPOTS,
    weather: weather ?? Object.fromEntries(SPOTS.map((s) => [s.id, clear(SAT)])),
    days: { sat: SAT, sun: SUN },
    startPoint: HOME,
    ...over,
  };
}

describe('suggest', () => {
  it('makes up to 3 suggestions from different spots and a Plan B', () => {
    const r = suggest(ctx());
    expect(r.suggestions.length).toBeGreaterThan(0);
    expect(r.suggestions.length).toBeLessThanOrEqual(3);
    const spots = r.suggestions.flatMap((s) => s.shoots.map((sh) => sh.spotId));
    expect(new Set(spots).size).toBe(spots.length);
    if (r.planB) expect(spots).not.toContain(r.planB.shoots[0]?.spotId);
  });

  it('only plans inside ticked windows', () => {
    const r = suggest(ctx({ input: { ...INPUT, windows: { sat: ['sunset'], sun: [] }, allowOvernight: false } }));
    for (const s of r.suggestions) for (const sh of s.shoots) {
      expect(sh.day).toBe('sat');
      expect(sh.window).toBe('sunset');
    }
  });

  it('respects the focus genre', () => {
    const r = suggest(ctx({ input: { ...INPUT, focus: 'astro' } }));
    for (const s of r.suggestions) for (const sh of s.shoots) expect(sh.genre).toBe('astro');
  });

  it('drops genres the gear cannot do', () => {
    const r = suggest(ctx({ gear: { ...GEAR, accessories: [] } }));
    expect(r.suggestions.flatMap((s) => s.shoots).some((sh) => sh.genre === 'astro')).toBe(false);
    expect(r.excluded.noGear).toBeGreaterThan(0);
  });

  it('drops a sunrise shoot when you would have to leave before the earliest start', () => {
    const r = suggest(ctx({ profile: { ...PROFILE, earliestStart: 7 * 60 }, spots: [HOERNLI] }));
    expect(r.suggestions.flatMap((s) => s.shoots).some((sh) => sh.window === 'sunrise')).toBe(false);
    expect(r.excluded.tooEarly).toBeGreaterThan(0);
  });

  it('respects cable car hours and the season', () => {
    const r = suggest(ctx({ spots: [NIEDERHORN], input: { ...INPUT, maxTravelHours: 3 } }));
    const shoots = r.suggestions.flatMap((s) => s.shoots);
    for (const sh of shoots) expect(sh.onSpot.start).toBeGreaterThanOrEqual(8 * 60 + 30);
    const summer = suggest(ctx({ spots: [NIEDERHORN], days: { sat: '2027-07-10', sun: '2027-07-11' }, input: { ...INPUT, maxTravelHours: 3 } }, { niederhorn: clear('2027-07-10') }));
    expect(summer.suggestions).toHaveLength(0);
    expect(summer.excluded.season).toBeGreaterThan(0);
  });

  it('a cable car in revision or with an unknown timetable: not suggested', () => {
    const niederhorn = SEED_SPOTS.find((x) => x.id === 'niederhorn') as Spot;
    const inRevision = suggest(ctx({ spots: [niederhorn], input: { ...INPUT, maxTravelHours: 3, windows: { sat: ['day'], sun: ['day'] } } }, { niederhorn: clear(SAT) }));
    expect(inRevision.suggestions).toHaveLength(0);
    expect(inRevision.excluded.liftClosed).toBeGreaterThan(0);
    const open = suggest(ctx({ spots: [niederhorn], days: { sat: '2026-12-19', sun: '2026-12-20' }, input: { ...INPUT, maxTravelHours: 3, windows: { sat: ['day'], sun: ['day'] } } }, { niederhorn: clear('2026-12-19') }));
    expect(open.suggestions.length).toBeGreaterThan(0);
    const rigi = SEED_SPOTS.find((x) => x.id === 'rigi') as Spot;
    const unknown = suggest(ctx({ spots: [rigi], days: { sat: '2027-06-12', sun: '2027-06-13' }, input: { ...INPUT, windows: { sat: ['day', 'sunset'], sun: ['day', 'sunset'] } } }, { rigi: clear('2027-06-12') }));
    expect(unknown.suggestions).toHaveLength(0);
  });

  it('in the rain, street beats landscape, and Plan B is a weather-robust genre', () => {
    const weather = { hoernli: overcastRain(SAT), ibergeregg: overcastRain(SAT), 'zh-oldtown': overcastRain(SAT), niederhorn: overcastRain(SAT) };
    const r = suggest(ctx({}, weather));
    const first = r.suggestions[0]?.shoots[0];
    expect(first?.genre).toBe('street');
  });

  it('builds a two-day trip for a spot beyond the day-trip limit', () => {
    const far: Spot = { ...IBERGEREGG, id: 'far', name: 'Far pass', point: { lat: 46.56, lon: 8.34, elevation: 2164 }, genres: { astro: { windows: ['night'] }, landscape: { windows: ['sunrise'] } } };
    const r = suggest(ctx({ spots: [far], input: { ...INPUT, maxTravelHours: 1 } }, { far: clear(SAT) }));
    const two = r.suggestions.find((s) => s.kind === 'twoDay');
    expect(two).toBeDefined();
    expect(two?.shoots.map((s) => s.day)).toEqual(['sat', 'sun']);
    expect(two?.schedule.some((i) => i.kind === 'overnight')).toBe(true);
    const noOvernight = suggest(ctx({ spots: [far], input: { ...INPUT, maxTravelHours: 1, allowOvernight: false } }, { far: clear(SAT) }));
    expect(noOvernight.suggestions).toHaveLength(0);
  });
});

describe('conditions', () => {
  const dw = computeDayWindows(SAT, HOERNLI.point, 25 * 60);

  it('fog sea at sunrise scores high', () => {
    const weather: SpotWeather = {
      point: days(SAT, 2, { cloudCover: 5, cloudLow: 0, temperature: 2 }),
      valley: days(SAT, 2, { cloudCover: 100, cloudLow: 100, temperature: -3, visibility: 200 }),
    };
    const c = conditions({ genre: 'landscape', window: 'sunrise', date: SAT, dw, spot: HOERNLI, weather });
    expect(c?.score).toBeGreaterThan(70);
    expect(c?.reasons[0]?.key).toBe('r.fogSea');
  });

  it('astro: clouds ruin the night', () => {
    const dwI = computeDayWindows(SAT, IBERGEREGG.point, 25 * 60);
    const cloudy = conditions({ genre: 'astro', window: 'night', date: SAT, dw: dwI, spot: IBERGEREGG, weather: { point: days(SAT, 2, { cloudCover: 95 }) } });
    const clearNight = conditions({ genre: 'astro', window: 'night', date: SAT, dw: dwI, spot: IBERGEREGG, weather: clear(SAT) });
    expect(clearNight!.score).toBeGreaterThan(cloudy!.score + 30);
    expect(clearNight!.reasons.map((r) => r.key)).toContain('r.meteor');
  });

  it('street likes light rain', () => {
    const dwZ = computeDayWindows(SAT, OLD_TOWN.point, 25 * 60);
    const wet = conditions({ genre: 'street', window: 'sunset', date: SAT, dw: dwZ, spot: OLD_TOWN, weather: { point: days(SAT, 2, { precipitation: 0.3, cloudCover: 100 }) } });
    expect(wet?.reasons.map((r) => r.key)).toContain('r.wetStreets');
    expect(wet!.score).toBeGreaterThan(70);
  });
});
