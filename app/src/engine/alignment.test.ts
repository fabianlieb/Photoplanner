import { describe, expect, it } from 'vitest';
import { alignmentsOn, findAlignments, lineOfSight } from './alignment';
import { addDays } from './util';

const HOERNLI = { lat: 47.3709, lon: 8.9419, elevation: 1133 };
const SAENTIS = { name: 'Säntis', lat: 47.24942, lon: 9.34324, elevation: 2502 };

describe('sun and moon behind a landmark', () => {
  it('line of sight Hörnli → Säntis: ESE, ~33 km, ~2.2° up (curvature included)', () => {
    const los = lineOfSight(HOERNLI, SAENTIS);
    expect(los.bearing).toBeGreaterThan(112);
    expect(los.bearing).toBeLessThan(118);
    expect(los.distanceKm).toBeGreaterThan(31);
    expect(los.distanceKm).toBeLessThan(35);
    expect(los.elevation).toBeGreaterThan(2);
    expect(los.elevation).toBeLessThan(2.5);
  });

  it('skipping days loses nothing: same result as looking at every day', () => {
    // 60 days around an alignment, with the sun and three full moons.
    const start = '2027-01-10';
    const los = lineOfSight(HOERNLI, SAENTIS);
    const full = Array.from({ length: 60 }, (_, i) => alignmentsOn(addDays(start, i), HOERNLI, los)).flat().filter((a) => a.body === 'sun' || (a.fraction ?? 0) >= 0.85);
    expect(findAlignments(HOERNLI, SAENTIS, start, 60)).toEqual(full);
    expect(full.length).toBeGreaterThan(1);
  });

  it('the sun rises behind the Säntis in early February and early November', () => {
    const all = findAlignments(HOERNLI, SAENTIS, '2026-12-13', 365);
    const sun = all.filter((a) => a.body === 'sun');
    expect(sun.length).toBeGreaterThanOrEqual(2);
    expect(sun.every((a) => a.event === 'rise')).toBe(true);
    const months = new Set(sun.map((a) => a.date.slice(5, 7)));
    expect([...months].every((m) => ['01', '02', '10', '11'].includes(m))).toBe(true);
  });

  it('a sunrise at the peak is ~10–15 min after the flat-horizon sunrise', () => {
    const date = findAlignments(HOERNLI, SAENTIS, '2026-12-13', 365).find((a) => a.body === 'sun')!.date;
    const los = lineOfSight(HOERNLI, SAENTIS);
    const peak = alignmentsOn(date, HOERNLI, los, ['sun'])[0]!;
    expect(peak.minutes).toBeGreaterThan(7 * 60);
    expect(peak.minutes).toBeLessThan(8 * 60 + 30);
  });
});

describe('landmark in suggestions and search', () => {
  it('adds «Sun rises behind Säntis» to a sunrise shoot on the right date', async () => {
    const { conditions } = await import('./conditions');
    const { computeDayWindows } = await import('./windows');
    const { days } = await import('./__fixtures__/weather');
    const { SEED_SPOTS } = await import('../data/seed');
    const spot = { ...(SEED_SPOTS.find((s) => s.id === 'hoernli') as import('./types').Spot), landmark: SAENTIS };
    const date = findAlignments(spot.point, SAENTIS, '2027-01-25', 30).find((a) => a.body === 'sun')!.date;
    const dw = computeDayWindows(date, spot.point, 27 * 60);
    const r = conditions({ genre: 'landscape', window: 'sunrise', date, dw, spot, weather: { point: days(date, 2) } })!;
    expect(r.reasons[0]).toMatchObject({ key: 'r.sunRiseBehind', params: { landmark: 'Säntis' } });
    const other = conditions({ genre: 'landscape', window: 'sunrise', date: '2027-03-20', dw: computeDayWindows('2027-03-20', spot.point, 27 * 60), spot, weather: { point: days('2027-03-20', 2) } })!;
    expect(other.reasons.some((x) => x.key === 'r.sunRiseBehind')).toBe(false);
  });

  it('parses swisstopo search results, peaks first', async () => {
    const { parseSearch } = await import('../data/landmarks');
    const json = {
      results: [
        { attrs: { label: '<i>Ort</i> <b>Säntis</b> (AG) - Unterkulm', objectclass: 'TLM_SIEDLUNGSNAME', lat: 47.3069, lon: 8.0979, y: 2649857.5, x: 1239767.1 } },
        { attrs: { label: '<i>Alpiner Gipfel</i> <b>Säntis</b> (AI) - Schwende-Rüte', objectclass: 'TLM_NAME_PKT', lat: 47.2494, lon: 9.3432, y: 2744170.75, x: 1234917.5 } },
        { attrs: { label: 'broken' } },
      ],
    };
    const hits = parseSearch(json, HOERNLI);
    expect(hits).toHaveLength(2);
    expect(hits[0]).toMatchObject({ name: 'Säntis', detail: 'Alpiner Gipfel · (AI) - Schwende-Rüte', e: 2744170.75 });
  });
});
