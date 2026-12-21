// Backup file (JSON): everything the user entered – profile, gear, weekend settings, own spots, the marks on
// start-list spots (star, «shot», shot list, landmark, …) and, if wanted, the reference photos. Weekend plans
// and the weather and travel caches are left out: the app computes them again. Import checks every field; if the file is broken nothing is changed.

import type { Gear, Genre, GenreAtSpot, Interest, Profile, ShotNote, Spot, WeekendInput } from '../engine/types';
import { DAY_KEYS, GENRES, LIGHT_WINDOWS } from '../engine/types';
import type { PhotoDB, PhotoRow } from './db';
import { DEFAULT_PROFILE, ensureSeed, getGear, getInput, getProfile } from './repositories';
import { SEED_SPOTS } from './seed';

export const BACKUP_FORMAT = 'photoplanner';
export const BACKUP_VERSION = 1;

/** What the user can set on a start-list spot; kept when the list is refreshed. */
const MARKS = ['favorite', 'hidden', 'shotCount', 'travelMinutes', 'shots', 'landmark'] as const;
type Marks = Partial<Pick<Spot, (typeof MARKS)[number]>>;

export interface BackupPhoto {
  id: string;
  spotId: string;
  width: number;
  height: number;
  createdAt: string;
  /** data:image/jpeg;base64,… */
  data: string;
}

export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  profile: Profile;
  gear: Gear;
  input: WeekendInput;
  spots: Spot[];
  marks: Record<string, Marks>;
  photos: BackupPhoto[];
}

export interface BackupCounts {
  ownSpots: number;
  markedSpots: number;
  photos: number;
  photoBytes: number;
  gear: number;
}

const SEED_IDS = new Set(SEED_SPOTS.map((s) => s.id));

const marksOf = (s: Spot): Marks => Object.fromEntries(MARKS.filter((k) => s[k] !== undefined && s[k] !== false).map((k) => [k, s[k]])) as Marks;

