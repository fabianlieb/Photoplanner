import { describe, expect, it } from 'vitest';
import { auroraNight, parseKp } from './aurora';

// Shape of noaa-planetary-k-index-forecast.json (December 2026).
const SAMPLE = [
  { time_tag: '2026-12-19T15:00:00', kp: 3.33, observed: 'predicted', noaa_scale: null },
  { time_tag: '2026-12-19T18:00:00', kp: 5.67, observed: 'predicted', noaa_scale: 'G2' },
  { time_tag: '2026-12-19T21:00:00', kp: 6.67, observed: 'predicted', noaa_scale: 'G3' },
  { time_tag: '2026-12-20T00:00:00', kp: 4, observed: 'predicted', noaa_scale: 'G0' },
  { time_tag: '2026-12-20T12:00:00', kp: 8, observed: 'predicted', noaa_scale: 'G4' },
];

describe('aurora from the Kp forecast', () => {
  it('parses the object format and the older array format', () => {
    expect(parseKp(SAMPLE)[2]).toEqual({ time: '2026-12-19T21:00:00Z', kp: 6.67, kind: 'predicted' });
    expect(parseKp([['time_tag', 'kp', 'observed', 'noaa_scale'], ['2026-12-19 21:00:00', '7.00', 'observed', 'G3']])).toEqual([{ time: '2026-12-19T21:00:00Z', kp: 7, kind: 'observed' }]);
    expect(parseKp({ nope: 1 })).toEqual([]);
  });

  it('takes the highest Kp in the dark hours only', () => {
    const kp = parseKp(SAMPLE);
    // Saturday night 18:00–03:00 Zurich (17:00–02:00 UTC): the 21 UTC block counts, the Sunday noon block does not.
    expect(auroraNight(kp, '2026-12-19', { start: 18 * 60, end: 27 * 60 })).toEqual({ kp: 6.67, level: 'photo' });
    expect(auroraNight(kp, '2026-12-19', { start: 18 * 60, end: 21 * 60 })).toBeUndefined(); // 17–20 UTC: max 5.67
    expect(auroraNight(kp, '2026-12-20', { start: 12 * 60, end: 15 * 60 })?.level).toBe('visible');
  });
});
