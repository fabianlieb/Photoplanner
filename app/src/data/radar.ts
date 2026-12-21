// Spot radar data: weather for the watchlist spots (cached with the plan's) and the next days.

import { spotRadar, type RadarHit } from '../engine/radar';
import { THRESHOLDS } from '../engine/thresholds';
import { addDays, zurichMinutes, zurichToday } from '../engine/util';
import { loadKp } from './aurora';
import type { PhotoDB } from './db';
import { attachLiftTimes } from './lifts';
import { getProfile, listSpots } from './repositories';
import { loadWeather } from './weatherService';

export interface RadarResult {
  hits: RadarHit[];
  /** Spots on the watchlist. */
  watched: number;
}

export async function runRadar(db: PhotoDB, now: Date = new Date()): Promise<RadarResult> {
  const [profile, all] = await Promise.all([getProfile(db), listSpots(db)]);
  const watched = all.filter((s) => s.favorite && !s.hidden);
  if (watched.length === 0) return { hits: [], watched: 0 };
  const [{ weather }, kp] = await Promise.all([loadWeather(db, watched, { now }), loadKp(db, now)]);
  const today = zurichToday(now);
  const dates = Array.from({ length: THRESHOLDS.radar.days }, (_, i) => addDays(today, i));
  const base = { weather, profile, kp, now: { date: today, minutes: zurichMinutes(now, today) } };
  // Cable-car times only for the days when something is on, not for the whole week.
  const spots = await Promise.all(
    watched.map(async (s) => {
      if (!s.lift?.stations) return s;
      const { lift, ...noLift } = s;
      const on = dates.filter((d) => spotRadar({ ...base, spots: [noLift], dates: [d] }).length > 0);
      return on.length ? ((await attachLiftTimes(db, [{ ...noLift, lift }], on, { now }))[0] ?? s) : s;
    }),
  );
  return { hits: spotRadar({ ...base, spots, dates }), watched: watched.length };
}
