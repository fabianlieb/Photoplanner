// Spot radar data: weather for the watchlist spots (cached with the plan's) and the next days.

import { spotRadar, type RadarHit } from '../engine/radar';
import { THRESHOLDS } from '../engine/thresholds';
import { addDays, zurichMinutes, zurichToday } from '../engine/util';
import { loadKp } from './aurora';
import type { PhotoDB } from './db';
import { getProfile, listSpots } from './repositories';
import { loadWeather } from './weatherService';

export interface RadarResult {
  hits: RadarHit[];
  /** Spots on the watchlist. */
  watched: number;
}

export async function runRadar(db: PhotoDB, now: Date = new Date()): Promise<RadarResult> {
  const [profile, all] = await Promise.all([getProfile(db), listSpots(db)]);
  const spots = all.filter((s) => s.favorite && !s.hidden);
  if (spots.length === 0) return { hits: [], watched: 0 };
  const [{ weather }, kp] = await Promise.all([loadWeather(db, spots, { now }), loadKp(db, now)]);
  const today = zurichToday(now);
  const dates = Array.from({ length: THRESHOLDS.radar.days }, (_, i) => addDays(today, i));
  return { hits: spotRadar({ spots, weather, dates, profile, kp, now: { date: today, minutes: zurichMinutes(now, today) } }), watched: spots.length };
}
