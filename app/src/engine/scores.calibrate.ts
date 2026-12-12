// Calibration run (`npm run calibrate`, needs internet; not part of `npm test`).
// Replays past weather (Open-Meteo historical forecast API: the archived MeteoSwiss ICON-CH / global model
// forecasts) through the engine for a sample of start-list spots and prints how the condition scores are
// distributed per genre and season, plus fog-sea and clear-night frequencies. Used to set THRESHOLDS so that
// «very good» stays special (see app/CALIBRATION.md).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'vitest';
import { parseLocation, type LocationResponse } from '../data/openMeteo';
import { SEED_SPOTS } from '../data/seed';
import { conditions, hoursOver } from './conditions';
import type { GeoPoint, Genre, IsoDate, PointDayWeather, Spot, SpotWeather } from './types';
import { addDays, mean } from './util';
import { computeDayWindows } from './windows';

const SAMPLE = ['hoernli', 'uetliberg', 'raten', 'seealpsee', 'rigi', 'ibergeregg', 'gurnigel', 'chasseral', 'zh-oldtown', 'basel-rhine', 'klingnau', 'langenberg'];
const SEASONS: { name: string; start: IsoDate; end: IsoDate }[] = [
  { name: 'winter 25/26', start: '2025-11-01', end: '2026-02-28' },
  { name: 'summer 2025', start: '2025-06-01', end: '2025-08-31' },
];
const HOURLY = 'temperature_2m,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,wind_speed_10m,wind_gusts_10m,visibility,sunshine_duration,precipitation,snowfall';

const CACHE_DIR = join(process.cwd(), '.calibrate-cache');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Archived forecast for a point, cached on disk (the free API limits how much can be fetched per minute). */
async function history(p: GeoPoint, start: IsoDate, end: IsoDate): Promise<Record<IsoDate, PointDayWeather>> {
  const file = join(CACHE_DIR, `${p.lat.toFixed(4)}_${p.lon.toFixed(4)}_${Math.round(p.elevation)}_${start}_${end}.json`);
  if (existsSync(file)) return parseLocation(JSON.parse(readFileSync(file, 'utf8')) as LocationResponse);
  const body = await fetchHistory(p, start, end);
  mkdirSync(CACHE_DIR, { recursive: true });
  writeFileSync(file, JSON.stringify(body));
  return parseLocation(body);
}

async function fetchHistory(p: GeoPoint, start: IsoDate, end: IsoDate): Promise<LocationResponse> {
  const q = new URLSearchParams({
    latitude: p.lat.toFixed(4),
    longitude: p.lon.toFixed(4),
    elevation: String(Math.round(p.elevation)),
    hourly: HOURLY,
    models: 'meteoswiss_icon_seamless,best_match',
    timezone: 'Europe/Zurich',
    wind_speed_unit: 'kmh',
    // A day of margin so nights past midnight have data.
    start_date: start,
    end_date: addDays(end, 1),
  });
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(`https://historical-forecast-api.open-meteo.com/v1/forecast?${q}`);
    if (r.ok) return (await r.json()) as LocationResponse;
    if (r.status !== 429 || attempt >= 4) throw new Error(`HTTP ${r.status}`);
    await sleep(65_000); // rate limit: wait for the next minute
  }
}

const pct = (n: number, total: number) => (total === 0 ? '  –' : `${Math.round((100 * n) / total)
  .toString()
  .padStart(3)}%`);

describe('calibration', () => {
  it('score distribution on past weather', { timeout: 1_800_000 }, async () => {
    const spots = SAMPLE.map((id) => SEED_SPOTS.find((s) => s.id === id)).filter((s): s is Spot => !!s);
    for (const season of SEASONS) {
      const weather = new Map<string, SpotWeather>();
      for (const s of spots) {
        const point = await history(s.point, season.start, season.end);
        const valley = s.valley ? await history(s.valley, season.start, season.end) : undefined;
        weather.set(s.id, { point, ...(valley ? { valley } : {}) });
      }
      const scores: Record<Genre, number[]> = { landscape: [], astro: [], wildlife: [], street: [] };
      const fog: number[] = [];
      const clearNights: number[] = [];
      for (let date = season.start; date <= season.end; date = addDays(date, 1)) {
        const month = Number(date.slice(5, 7));
        for (const s of spots) {
          const w = weather.get(s.id);
          if (!w) continue;
          const dw = computeDayWindows(date, s.point, 25 * 60);
          for (const genre of Object.keys(s.genres) as Genre[]) {
            const g = s.genres[genre];
            if (!g || (g.months && !g.months.includes(month))) continue;
            for (const window of g.windows) {
              const c = conditions({ genre, window, date, dw, spot: s, weather: w });
              if (!c) continue;
              scores[genre].push(c.score);
              if (genre === 'landscape' && window === 'sunrise' && c.facts.fogSea !== undefined) fog.push(c.facts.fogSea);
              if (genre === 'astro') {
                const dark = { start: dw.astro.darkStart ?? dw.windows.night.start, end: Math.min(dw.windows.night.end, dw.astro.darkEnd ?? 1e9) };
                clearNights.push(mean(hoursOver(w.point, date, dark).map((h) => h.cloudCover)));
              }
            }
          }
        }
      }
      console.log(`\n=== ${season.name} (${spots.length} spots) ===`);
      console.log('genre       windows  very good  good   fair   weak   median');
      for (const genre of Object.keys(scores) as Genre[]) {
        const list = scores[genre].sort((a, b) => a - b);
        const n = list.length;
        const vg = list.filter((x) => x >= 75).length;
        const gd = list.filter((x) => x >= 60 && x < 75).length;
        const fr = list.filter((x) => x >= 40 && x < 60).length;
        const wk = list.filter((x) => x < 40).length;
        console.log(`${genre.padEnd(10)} ${String(n).padStart(7)}  ${pct(vg, n)}     ${pct(gd, n)}  ${pct(fr, n)}  ${pct(wk, n)}   ${list[Math.floor(n / 2)] ?? '–'}`);
      }
      if (fog.length) console.log(`fog sea likely (≥70 %) on ${pct(fog.filter((x) => x >= 70).length, fog.length)} of sunrise windows at fog-sea spots (${fog.length})`);
      if (clearNights.length) console.log(`clear dark hours (cloud < 30 %) on ${pct(clearNights.filter((x) => x < 30).length, clearNights.length)} of astro nights (${clearNights.length})`);
    }
  });
});
