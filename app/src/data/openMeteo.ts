// Open-Meteo client. Weather data by Open-Meteo.com (CC BY 4.0), non-commercial use.
//
// One request asks for two models at once:
//  - `meteoswiss_icon_seamless` (ICON-CH1 for ~33 h, then ICON-CH2 up to ~120 h)
//  - `best_match` (global), used hour by hour where MeteoSwiss has no data (beyond ~5 days)
//    and always for visibility, which the MeteoSwiss models do not provide.
// Verified against the live API on 2026-11-27.

import type { GeoPoint, HourWeather, IsoDate, PointDayWeather } from '../engine/types';

export const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast';
export const PRIMARY_MODEL = 'meteoswiss_icon_seamless';
export const FALLBACK_MODEL = 'best_match';
export const ATTRIBUTION = 'Weather data by Open-Meteo.com';
export const ATTRIBUTION_LICENSE = 'CC BY 4.0';

export const MODEL_LABEL = {
  primary: 'ICON-CH (MeteoSwiss)',
  fallback: 'Global model (best match)',
  mixed: 'ICON-CH + global model',
} as const;

const HOURLY = [
  'temperature_2m',
  'cloud_cover',
  'cloud_cover_low',
  'cloud_cover_mid',
  'cloud_cover_high',
  'wind_speed_10m',
  'wind_gusts_10m',
  'visibility',
  'sunshine_duration',
  'precipitation',
  'snowfall',
] as const;
type HourlyVar = (typeof HOURLY)[number];

/** Locations per request: small parts (~30 KB each location) get through a weak connection more easily. */
export const MAX_LOCATIONS_PER_REQUEST = 25;
export const PAST_DAYS = 3;
export const FORECAST_DAYS = 8;

/** Minimum number of usable hours for a day to count as covered. */
const MIN_HOURS_PER_DAY = 20;

export function buildForecastUrl(points: readonly GeoPoint[]): string {
  const p = new URLSearchParams({
    latitude: points.map((x) => x.lat.toFixed(4)).join(','),
    longitude: points.map((x) => x.lon.toFixed(4)).join(','),
    elevation: points.map((x) => Math.round(x.elevation)).join(','),
    hourly: HOURLY.join(','),
    models: `${PRIMARY_MODEL},${FALLBACK_MODEL}`,
    timezone: 'Europe/Zurich',
    wind_speed_unit: 'kmh',
    past_days: String(PAST_DAYS),
    forecast_days: String(FORECAST_DAYS),
  });
  return `${OPEN_METEO_URL}?${p.toString()}`;
}

export interface LocationResponse {
  latitude: number;
  longitude: number;
  elevation: number;
  hourly: { time: string[] } & Record<string, (number | null)[] | string[]>;
}

/** The message is shown in the app; one starting with «@» is a text key (translated when shown). */
export class OpenMeteoError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = 'OpenMeteoError';
  }
}

function series(h: LocationResponse['hourly'], v: HourlyVar, model: string): (number | null)[] | undefined {
  const s = h[`${v}_${model}`];
  return Array.isArray(s) ? (s as (number | null)[]) : undefined;
}

/** Hour-by-hour merge: MeteoSwiss value if present, else global value. */
function merged(h: LocationResponse['hourly'], v: HourlyVar, i: number): { value: number | null; primary: boolean } {
  const a = series(h, v, PRIMARY_MODEL)?.[i];
  if (a !== null && a !== undefined) return { value: a, primary: true };
  const b = series(h, v, FALLBACK_MODEL)?.[i];
  return { value: b ?? null, primary: false };
}

/** Converts one location of the response into days in the engine format. */
export function parseLocation(loc: LocationResponse): Record<IsoDate, PointDayWeather> {
  const h = loc.hourly;
  const times = h.time;
  const snow: number[] = times.map((_, i) => merged(h, 'snowfall', i).value ?? 0);

  const byDate = new Map<IsoDate, { hours: HourWeather[]; primary: number; total: number; startIndex: number }>();
  times.forEach((t, i) => {
    const date = t.slice(0, 10);
    const hour = Number(t.slice(11, 13));
    const val = (v: HourlyVar) => merged(h, v, i);
    const temp = val('temperature_2m');
    const cloud = val('cloud_cover');
    const gust = val('wind_gusts_10m');
    let entry = byDate.get(date);
    if (!entry) {
      entry = { hours: [], primary: 0, total: 0, startIndex: i };
      byDate.set(date, entry);
    }
    if (temp.value === null || cloud.value === null || gust.value === null) return;
    const sunshine = val('sunshine_duration').value;
    const visibility = val('visibility').value;
    entry.total += 1;
    if (temp.primary) entry.primary += 1;
    entry.hours.push({
      hour,
      temperature: temp.value,
      cloudCover: cloud.value,
      cloudLow: val('cloud_cover_low').value ?? cloud.value,
      cloudMid: val('cloud_cover_mid').value ?? 0,
      cloudHigh: val('cloud_cover_high').value ?? 0,
      windSpeed: val('wind_speed_10m').value ?? 0,
      windGusts: gust.value,
      ...(visibility !== null ? { visibility } : {}),
      ...(sunshine !== null ? { sunshineMinutes: Math.min(60, sunshine / 60) } : {}),
      precipitation: val('precipitation').value ?? 0,
      snowfall: snow[i] ?? 0,
    });
  });

  const out: Record<IsoDate, PointDayWeather> = {};
  for (const [date, e] of byDate) {
    if (e.total < MIN_HOURS_PER_DAY) continue; // incomplete day → treated as missing (fail closed)
    // New snow: 72 h before 08:00 of this day.
    const eight = times.indexOf(`${date}T08:00`);
    const end = eight >= 0 ? eight : e.startIndex + 8;
    const newSnow72h = snow.slice(Math.max(0, end - 72), end).reduce((a, b) => a + b, 0);
    out[date] = {
      date,
      hours: e.hours,
      newSnow72h: Math.round(newSnow72h * 10) / 10,
      model: e.primary === e.total ? MODEL_LABEL.primary : e.primary === 0 ? MODEL_LABEL.fallback : MODEL_LABEL.mixed,
    };
  }
  return out;
}

