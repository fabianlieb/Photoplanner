import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import type { GeoPoint } from '../engine/types';
import { PhotoDB } from './db';
import { fetchForecast, MAX_LOCATIONS_PER_REQUEST, type FetchFn } from './openMeteo';
import { planIsStale } from './planner';
import { SEED_SPOTS } from './seed';
import { loadWeather } from './weatherService';

const NO_WAIT = [0, 0];
const points = (n: number): GeoPoint[] => Array.from({ length: n }, (_, i) => ({ lat: 46 + i / 100, lon: 8, elevation: 500 }));
const HOURS = Array.from({ length: 24 }, (_, h) => `2026-12-26T${String(h).padStart(2, '0')}:00`);
/** A forecast for one place; the temperature is its latitude, to check the order. */
const place = (lat: number) => ({
  latitude: lat,
  longitude: 8,
  elevation: 500,
  hourly: { time: HOURS, temperature_2m_best_match: HOURS.map(() => lat), cloud_cover_best_match: HOURS.map(() => 10), wind_gusts_10m_best_match: HOURS.map(() => 5) },
});
const lats = (url: string) => (new URL(url).searchParams.get('latitude') as string).split(',').map(Number);
const answer = (url: string) => {
  const l = lats(url).map(place);
  return { ok: true, status: 200, json: async () => (l.length === 1 ? l[0] : l) };
};
const cutOff = { ok: true, status: 200, json: () => Promise.reject(new SyntaxError('Unexpected end of JSON input')) };
const temp = (d: Awaited<ReturnType<typeof fetchForecast>>['days'][number]) => d?.['2026-12-26']?.hours[0]?.temperature;

describe('loading the weather', () => {
  it('small parts, results in the order of the points', async () => {
    const urls: string[] = [];
    const r = await fetchForecast(points(60), async (u) => (urls.push(u), answer(u)), NO_WAIT);
    expect(urls.length).toBe(Math.ceil(60 / MAX_LOCATIONS_PER_REQUEST));
    expect(r.error).toBeUndefined();
    expect(r.days.map(temp)).toEqual(points(60).map((p) => Number(p.lat.toFixed(4))));
  });

  it('an answer cut off on the way is simply asked for again (used to end in «unexpected response»)', async () => {
    let n = 0;
    const r = await fetchForecast(points(30), async (u) => (++n === 1 ? cutOff : answer(u)), NO_WAIT);
    expect(r.error).toBeUndefined();
    expect(r.days.every(Boolean)).toBe(true);
    expect(n).toBe(3);
  });

  it('keeps what arrived when one part fails for good, and says why', async () => {
    const bad = points(60)[30]!.lat.toFixed(4);
    const r = await fetchForecast(points(60), async (u) => (u.includes(bad) ? cutOff : answer(u)), NO_WAIT);
    expect(r.error?.message).toBe('@weather.interrupted');
    expect(r.days.filter(Boolean)).toHaveLength(35);
    expect(r.days[30]).toBeUndefined();
    expect(r.days[59]).toBeDefined();
  });

  it('asks again when the service is busy, but not when the question is wrong', async () => {
    let n = 0;
    const status = (s: number): FetchFn => async () => (n++, { ok: false, status: s, json: async () => ({ reason: 'because' }) });
    expect((await fetchForecast(points(1), status(503), NO_WAIT)).error?.message).toBe('Open-Meteo: because');
    expect(n).toBe(3);
    n = 0;
    await fetchForecast(points(1), status(400), NO_WAIT);
    expect(n).toBe(1);
    // The limit per minute is used up: more questions would only make it worse.
    n = 0;
    expect((await fetchForecast(points(1), status(429), NO_WAIT)).error?.message).toBe('@weather.busy');
    expect(n).toBe(1);
  });

  it('stores the parts that arrived and uses older data only for the gaps', async () => {
    const db = new PhotoDB('weather-1');
    const spots = SEED_SPOTS.filter((s) => !s.valley).slice(0, 40);
    const t0 = new Date('2026-12-21T10:00:00Z');
    expect((await loadWeather(db, spots, { now: t0, fetchFn: async (u) => answer(u) })).error).toBeUndefined();
    const t1 = new Date('2026-12-21T14:00:00Z');
    const bad = spots[0]!.point.lat.toFixed(4);
    // Without waiting between attempts the test stays quick: 400 is final.
    const r = await loadWeather(db, spots, { now: t1, fetchFn: async (u) => (lats(u).includes(Number(bad)) ? { ok: false, status: 400, json: async () => ({}) } : answer(u)) });
    expect(r.error).toBeDefined();
    expect(r.fromStaleCache).toBe(true);
    const at = (await db.weatherCache.toArray()).map((x) => x.fetchedAt);
    expect(at.filter((x) => x === t1.toISOString())).toHaveLength(15);
    expect(at.filter((x) => x === t0.toISOString())).toHaveLength(25);
  });

  it('a plan made without new weather is not «fresh» for hours', () => {
    const now = new Date('2026-12-21T22:36:00Z');
    const plan = { createdAt: now.toISOString(), computedOn: '2026-12-21', input: {}, weather: { fromStaleCache: true } } as unknown as Parameters<typeof planIsStale>[0] & object;
    const input = plan.input;
    expect(planIsStale(plan, input, now)).toBe(false);
    expect(planIsStale({ ...plan, weather: { fromStaleCache: true, error: 'x' } }, input, now)).toBe(true);
  });
});
