import { describe, expect, it } from 'vitest';
import { altAz, coreWindow } from './milkyWay';
import { computeDayWindows } from './windows';

const GRIMSEL = { lat: 46.5615, lon: 8.3377, elevation: 2165 };
const dark = (date: string) => {
  const dw = computeDayWindows(date, GRIMSEL, 27 * 60);
  return { start: dw.astro.darkStart ?? dw.windows.night.start, end: Math.min(dw.windows.night.end, dw.astro.darkEnd ?? 27 * 60) };
};

describe('Milky Way core', () => {
  it('culminates at about 90 − 46.6 − 28.9 ≈ 14.5° due south', () => {
    let best = { alt: -90, az: 0 };
    for (let h = 0; h < 24 * 60; h += 5) {
      const p = altAz(new Date(Date.UTC(2027, 6, 15, 0, h)), GRIMSEL);
      if (p.alt > best.alt) best = p;
    }
    expect(best.alt).toBeGreaterThan(13.8);
    expect(best.alt).toBeLessThan(15);
    expect(best.az).toBeGreaterThan(175);
    expect(best.az).toBeLessThan(185);
  });

  it('is up in the dark in summer, not in December', () => {
    const july = coreWindow('2027-07-10', GRIMSEL, dark('2027-07-10'));
    expect(july).toBeDefined();
    expect(july!.end - july!.start).toBeGreaterThan(120);
    expect(july!.maxAlt).toBeGreaterThanOrEqual(13);
    expect(coreWindow('2026-12-13', GRIMSEL, dark('2026-12-13'))).toBeUndefined();
  });

  it('in April only before dawn (needs a late «night until»)', () => {
    const dw = computeDayWindows('2027-04-15', GRIMSEL, 27 * 60);
    const april = coreWindow('2027-04-15', GRIMSEL, { start: dw.astro.darkStart!, end: dw.astro.darkEnd! });
    expect(april).toBeDefined();
    expect(april!.start).toBeGreaterThan(24 * 60); // after midnight
  });
});
