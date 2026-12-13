// Pressure-level profile (Open-Meteo, global best-match model: MeteoSwiss does not provide levels) for the
// valley points, turned into a fog top per hour. One extra request for the few valley points only.

import { fogTopFromProfile, type Level } from '../engine/fogTop';
import type { GeoPoint } from '../engine/types';
import { OPEN_METEO_URL, type FetchFn } from './openMeteo';

export const LEVELS = [1000, 975, 950, 925, 900, 850, 800] as const;

export function buildProfileUrl(points: readonly GeoPoint[]): string {
  const vars = LEVELS.flatMap((l) => [`relative_humidity_${l}hPa`, `cloud_cover_${l}hPa`, `geopotential_height_${l}hPa`]);
  const p = new URLSearchParams({
    latitude: points.map((x) => x.lat.toFixed(4)).join(','),
    longitude: points.map((x) => x.lon.toFixed(4)).join(','),
    hourly: vars.join(','),
    models: 'best_match',
    timezone: 'Europe/Zurich',
    forecast_days: '8',
  });
  return `${OPEN_METEO_URL}?${p.toString()}`;
}

type Hourly = { time: string[] } & Record<string, (number | null)[] | string[]>;

/** Fog top per «YYYY-MM-DDTHH» for one location of the response. */
export function parseProfile(hourly: Hourly, ground: number): Map<string, number> {
  const out = new Map<string, number>();
  hourly.time.forEach((time, i) => {
    const levels: Level[] = [];
    for (const l of LEVELS) {
      const height = (hourly[`geopotential_height_${l}hPa`] as (number | null)[] | undefined)?.[i];
      const rh = (hourly[`relative_humidity_${l}hPa`] as (number | null)[] | undefined)?.[i];
      const cloud = (hourly[`cloud_cover_${l}hPa`] as (number | null)[] | undefined)?.[i];
      if (height == null || rh == null || cloud == null) continue;
      levels.push({ height, rh, cloud });
    }
    const top = levels.length >= 4 ? fogTopFromProfile(levels, ground) : undefined;
    if (top !== undefined) out.set(time.slice(0, 13), top);
  });
  return out;
}

/** Fog tops per point (same order). Throws on network errors; the caller treats them as optional. */
export async function fetchFogTops(points: readonly GeoPoint[], fetchFn: FetchFn = (u) => fetch(u)): Promise<Map<string, number>[]> {
  if (points.length === 0) return [];
  const res = await fetchFn(buildProfileUrl(points));
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = (await res.json()) as unknown;
  const list = (Array.isArray(body) ? body : [body]) as { hourly?: Hourly }[];
  return points.map((p, i) => {
    const h = list[i]?.hourly;
    return h && Array.isArray(h.time) ? parseProfile(h, p.elevation) : new Map();
  });
}
