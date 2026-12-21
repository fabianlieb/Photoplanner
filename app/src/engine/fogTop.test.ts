import { describe, expect, it } from 'vitest';
import { parseProfile } from '../data/fogProfile';
import { SEED_SPOTS } from '../data/seed';
import { day, days } from './__fixtures__/weather';
import { fogOutlook, fogSea } from './fogSea';
import { aboveFog, fogTopFromProfile, type Level } from './fogTop';
import type { Spot, SpotWeather } from './types';

const L = (height: number, rh: number, cloud: number): Level => ({ height, rh, cloud });
// Open-Meteo best_match over Zürich, 16 Dec 2026 00:00: stratus at 950 hPa, dry from 925 hPa.
const STRATUS = [L(242, 97, 48), L(448, 99, 66), L(658, 100, 100), L(874, 68, 0), L(1098, 51, 0), L(1570, 15, 0), L(2073, 10, 0)];

describe('fog top from the pressure-level profile', () => {
  it('interpolates the top where the humidity drops below 90 %', () => {
    // 658 m + (100 − 90) / (100 − 68) · 216 m ≈ 725 m → 750 (rounded to 50 m)
    expect(fogTopFromProfile(STRATUS, 410)).toBe(750);
  });

  it('ignores a cloud layer high above the valley and deep cloud without clear air above', () => {
    const elevated = [L(381, 68, 0), L(593, 73, 0), L(811, 86, 8), L(1034, 86, 13), L(1496, 98, 70), L(1983, 98, 71)];
    expect(fogTopFromProfile(elevated, 410)).toBeUndefined();
    const deep = STRATUS.map((l) => ({ ...l, rh: 99, cloud: 100 }));
    expect(fogTopFromProfile(deep, 410)).toBeUndefined();
  });

  it('above / inside the fog', () => {
    expect(aboveFog(1133, 750)).toBe(1);
    expect(aboveFog(750, 750)).toBe(0.5);
    expect(aboveFog(600, 750)).toBe(0);
  });

  it('parses the Open-Meteo response per hour', () => {
    const hourly: Record<string, (number | null)[] | string[]> & { time: string[] } = { time: ['2026-12-16T00:00', '2026-12-16T01:00'] };
    const lv = [1000, 975, 950, 925, 900, 850, 800];
    lv.forEach((l, i) => {
      const s = STRATUS[i]!;
      hourly[`geopotential_height_${l}hPa`] = [s.height, null];
      hourly[`relative_humidity_${l}hPa`] = [s.rh, null];
      hourly[`cloud_cover_${l}hPa`] = [s.cloud, null];
    });
    expect([...parseProfile(hourly, 410)]).toEqual([['2026-12-16T00', 750]]);
  });
});

describe('fog sea with a known fog top', () => {
  const spot = (id: string) => SEED_SPOTS.find((s) => s.id === id) as Spot;
  const date = '2026-12-19';
  const valleyFog = (top: number) => day(date, { cloudLow: 100, cloudCover: 100, fogTop: top });
  const summitClear = day(date);

  it('a summit inside the fog gets no fog sea, one above it does', () => {
    const h = spot('hoernli');
    expect(fogSea(valleyFog(900), summitClear, h.valley!, h.point).likelihood).toBeGreaterThan(70);
    expect(fogSea(valleyFog(900), summitClear, h.valley!, h.point).fogTop).toBe(900);
    expect(fogSea(valleyFog(1400), summitClear, h.valley!, h.point).likelihood).toBe(0);
  });

  it('weekend outlook: «fog top ~950 m, Uetliberg inside, Hörnli above»', () => {
    const spots = ['uetliberg', 'hoernli', 'rigi'].map(spot);
    const weather: Record<string, SpotWeather> = {};
    for (const s of spots) weather[s.id] = { point: days(date, 1), valley: days(date, 1, { cloudLow: 100, cloudCover: 100, fogTop: 950 }) };
    const f = fogOutlook(spots, weather, date)!;
    expect(f.top).toBe(950);
    expect(f.inside.map((s) => s.id)).toEqual(['uetliberg']);
    expect(f.above.map((s) => s.id)).toEqual(['hoernli', 'rigi']);
    // No fog in the valley: no outlook.
    for (const s of spots) weather[s.id] = { point: days(date, 1), valley: days(date, 1, { fogTop: 950 }) };
    expect(fogOutlook(spots, weather, date)).toBeUndefined();
  });
});

describe('fog outlook over several valleys', () => {
  it('gives a range when the fog reaches different heights', () => {
    const date = '2026-12-19';
    const spots = ['uetliberg', 'hoernli'].map((id) => SEED_SPOTS.find((s) => s.id === id) as Spot);
    const fog = (top: number) => ({ point: days(date, 1), valley: days(date, 1, { cloudLow: 100, cloudCover: 100, fogTop: top }) });
    const f = fogOutlook(spots, { uetliberg: fog(650), hoernli: fog(1200) }, date)!;
    expect(f).toMatchObject({ top: 650, topMax: 1200 });
    expect(f.above.map((s) => s.id)).toEqual(['uetliberg']);
    expect(f.inside.map((s) => s.id)).toEqual(['hoernli']);
  });
});
