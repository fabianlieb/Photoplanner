import { describe, expect, it } from 'vitest';
import { SEED_SPOTS } from '../data/seed';
import { PROFILE } from './__fixtures__/scenario';
import { primaryGenre, spotGenres } from './spots';
import type { Spot } from './types';

const spot = (over: Partial<Spot>): Spot => ({ id: 's', name: 'S', point: { lat: 47, lon: 8, elevation: 1000 }, walkMinutes: 0, genres: {}, ...over });

describe('main genre of a spot (map symbol)', () => {
  it('uses the main genre, else the first genre', () => {
    expect(primaryGenre(spot({ genres: { landscape: { windows: ['sunset'] }, astro: { windows: ['night'] } }, primary: 'astro' }))).toBe('astro');
    expect(primaryGenre(spot({ genres: { street: { windows: ['night'] }, landscape: { windows: ['sunrise'] } } }))).toBe('street');
    expect(spotGenres(spot({ genres: { landscape: { windows: ['sunset'] }, astro: { windows: ['night'] } }, primary: 'astro' }))).toEqual(['astro', 'landscape']);
  });

  it('skips a main genre switched off in the profile, but keeps it if all are off', () => {
    const s = spot({ genres: { landscape: { windows: ['sunset'] }, astro: { windows: ['night'] } }, primary: 'astro' });
    const noAstro = { ...PROFILE.genres, astro: { enabled: false, interest: 'love' as const } };
    expect(primaryGenre(s, noAstro)).toBe('landscape');
    const allOff = { ...noAstro, landscape: { enabled: false, interest: 'love' as const } };
    expect(primaryGenre(s, allOff)).toBe('astro');
  });

  it('every start-list spot with several genres names a main genre it offers', () => {
    for (const s of SEED_SPOTS) {
      if (Object.keys(s.genres).length < 2) continue;
      expect(s.primary, s.id).toBeDefined();
      expect(Object.keys(s.genres), s.id).toContain(s.primary);
    }
    expect(primaryGenre(SEED_SPOTS.find((s) => s.id === 'ibergeregg') as Spot)).toBe('astro');
    expect(primaryGenre(SEED_SPOTS.find((s) => s.id === 'niederhorn') as Spot)).toBe('wildlife');
  });
});
