// Share a plan as a link without a server: the plan travels in the URL fragment (#s=…), which browsers never send
// to the web server. Texts travel as keys, so the recipient reads the plan in their own language.
// Not included on purpose: the start point, when you leave and get home, your notes, shot list and gear.
//
// The link comes from outside, so decoding trusts nothing: size limits, types, ranges and known text keys only.

import type { ConditionFacts, Genre, IsoDate, LightWindow, Minutes, ScheduleItem, ScheduleKind, Suggestion, Spot, Text } from '../engine/types';
import { GENRES, LIGHT_WINDOWS } from '../engine/types';
import { en } from '../i18n/en';

export interface SharedShoot {
  /** Start-list id, if it is one. */
  id?: string;
  name: string;
  nameDe?: string;
  lat: number;
  lon: number;
  ele: number;
  parking?: { lat: number; lon: number };
  walk: number;
  genre: Genre;
  date: IsoDate;
  window: LightWindow;
  score: number;
  facts: ConditionFacts;
  reasons: Text[];
}

export interface SharedPlan {
  v: 1;
  /** When the forecast was made, ISO. */
  at: string;
  shoots: SharedShoot[];
  /** Without leaving home and coming back. `day` = index of the shoot's date. */
  schedule: ScheduleItem[];
}

const MAX_LINK = 8_000;
const MAX_JSON = 40_000;
const PRIVATE: ScheduleKind[] = ['leave', 'home', 'overnight'];
const KINDS: ScheduleKind[] = ['leave', 'parking', 'lift', 'spot', 'event', 'end', 'home', 'overnight'];

const r5 = (x: number) => Math.round(x * 1e5) / 1e5;

export function sharedPlanFrom(s: Suggestion, spots: ReadonlyMap<string, Spot>, at: string): SharedPlan {
  return {
    v: 1,
    at,
    shoots: s.shoots.flatMap((sh) => {
      const spot = spots.get(sh.spotId);
      if (!spot) return [];
      return [
        {
          ...(spot.own ? {} : { id: spot.id }),
          name: spot.name,
          ...(spot.nameDe ? { nameDe: spot.nameDe } : {}),
          lat: r5(spot.point.lat),
          lon: r5(spot.point.lon),
          ele: Math.round(spot.point.elevation),
          ...(spot.parking ? { parking: { lat: r5(spot.parking.lat), lon: r5(spot.parking.lon) } } : {}),
          walk: spot.walkMinutes,
          genre: sh.genre,
          date: sh.date,
          window: sh.window,
          score: sh.conditions.score,
          facts: sh.conditions.facts,
          reasons: sh.conditions.reasons,
        },
      ];
    }),
    schedule: s.schedule.filter((i) => !PRIVATE.includes(i.kind)),
  };
}

// ---------------------------------------------------------------------------
// Encoding: JSON → deflate (where the browser can) → base64url. First character: «z» compressed, «j» plain.

const toBase64Url = (bytes: Uint8Array) => {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromBase64Url = (s: string) => {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4)), (c) => c.charCodeAt(0));
};

/** Reads a stream up to `max` bytes; more is refused (a tiny link must not unpack into something huge). */
async function readAll(stream: ReadableStream<Uint8Array>, max: number): Promise<Uint8Array> {
  const reader = stream.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      void reader.cancel();
      throw new Error('too large');
    }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

export async function encodePlan(p: SharedPlan): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(p));
  if (typeof CompressionStream === 'undefined') return `j${toBase64Url(bytes)}`;
  try {
    const packed = await readAll(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw')) as ReadableStream<Uint8Array>, MAX_JSON);
    return `z${toBase64Url(packed)}`;
  } catch {
    return `j${toBase64Url(bytes)}`;
  }
}

