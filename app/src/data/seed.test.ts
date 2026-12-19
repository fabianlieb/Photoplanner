import { describe, expect, it } from 'vitest';
import { haversineKm } from '../engine/util';
import { estimateDarkness } from './darkness';
import { SEED_SPOTS } from './seed';

// Rough box around Switzerland.
const inSwitzerland = (p: { lat: number; lon: number }) => p.lat > 45.8 && p.lat < 47.85 && p.lon > 5.9 && p.lon < 10.55;

describe('start list', () => {
  it('has unique ids and every spot has a genre with light windows', () => {
    const ids = SEED_SPOTS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of SEED_SPOTS) {
      const genres = Object.values(s.genres);
      expect(genres.length, s.id).toBeGreaterThan(0);
      for (const g of genres) expect(g.windows.length, s.id).toBeGreaterThan(0);
      if (s.primary) expect(s.genres[s.primary], s.id).toBeDefined();
    }
  });

  it('places are plausible: in Switzerland, parking near the spot, valley below the summit', () => {
    for (const s of SEED_SPOTS) {
      expect(inSwitzerland(s.point), s.id).toBe(true);
      expect(s.point.elevation, s.id).toBeGreaterThan(190);
      expect(s.point.elevation, s.id).toBeLessThan(3000);
      if (s.parking) expect(haversineKm(s.point, s.parking), s.id).toBeLessThan(12);
      if (s.valley) {
        expect(s.valley.elevation, s.id).toBeLessThan(s.point.elevation - 200);
        expect(haversineKm(s.point, s.valley), s.id).toBeLessThan(25);
      }
      // A long walk needs a start point that is not the spot itself.
      if (s.walkMinutes >= 60) expect(s.parking, s.id).toBeDefined();
    }
  });

  it('astro spots have a dark sky (estimated Bortle ≤ 5)', () => {
    const astro = SEED_SPOTS.filter((s) => s.genres.astro);
    const bortle = astro.map((s) => ({ id: s.id, bortle: estimateDarkness(s.point).bortle }));
    console.log(bortle.map((b) => `${b.id} ${b.bortle}`).join(' · '));
    for (const b of bortle) expect(b.bortle, b.id).toBeLessThanOrEqual(5);
  });

  it('covers all regions: at least 80 spots, each genre at least 12 times', () => {
    expect(SEED_SPOTS.length).toBeGreaterThanOrEqual(80);
    for (const g of ['landscape', 'astro', 'wildlife', 'street'] as const) {
      expect(SEED_SPOTS.filter((s) => s.genres[g]).length, g).toBeGreaterThanOrEqual(12);
    }
    // West of Bern, south of the Alps and east of Chur are covered too.
    expect(SEED_SPOTS.some((s) => s.point.lon < 6.6)).toBe(true);
    expect(SEED_SPOTS.some((s) => s.point.lat < 46.3)).toBe(true);
    expect(SEED_SPOTS.some((s) => s.point.lon > 10)).toBe(true);
  });
});
