// Milky Way planner: where the galactic core is during the dark hours at a spot. From Switzerland the core
// culminates only ~14° above the southern horizon, so «visible» means at least THRESHOLDS.milkyWay.minAltitude.

import { instantAt } from './astro';
import { THRESHOLDS } from './thresholds';
import type { IsoDate, LatLon, Minutes, TimeWindow } from './types';

/** Galactic centre (Sgr A*), J2000, degrees. Precession since 2000 (~0.3°) is negligible here. */
const CORE = { ra: 266.405, dec: -28.936 };
const rad = Math.PI / 180;

/** Altitude and azimuth (degrees from north, clockwise) of a fixed sky position at an instant. */
export function altAz(instant: Date, p: LatLon, ra = CORE.ra, dec = CORE.dec): { alt: number; az: number } {
  const d = instant.getTime() / 86_400_000 + 2440587.5 - 2451545.0;
  const gmst = 280.46061837 + 360.98564736629 * d;
  const ha = (((gmst + p.lon - ra) % 360) + 360) % 360;
  const phi = p.lat * rad;
  const delta = dec * rad;
  const h = ha * rad;
  const alt = Math.asin(Math.sin(phi) * Math.sin(delta) + Math.cos(phi) * Math.cos(delta) * Math.cos(h));
  const az = Math.atan2(-Math.sin(h), Math.tan(delta) * Math.cos(phi) - Math.sin(phi) * Math.cos(h));
  return { alt: alt / rad, az: (((az / rad) % 360) + 360) % 360 };
}

export interface CoreWindow {
  /** Minutes since midnight of the date (may be > 1440). */
  start: Minutes;
  end: Minutes;
  /** Highest altitude in the window and when / where. */
  maxAlt: number;
  maxAt: Minutes;
  maxAz: number;
  /** Direction at start and end. */
  azStart: number;
  azEnd: number;
}

/** When the galactic core is above the minimum altitude within the dark span; undefined if not long enough. */
export function coreWindow(date: IsoDate, p: LatLon, dark: TimeWindow, cfg = THRESHOLDS.milkyWay): CoreWindow | undefined {
  let start: Minutes | undefined;
  let end: Minutes | undefined;
  let best = { alt: -90, at: 0, az: 0 };
  let azStart = 0;
  let azEnd = 0;
  for (let m = dark.start; m <= dark.end; m += cfg.stepMinutes) {
    const { alt, az } = altAz(instantAt(date, m), p);
    if (alt >= cfg.minAltitude) {
      if (start === undefined) {
        start = m;
        azStart = az;
      }
      end = m;
      azEnd = az;
      if (alt > best.alt) best = { alt, at: m, az };
    }
  }
  if (start === undefined || end === undefined || end - start < cfg.minMinutes) return undefined;
  return { start, end, maxAlt: Math.round(best.alt), maxAt: best.at, maxAz: Math.round(best.az), azStart: Math.round(azStart), azEnd: Math.round(azEnd) };
}