/** Undefined for anything that is not a valid plan (never throws). */
export async function decodePlan(data: string | undefined): Promise<SharedPlan | undefined> {
  if (!data || data.length > MAX_LINK) return undefined;
  try {
    const bytes = fromBase64Url(data.slice(1));
    const json =
      data[0] === 'z' ? await readAll(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')) as ReadableStream<Uint8Array>, MAX_JSON) : data[0] === 'j' ? bytes : undefined;
    return json && validate(JSON.parse(new TextDecoder().decode(json)));
  } catch {
    return undefined;
  }
}

export const planFromHash = (hash: string): string | undefined => /[#&]s=([A-Za-z0-9_-]+)/.exec(hash)?.[1];

export function shareUrl(data: string, base: string): string {
  const u = new URL(base);
  u.search = '?view=shared';
  u.hash = `s=${data}`;
  return u.href;
}

// ---------------------------------------------------------------------------
// Validation

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
const num = (x: unknown, min: number, max: number): number => {
  if (typeof x !== 'number' || !Number.isFinite(x) || x < min || x > max) throw new Error('number');
  return x;
};
const str = (x: unknown, max = 80): string => {
  if (typeof x !== 'string' || !x.trim()) throw new Error('text');
  return x.slice(0, max);
};
const one = <T extends string>(x: unknown, list: readonly T[]): T => {
  if (!list.includes(x as T)) throw new Error('value');
  return x as T;
};
const isoDate = (x: unknown): IsoDate => {
  if (typeof x !== 'string' || !/^20\d\d-[01]\d-[0-3]\d$/.test(x)) throw new Error('date');
  return x;
};
const point = (x: unknown) => {
  if (!isObj(x)) throw new Error('point');
  return { lat: num(x.lat, -90, 90), lon: num(x.lon, -180, 180) };
};

/** Only texts the app knows; parameters are short plain values. */
function text(x: unknown): Text | undefined {
  if (!isObj(x) || typeof x.key !== 'string' || !(x.key in en)) return undefined;
  if (!isObj(x.params)) return { key: x.key };
  const params: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(x.params).slice(0, 8)) {
    if (typeof v === 'number' && Number.isFinite(v)) params[k] = v;
    else if (typeof v === 'string') params[k] = v.slice(0, 60);
  }
  return { key: x.key, params };
}
const texts = (x: unknown) => (Array.isArray(x) ? x.slice(0, 4).map(text).filter((t): t is Text => !!t) : []);

function facts(x: unknown): ConditionFacts {
  if (!isObj(x)) throw new Error('facts');
  const opt = (k: string, max: number) => (typeof x[k] === 'number' ? { [k]: num(x[k], 0, max) } : {});
  return {
    tempMin: num(x.tempMin, -60, 60),
    tempMax: num(x.tempMax, -60, 60),
    cloudMean: num(x.cloudMean, 0, 100),
    lowCloudMean: num(x.lowCloudMean, 0, 100),
    gustMax: num(x.gustMax, 0, 400),
    precipSum: num(x.precipSum, 0, 1000),
    ...opt('fogSea', 100),
    ...opt('fogTop', 5000),
    ...opt('moonIllumination', 1),
    ...opt('newSnow72h', 500),
  };
}

function validate(x: unknown): SharedPlan | undefined {
  if (!isObj(x) || x.v !== 1 || !Array.isArray(x.shoots) || x.shoots.length < 1 || x.shoots.length > 2) return undefined;
  const at = typeof x.at === 'string' && Number.isFinite(Date.parse(x.at)) ? new Date(x.at).toISOString() : undefined;
  if (!at) return undefined;
  const shoots = x.shoots.map((s: unknown): SharedShoot => {
    if (!isObj(s)) throw new Error('shoot');
    return {
      ...(typeof s.id === 'string' && /^[a-z0-9-]{1,40}$/.test(s.id) ? { id: s.id } : {}),
      name: str(s.name),
      ...(typeof s.nameDe === 'string' && s.nameDe ? { nameDe: str(s.nameDe) } : {}),
      ...point(s),
      ele: num(s.ele, -100, 5000),
      ...(s.parking !== undefined ? { parking: point(s.parking) } : {}),
      walk: num(s.walk, 0, 1000),
      genre: one(s.genre, GENRES),
      date: isoDate(s.date),
      window: one(s.window, LIGHT_WINDOWS),
      score: num(s.score, 0, 100),
      facts: facts(s.facts),
      reasons: texts(s.reasons),
    };
  });
  const schedule = (Array.isArray(x.schedule) ? x.schedule.slice(0, 20) : []).flatMap((i: unknown): ScheduleItem[] => {
    if (!isObj(i)) return [];
    const label = text(i.text);
    if (!label) return [];
    const time: Minutes = num(i.time, 0, 2880);
    return [{ time, kind: one(i.kind, KINDS), text: label, ...(i.day === 'sat' || i.day === 'sun' ? { day: i.day } : {}) }];
  });
  return { v: 1, at, shoots, schedule };
}

/** An own spot from a shared shoot (for «Add to my spots»). */
export function spotFromShared(s: SharedShoot, id: string): Spot {
  return {
    id,
    name: s.name,
    ...(s.nameDe ? { nameDe: s.nameDe } : {}),
    point: { lat: s.lat, lon: s.lon, elevation: s.ele },
    ...(s.parking ? { parking: s.parking } : {}),
    walkMinutes: s.walk,
    genres: { [s.genre]: { windows: [s.window] } },
    own: true,
    favorite: true,
  };
}