export type FetchFn = (url: string) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

/** Parts loaded at the same time. */
const PARALLEL = 3;
/** Waiting time before the second and third attempt, ms. */
export const RETRY_AFTER_MS = [600, 2000];
const TIMEOUT_MS = 20_000;
const defaultFetch: FetchFn = (u) => fetch(u, { signal: AbortSignal.timeout(TIMEOUT_MS) });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface ForecastResult {
  /** In the order of the points; undefined where loading failed. */
  days: (Record<IsoDate, PointDayWeather> | undefined)[];
  error?: OpenMeteoError;
}

/** One request; the error says whether another attempt makes sense. */
async function fetchPart(points: readonly GeoPoint[], fetchFn: FetchFn): Promise<Record<IsoDate, PointDayWeather>[]> {
  let res: Awaited<ReturnType<FetchFn>>;
  try {
    res = await fetchFn(buildForecastUrl(points));
  } catch {
    throw new OpenMeteoError('@weather.offline');
  }
  let body: unknown;
  try {
    body = await res.json();
  } catch {
    // Cut off on the way (bad reception, app in the background or updating itself), or an error page.
    throw new OpenMeteoError(res.ok ? '@weather.interrupted' : `Open-Meteo: HTTP ${res.status}`, res.ok ? undefined : res.status);
  }
  if (res.status === 429) throw new OpenMeteoError('@weather.busy', 429);
  if (!res.ok) {
    const reason = body && typeof body === 'object' && 'reason' in body ? String((body as { reason: unknown }).reason) : `HTTP ${res.status}`;
    throw new OpenMeteoError(`Open-Meteo: ${reason}`, res.status);
  }
  const list = (Array.isArray(body) ? body : [body]) as LocationResponse[];
  if (list.length !== points.length || list.some((l) => !l || !l.hourly || !Array.isArray(l.hourly.time))) throw new OpenMeteoError('@weather.incomplete');
  return list.map(parseLocation);
}

/** Asking again at once does not help if the request is wrong or the limit per minute is used up (the screen tries again later). */
const isFinal = (e: OpenMeteoError) => e.status !== undefined && e.status >= 400 && e.status < 500;

/**
 * Fetches the forecast for all points in small parts, each with up to three attempts. What has arrived is returned
 * even if some parts failed; `error` then says why. Never throws.
 */
export async function fetchForecast(points: readonly GeoPoint[], fetchFn: FetchFn = defaultFetch, retryAfterMs: readonly number[] = RETRY_AFTER_MS): Promise<ForecastResult> {
  const days: ForecastResult['days'] = points.map(() => undefined);
  const starts = Array.from({ length: Math.ceil(points.length / MAX_LOCATIONS_PER_REQUEST) }, (_, i) => i * MAX_LOCATIONS_PER_REQUEST);
  let error: OpenMeteoError | undefined;
  const worker = async () => {
    for (let from = starts.shift(); from !== undefined; from = starts.shift()) {
      const part = points.slice(from, from + MAX_LOCATIONS_PER_REQUEST);
      for (let attempt = 0; ; attempt++) {
        try {
          const result = await fetchPart(part, fetchFn);
          result.forEach((d, i) => (days[(from as number) + i] = d));
          break;
        } catch (e) {
          const err = e instanceof OpenMeteoError ? e : new OpenMeteoError(e instanceof Error ? e.message : String(e));
          const wait = retryAfterMs[attempt];
          if (wait === undefined || isFinal(err)) {
            error = err;
            break;
          }
          await sleep(wait);
        }
      }
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  return { days, ...(error ? { error } : {}) };
}
