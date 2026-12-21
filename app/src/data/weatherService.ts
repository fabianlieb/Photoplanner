// Loads weather for all spots: from the IndexedDB cache if fresh, else from Open-Meteo.
// Offline or on errors, the last cached data is used and flagged. (From the Weekendplanner.)

import type { GeoPoint, IsoDate, PointDayWeather, Spot, SpotWeather } from '../engine/types';
import type { PhotoDB, WeatherCacheRow } from './db';
import { fetchFogTops } from './fogProfile';
import { fetchForecast, type FetchFn } from './openMeteo';

/** Cached data younger than this is used without a new request. */
export const CACHE_MAX_AGE_MINUTES = 90;
/** Cache rows older than this are deleted. */
export const CACHE_PRUNE_DAYS = 14;

export const pointKey = (p: GeoPoint) => `${p.lat.toFixed(4)},${p.lon.toFixed(4)},${Math.round(p.elevation)}`;

export interface WeatherLoadResult {
  weather: Record<string, SpotWeather>;
  /** Oldest fetch time of the data used. */
  fetchedAt?: string;
  /** True if at least some data comes from an old cache because the request failed. */
  fromStaleCache: boolean;
  error?: string;
}

export interface WeatherLoadOptions {
  now?: Date;
  fetchFn?: FetchFn;
  /** Ignore the cache age and request new data. */
  forceRefresh?: boolean;
  /** Use cached data only up to this age (default CACHE_MAX_AGE_MINUTES). */
  maxAgeMinutes?: number;
}

export async function loadWeather(db: PhotoDB, spots: readonly Spot[], opts: WeatherLoadOptions = {}): Promise<WeatherLoadResult> {
  const now = opts.now ?? new Date();
  const points = new Map<string, GeoPoint>();
  const valleyKeys = new Set<string>();
  for (const s of spots) {
    points.set(pointKey(s.point), s.point);
    if (s.valley) {
      points.set(pointKey(s.valley), s.valley);
      valleyKeys.add(pointKey(s.valley));
    }
  }

  const keys = [...points.keys()];
  const cached = new Map<string, WeatherCacheRow>();
  for (const row of await db.weatherCache.bulkGet(keys)) if (row) cached.set(row.key, row);

  const maxAge = (opts.maxAgeMinutes ?? CACHE_MAX_AGE_MINUTES) * 60000;
  const isFresh = (r: WeatherCacheRow | undefined) => !!r && now.getTime() - Date.parse(r.fetchedAt) < maxAge;
  const toFetch = opts.forceRefresh ? keys : keys.filter((k) => !isFresh(cached.get(k)));

  let error: string | undefined;
  let fromStaleCache = false;
  if (toFetch.length > 0) {
    const { days, error: failed } = await fetchForecast(toFetch.map((k) => points.get(k) as GeoPoint), opts.fetchFn);
    // Fog top for the valley points (optional: without it the fog sea is judged as before).
    const valleys = toFetch.map((k, i) => ({ k, i })).filter((x) => valleyKeys.has(x.k) && days[x.i]);
    try {
      const tops = await fetchFogTops(valleys.map((x) => points.get(x.k) as GeoPoint), opts.fetchFn);
      valleys.forEach(({ i }, j) => {
        const map = tops[j];
        if (!map?.size) return;
        for (const day of Object.values(days[i] ?? {})) {
          for (const h of day.hours) {
            const top = map.get(`${day.date}T${String(h.hour).padStart(2, '0')}`);
            if (top !== undefined) h.fogTop = top;
          }
        }
      });
    } catch {
      // no fog top this time
    }
    // What has arrived is kept, even if another part failed.
    const fetchedAt = now.toISOString();
    const rows: WeatherCacheRow[] = toFetch.flatMap((key, i) => (days[i] ? [{ key, fetchedAt, days: days[i] }] : []));
    await db.weatherCache.bulkPut(rows);
    for (const r of rows) cached.set(r.key, r);
    if (failed) {
      error = failed.message;
      fromStaleCache = toFetch.some((k, i) => !days[i] && cached.has(k));
    }
  }

  const pruneBefore = new Date(now.getTime() - CACHE_PRUNE_DAYS * 86400000).toISOString();
  await db.weatherCache.where('fetchedAt').below(pruneBefore).delete();

  const daysFor = (p: GeoPoint): Record<IsoDate, PointDayWeather> => cached.get(pointKey(p))?.days ?? {};
  const weather: Record<string, SpotWeather> = {};
  let oldest: string | undefined;
  for (const s of spots) {
    weather[s.id] = { point: daysFor(s.point), ...(s.valley ? { valley: daysFor(s.valley) } : {}) };
    for (const p of [s.point, s.valley]) {
      if (!p) continue;
      const at = cached.get(pointKey(p))?.fetchedAt;
      if (at && (!oldest || at < oldest)) oldest = at;
    }
  }
  return { weather, ...(oldest ? { fetchedAt: oldest } : {}), fromStaleCache, ...(error ? { error } : {}) };
}
