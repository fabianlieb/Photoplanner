// 15-minute forecast (Open-Meteo, ICON-D2: real 15-minute steps for about the next 48 hours) for the rainbow
// and rain-stop times in the shoot plan. Only the spot's coordinates are sent. Kept in memory for 20 minutes.

import type { WeatherStep } from '../engine/rainbow';
import type { GeoPoint, IsoDate } from '../engine/types';
import { OPEN_METEO_URL } from './openMeteo';

const MAX_AGE_MS = 20 * 60000;
const memo = new Map<string, { at: number; data: Promise<Record<IsoDate, WeatherStep[]>> }>();

export function buildNowcastUrl(p: GeoPoint): string {
  const q = new URLSearchParams({
    latitude: p.lat.toFixed(4),
    longitude: p.lon.toFixed(4),
    elevation: String(Math.round(p.elevation)),
    minutely_15: 'precipitation,sunshine_duration',
    models: 'icon_d2',
    forecast_days: '3',
    timezone: 'Europe/Zurich',
  });
  return `${OPEN_METEO_URL}?${q.toString()}`;
}

/** Steps per local date; empty where the model has no data (beyond ~48 h). */
export function parseNowcast(json: unknown): Record<IsoDate, WeatherStep[]> {
  const m = (json as { minutely_15?: { time?: string[]; precipitation?: (number | null)[]; sunshine_duration?: (number | null)[] } })?.minutely_15;
  const out: Record<IsoDate, WeatherStep[]> = {};
  m?.time?.forEach((time, i) => {
    const precipitation = m.precipitation?.[i];
    if (precipitation === null || precipitation === undefined) return;
    const sun = m.sunshine_duration?.[i];
    const date = time.slice(0, 10);
    const start = Number(time.slice(11, 13)) * 60 + Number(time.slice(14, 16));
    (out[date] ??= []).push({ start, length: 15, precipitation, ...(sun !== null && sun !== undefined ? { sunshine: sun / 900 } : {}) });
  });
  return out;
}

export async function loadNowcast(p: GeoPoint, now: Date = new Date(), fetchFn: typeof fetch = fetch): Promise<Record<IsoDate, WeatherStep[]>> {
  const key = `${p.lat.toFixed(3)},${p.lon.toFixed(3)}`;
  const hit = memo.get(key);
  if (hit && now.getTime() - hit.at < MAX_AGE_MS) return hit.data;
  // One request per spot, also when several views ask at the same time.
  const data = fetchFn(buildNowcastUrl(p), { signal: AbortSignal.timeout(8000) }).then(async (r) => {
    if (!r.ok) throw new Error(String(r.status));
    return parseNowcast(await r.json());
  });
  memo.set(key, { at: now.getTime(), data });
  data.catch(() => memo.delete(key));
  return data;
}
