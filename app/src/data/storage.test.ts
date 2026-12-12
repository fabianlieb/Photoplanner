import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { GENRES, LIGHT_WINDOWS } from '../engine/types';
import { PhotoDB } from './db';
import { ensureSeed, getInput, getProfile, listSpots, saveProfile, updateSpot } from './repositories';
import { SEED_SPOTS } from './seed';

let n = 0;
const freshDb = () => new PhotoDB(`test-${++n}`);

describe('start list', () => {
  it('has unique ids, valid genres and windows, and points in Switzerland', () => {
    const ids = new Set<string>();
    for (const s of SEED_SPOTS) {
      expect(ids.has(s.id), s.id).toBe(false);
      ids.add(s.id);
      expect(s.point.lat).toBeGreaterThan(45.8);
      expect(s.point.lat).toBeLessThan(47.9);
      expect(s.point.lon).toBeGreaterThan(5.9);
      expect(s.point.lon).toBeLessThan(10.6);
      const genres = Object.keys(s.genres);
      expect(genres.length, s.id).toBeGreaterThan(0);
      for (const g of genres) {
        expect(GENRES).toContain(g);
        for (const w of s.genres[g as keyof typeof s.genres]?.windows ?? []) expect(LIGHT_WINDOWS).toContain(w);
      }
      if (s.valley) expect(s.point.elevation - s.valley.elevation, s.id).toBeGreaterThanOrEqual(300);
    }
  });

  it('covers every genre', () => {
    for (const g of GENRES) expect(SEED_SPOTS.some((s) => s.genres[g]), g).toBe(true);
  });
});

describe('storage', () => {
  it('writes the start list once and keeps the user marks on a refresh', async () => {
    const db = freshDb();
    await ensureSeed(db);
    expect(await db.spots.count()).toBe(SEED_SPOTS.length);
    await updateSpot(db, 'hoernli', { favorite: true, shotCount: 2 });
    await db.settings.put({ key: 'seedVersion', value: 0 });
    await ensureSeed(db);
    const h = (await listSpots(db)).find((s) => s.id === 'hoernli');
    expect(h?.favorite).toBe(true);
    expect(h?.shotCount).toBe(2);
  });

  it('defaults: English, a start point, input pointing to it', async () => {
    const db = freshDb();
    const p = await getProfile(db);
    expect(p.language).toBe('en');
    const input = await getInput(db);
    expect(input.startPointId).toBe(p.startPoints[0]?.id);
    await saveProfile(db, { ...p, startPoints: [{ id: 'flat', name: 'Flat', lat: 46.8, lon: 9.3 }] });
    expect((await getInput(db)).startPointId).toBe('flat');
  });
});