async function toDataUrl(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${blob.type || 'image/jpeg'};base64,${btoa(bin)}`;
}

export async function countData(db: PhotoDB): Promise<BackupCounts> {
  await ensureSeed(db);
  const [spots, photos, gear] = await Promise.all([db.spots.toArray(), db.photos.toArray(), getGear(db)]);
  return {
    ownSpots: spots.filter((s) => s.own).length,
    markedSpots: spots.filter((s) => !s.own && Object.keys(marksOf(s)).length > 0).length,
    photos: photos.length,
    photoBytes: photos.reduce((n, p) => n + p.blob.size, 0),
    gear: gear.bodies.length + gear.lenses.length,
  };
}

export async function exportBackup(db: PhotoDB, opts: { photos: boolean; now?: Date }): Promise<Backup> {
  await ensureSeed(db);
  const now = opts.now ?? new Date();
  const [profile, gear, input, spots, photos] = await Promise.all([getProfile(db), getGear(db), getInput(db), db.spots.toArray(), opts.photos ? db.photos.toArray() : []]);
  const marks: Record<string, Marks> = {};
  for (const s of spots) {
    const m = s.own ? {} : marksOf(s);
    if (Object.keys(m).length > 0) marks[s.id] = m;
  }
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    profile,
    gear,
    input,
    spots: spots.filter((s) => s.own).map(({ routedTravel: _r, ...s }) => s),
    marks,
    photos: await Promise.all(photos.map(async ({ blob, ...p }) => ({ ...p, data: await toDataUrl(blob) }))),
  };
}

export const backupFileName = (now: Date = new Date()) => `photoplanner-${now.toISOString().slice(0, 10)}.json`;

export const lastBackup = async (db: PhotoDB): Promise<string | undefined> => (await db.settings.get('lastBackup'))?.value as string | undefined;
export const markBackup = (db: PhotoDB, now: Date = new Date()) => db.settings.put({ key: 'lastBackup', value: now.toISOString() });

// ---------------------------------------------------------------------------
// Import

export type ImportMode = 'merge' | 'replace';
export type ImportResult = { ok: true; spots: number; marked: number; photos: number; gear: number; skipped: number } | { ok: false; error: 'notJson' | 'notBackup' | 'newer' };

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNum = (x: unknown, min: number, max: number): x is number => typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max;
const isStr = (x: unknown, max = 200): x is string => typeof x === 'string' && x.length > 0 && x.length <= max;
const isPoint = (x: unknown): x is Obj & { lat: number; lon: number } => isObj(x) && isNum(x.lat, -90, 90) && isNum(x.lon, -180, 180);
const arr = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const ID = /^[A-Za-z0-9_-]{1,80}$/;
const isId = (x: unknown): x is string => typeof x === 'string' && ID.test(x);

function cleanShots(x: unknown): ShotNote[] | undefined {
  const list = arr(x).filter((s): s is ShotNote & Obj => isObj(s) && isId(s.id) && isStr(s.text, 500));
  return list.length ? list.map((s) => ({ id: s.id, text: s.text, ...(s.done === true ? { done: true } : {}) })) : undefined;
}

function cleanMarks(x: unknown): Marks {
  if (!isObj(x)) return {};
  const shots = cleanShots(x.shots);
  const lm = x.landmark;
  const travel = isObj(x.travelMinutes) ? Object.fromEntries(Object.entries(x.travelMinutes).filter(([k, v]) => isId(k) && isNum(v, 0, 1440))) : {};
  return {
    ...(x.favorite === true ? { favorite: true } : {}),
    ...(x.hidden === true ? { hidden: true } : {}),
    ...(isNum(x.shotCount, 0, 10000) ? { shotCount: Math.round(x.shotCount) } : {}),
    ...(Object.keys(travel).length ? { travelMinutes: travel as Record<string, number> } : {}),
    ...(shots ? { shots } : {}),
    ...(isObj(lm) && isPoint(lm) && isStr(lm.name) && isNum(lm.elevation, -100, 9000) ? { landmark: { name: lm.name, lat: lm.lat, lon: lm.lon, elevation: lm.elevation } } : {}),
  };
}

function cleanSpot(x: unknown): Spot | undefined {
  if (!isObj(x) || !isId(x.id) || SEED_IDS.has(x.id) || !isStr(x.name) || !isObj(x.point) || !isPoint(x.point) || !isObj(x.genres)) return undefined;
  const genres: Spot['genres'] = {};
  for (const g of GENRES) {
    const info = x.genres[g];
    if (!isObj(info)) continue;
    const windows = LIGHT_WINDOWS.filter((w) => arr(info.windows).includes(w));
    if (windows.length === 0) continue;
    const months = arr(info.months).filter((m): m is number => isNum(m, 1, 12));
    genres[g] = { windows, ...(months.length ? { months } : {}), ...(isNum(info.minFocalEq, 1, 3000) ? { minFocalEq: info.minFocalEq } : {}) } satisfies GenreAtSpot;
  }
  if (Object.keys(genres).length === 0) return undefined;
  const el = (x.point as Obj).elevation;
  const primary = GENRES.find((g) => g === x.primary && genres[g]);
  return {
    id: x.id,
    name: x.name,
    ...(isStr(x.nameDe) ? { nameDe: x.nameDe } : {}),
    ...(isStr(x.region) ? { region: x.region } : {}),
    point: { lat: x.point.lat, lon: x.point.lon, elevation: isNum(el, -100, 9000) ? el : 500 },
    ...(isPoint(x.parking) ? { parking: { lat: x.parking.lat, lon: x.parking.lon } } : {}),
    walkMinutes: isNum(x.walkMinutes, 0, 1440) ? x.walkMinutes : 0,
    genres,
    ...(primary ? { primary } : {}),
    ...(x.calmWater === true ? { calmWater: true } : {}),
    ...(isStr(x.note, 4000) ? { note: x.note } : {}),
    ...(isStr(x.noteDe, 4000) ? { noteDe: x.noteDe } : {}),
    // Only web links: the app shows them as links.
    ...(isStr(x.link, 500) && /^https?:\/\//.test(x.link) ? { link: x.link } : {}),
    ...(isId(x.discoverId) ? { discoverId: x.discoverId } : {}),
    ...cleanMarks(x),
    own: true,
  };
}

const INTERESTS: Interest[] = ['love', 'like', 'sometimes'];

function cleanProfile(x: unknown): Profile | undefined {
  if (!isObj(x)) return undefined;
  const g = isObj(x.genres) ? x.genres : {};
  const starts = arr(x.startPoints).filter((s): s is Obj & Profile['startPoints'][number] => isObj(s) && isId(s.id) && isStr(s.name) && isPoint(s));
  return {
    genres: Object.fromEntries(
      GENRES.map((k) => {
        const v = g[k];
        const d = DEFAULT_PROFILE.genres[k];
        return [k, isObj(v) ? { enabled: v.enabled === true, interest: INTERESTS.find((i) => i === v.interest) ?? d.interest } : d];
      }),
    ) as Record<Genre, Profile['genres'][Genre]>,
    earliestStart: isNum(x.earliestStart, 0, 1440) ? x.earliestStart : DEFAULT_PROFILE.earliestStart,
    nightUntil: isNum(x.nightUntil, 1080, 1800) ? x.nightUntil : DEFAULT_PROFILE.nightUntil,
    maxWalkMinutes: isNum(x.maxWalkMinutes, 0, 1440) ? x.maxWalkMinutes : DEFAULT_PROFILE.maxWalkMinutes,
    startPoints: starts.map(({ id, name, lat, lon }) => ({ id, name, lat, lon })),
    travelMode: x.travelMode === 'transit' ? 'transit' : 'car',
    language: x.language === 'de' ? 'de' : 'en',
  };
}

function cleanGear(x: unknown): Gear {
  const g = isObj(x) ? x : {};
  const item = (v: unknown): v is Obj & { id: string; name: string } => isObj(v) && isId(v.id) && isStr(v.name) && typeof v.mount === 'string';
  return {
    bodies: arr(g.bodies).filter((b) => item(b) && isStr(b.sensor) && isNum(b.megapixels, 1, 500)) as unknown as Gear['bodies'],
    lenses: arr(g.lenses).filter((l) => item(l) && isNum(l.minFocal, 1, 3000) && isNum(l.maxFocal, 1, 3000) && isNum(l.maxAperture, 0.5, 64)) as unknown as Gear['lenses'],
    accessories: arr(g.accessories).filter((a): a is Gear['accessories'][number] => isStr(a, 40)) as Gear['accessories'],
  };
}

function cleanInput(x: unknown): WeekendInput | undefined {
  if (!isObj(x) || !isObj(x.windows)) return undefined;
  const w = x.windows;
  const focus = GENRES.find((g) => g === x.focus);
  return {
    windows: Object.fromEntries(DAY_KEYS.map((k) => [k, LIGHT_WINDOWS.filter((v) => arr(w[k]).includes(v))])) as WeekendInput['windows'],
    maxTravelHours: x.maxTravelHours === 1 || x.maxTravelHours === 3 ? x.maxTravelHours : 2,
    travelMode: x.travelMode === 'transit' ? 'transit' : 'car',
    startPointId: isId(x.startPointId) ? x.startPointId : 'here',
    ...(focus ? { focus } : {}),
    allowOvernight: x.allowOvernight === true,
  };
}

function cleanPhoto(x: unknown): PhotoRow | undefined {
  if (!isObj(x) || !isId(x.id) || !isId(x.spotId) || typeof x.data !== 'string') return undefined;
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(x.data);
  if (!m?.[1] || !m[2]) return undefined;
  try {
    const bytes = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
    return {
      id: x.id,
      spotId: x.spotId,
      blob: new Blob([bytes], { type: m[1] }),
      width: isNum(x.width, 1, 20000) ? x.width : 1,
      height: isNum(x.height, 1, 20000) ? x.height : 1,
      createdAt: isStr(x.createdAt) && Number.isFinite(Date.parse(x.createdAt)) ? x.createdAt : new Date(0).toISOString(),
    };
  } catch {
    return undefined;
  }
}

/** Items of `b` win over items of `a` with the same id. */
const mergeById = <T extends { id: string }>(a: readonly T[], b: readonly T[]): T[] => [...a.filter((x) => !b.some((y) => y.id === x.id)), ...b];

/**
 * merge: adds, and the file wins for things with the same id. replace: everything in the backup's scope is swapped
 * for the file (chosen plans stay). The language stays as set on this device when merging.
 */
export async function importBackup(db: PhotoDB, text: string, mode: ImportMode): Promise<ImportResult> {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'notJson' };
  }
  if (!isObj(raw) || raw.format !== BACKUP_FORMAT) return { ok: false, error: 'notBackup' };
  if (!isNum(raw.version, 1, 1e6) || raw.version > BACKUP_VERSION) return { ok: false, error: 'newer' };

  const spots = arr(raw.spots).map(cleanSpot).filter((s): s is Spot => !!s);
  const photos = arr(raw.photos).map(cleanPhoto).filter((p): p is PhotoRow => !!p);
  const marks = isObj(raw.marks) ? Object.entries(raw.marks).filter(([id]) => SEED_IDS.has(id)).map(([id, m]) => [id, cleanMarks(m)] as const) : [];
  const gear = cleanGear(raw.gear);
  const profile = cleanProfile(raw.profile);
  const input = cleanInput(raw.input);
  const skipped = arr(raw.spots).length - spots.length + (arr(raw.photos).length - photos.length);

  await ensureSeed(db);
  await db.transaction('rw', db.spots, db.settings, db.photos, async () => {
    if (mode === 'replace') {
      await Promise.all([db.spots.clear(), db.photos.clear()]);
      await db.spots.bulkPut(SEED_SPOTS);
    }
    await db.spots.bulkPut(spots);
    for (const [id, m] of marks) {
      const s = await db.spots.get(id);
      if (s) await db.spots.put({ ...s, ...m });
    }
    // Photos of spots that do not exist would never be shown.
    const known = new Set(await db.spots.toCollection().primaryKeys());
    await db.photos.bulkPut(photos.filter((p) => known.has(p.spotId)));

    const oldGear = await getGear(db);
    await db.settings.put({
      key: 'gear',
      value: mode === 'replace' ? gear : { bodies: mergeById(oldGear.bodies, gear.bodies), lenses: mergeById(oldGear.lenses, gear.lenses), accessories: [...new Set([...oldGear.accessories, ...gear.accessories])] },
    });
    if (profile) {
      const old = await getProfile(db);
      await db.settings.put({ key: 'profile', value: mode === 'replace' ? profile : { ...profile, language: old.language, startPoints: mergeById(old.startPoints, profile.startPoints) } });
    }
    if (input) await db.settings.put({ key: 'input', value: input });
  });
  return { ok: true, spots: spots.length, marked: marks.length, photos: photos.length, gear: gear.bodies.length + gear.lenses.length, skipped };
}
