import { describe, expect, it } from 'vitest';
import towns from '../data/towns.json';
import { bortleFromSqm, skyDarkness, type Town } from './skyGlow';

const T = (towns as unknown as { towns: Town[] }).towns;
const at = (lat: number, lon: number) => skyDarkness({ lat, lon }, T);

describe('night-sky darkness from towns', () => {
  it('maps sky brightness to Bortle classes', () => {
    expect(bortleFromSqm(22)).toBe(1);
    expect(bortleFromSqm(21.8)).toBe(3);
    expect(bortleFromSqm(21)).toBe(4);
    expect(bortleFromSqm(18)).toBe(8);
    expect(bortleFromSqm(17)).toBe(9);
  });

  it('matches published values at reference sites (within about half a magnitude)', () => {
    expect(at(47.378, 8.54).sqm).toBeGreaterThan(17.5); // Zürich HB ~17.5–18
    expect(at(47.378, 8.54).sqm).toBeLessThan(18.6);
    expect(at(46.7323, 7.4481).bortle).toBe(4); // Gurnigel, Naturpark Gantrisch
    expect(at(47.0175, 8.7331).bortle).toBe(4); // Ibergeregg
    expect(at(46.5615, 8.3377).sqm).toBeGreaterThan(21.2); // Grimsel ~21.6–21.8
  });

  it('gets darker away from the cities', () => {
    const zurich = at(47.378, 8.54).sqm;
    const uetliberg = at(47.3498, 8.4908).sqm;
    const gurnigel = at(46.7323, 7.4481).sqm;
    const grimsel = at(46.5615, 8.3377).sqm;
    expect(zurich).toBeLessThan(uetliberg);
    expect(uetliberg).toBeLessThan(gurnigel);
    expect(gurnigel).toBeLessThan(grimsel);
  });
});
