// Reading and writing profile, gear, weekend settings and spots.

import type { Gear, Profile, Spot, WeekendInput } from '../engine/types';
import type { PhotoDB } from './db';
import { withDarkness } from './darkness';
import { SEED_SPOTS, SEED_VERSION } from './seed';

export const DEFAULT_PROFILE: Profile = {
  genres: {
    landscape: { enabled: true, interest: 'love' },
    astro: { enabled: true, interest: 'like' },
    wildlife: { enabled: true, interest: 'like' },
    street: { enabled: true, interest: 'sometimes' },
  },
  earliestStart: 5 * 60,
  nightUntil: 24 * 60,
  maxWalkMinutes: 90,
  // A start point so the app works right away; change it in Profile.
  startPoints: [{ id: 'home', name: 'Home', lat: 47.3779, lon: 8.5403 }],
  travelMode: 'car',
  language: 'en',
};

export const EMPTY_GEAR: Gear = { bodies: [], lenses: [], accessories: [] };

export function defaultInput(profile: Profile): WeekendInput {
  return {
    windows: { sat: ['sunrise', 'sunset'], sun: ['sunrise', 'sunset'] },
    maxTravelHours: 2,
    travelMode: profile.travelMode,
    startPointId: profile.startPoints[0]?.id ?? 'here',
    allowOvernight: false,
  };
}

async function getSetting<T>(db: PhotoDB, key: string): Promise<T | undefined> {
  return (await db.settings.get(key))?.value as T | undefined;
}

async function putSetting<T>(db: PhotoDB, key: string, value: T): Promise<void> {
  await db.settings.put({ key, value });
}

export async function hasProfile(db: PhotoDB): Promise<boolean> {
  return (await db.settings.get('profile')) !== undefined;
}

export async function getProfile(db: PhotoDB): Promise<Profile> {
  const p = await getSetting<Profile>(db, 'profile');
  return p ? { ...DEFAULT_PROFILE, ...p, genres: { ...DEFAULT_PROFILE.genres, ...p.genres } } : DEFAULT_PROFILE;
}

export const saveProfile = (db: PhotoDB, p: Profile) => putSetting(db, 'profile', p);

export async function getGear(db: PhotoDB): Promise<Gear> {
  return (await getSetting<Gear>(db, 'gear')) ?? EMPTY_GEAR;
}

export const saveGear = (db: PhotoDB, g: Gear) => putSetting(db, 'gear', g);

export async function getInput(db: PhotoDB): Promise<WeekendInput> {
  const profile = await getProfile(db);
  const stored = await getSetting<WeekendInput>(db, 'input');
  const input = stored ?? defaultInput(profile);
  // The start point may have been removed in the meantime.
  if (input.startPointId !== 'here' && !profile.startPoints.some((s) => s.id === input.startPointId)) {
    return { ...input, startPointId: profile.startPoints[0]?.id ?? 'here' };
  }
  return input;
}

export const saveInput = (db: PhotoDB, i: WeekendInput) => putSetting(db, 'input', i);

/** Writes the start list on first start and refreshes it when SEED_VERSION changes; keeps the user's marks. */
export async function ensureSeed(db: PhotoDB): Promise<void> {
  const version = await getSetting<number>(db, 'seedVersion');
  if (version === SEED_VERSION) return;
  await db.transaction('rw', db.spots, db.settings, async () => {
    const existing = new Map((await db.spots.bulkGet(SEED_SPOTS.map((s) => s.id))).filter((s): s is Spot => !!s).map((s) => [s.id, s]));
    const rows = SEED_SPOTS.map((seed) => {
      const old = existing.get(seed.id);
      if (!old || old.own) return old?.own ? old : seed;
      return {
        ...seed,
        ...(old.favorite !== undefined ? { favorite: old.favorite } : {}),
        ...(old.hidden !== undefined ? { hidden: old.hidden } : {}),
        ...(old.shotCount !== undefined ? { shotCount: old.shotCount } : {}),
        ...(old.travelMinutes !== undefined ? { travelMinutes: old.travelMinutes } : {}),
        ...(old.shots !== undefined ? { shots: old.shots } : {}),
        ...(old.landmark !== undefined ? { landmark: old.landmark } : {}),
      };
    });
    await db.spots.bulkPut(rows);
    await putSetting(db, 'seedVersion', SEED_VERSION);
  });
}

/** All spots, with the night-sky darkness estimated where not set. */
export async function listSpots(db: PhotoDB): Promise<Spot[]> {
  await ensureSeed(db);
  return (await db.spots.toArray()).map(withDarkness).sort((a, b) => a.name.localeCompare(b.name));
}

export const getSpot = async (db: PhotoDB, id: string) => {
  const s = await db.spots.get(id);
  return s ? withDarkness(s) : undefined;
};
export const saveSpot = (db: PhotoDB, s: Spot) => db.spots.put(s);
export async function deleteSpot(db: PhotoDB, id: string): Promise<void> {
  await db.transaction('rw', db.spots, db.photos, async () => {
    await db.spots.delete(id);
    await db.photos.where('spotId').equals(id).delete();
  });
}

export async function updateSpot(db: PhotoDB, id: string, patch: Partial<Spot>): Promise<void> {
  const s = await db.spots.get(id);
  if (s) await db.spots.put({ ...s, ...patch });
}

export const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
