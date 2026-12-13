// Sun and moon behind a landmark: dates when the sun or moon rises or sets exactly on a peak (or tower) seen
// from a spot. The landmark's elevation angle takes the earth's curvature and terrestrial refraction into
// account; suncalc's altitudes are apparent (refraction-corrected) too, so both compare directly.

import { getMoonIllumination, getMoonPosition, getPosition } from 'suncalc';
import { instantAt, toBearing } from './astro';
import { THRESHOLDS } from './thresholds';
import type { GeoPoint, IsoDate, Landmark, LatLon, Minutes } from './types';
import { addDays } from './util';

const R = 6_371_000;
const rad = Math.PI / 180;

export interface LineOfSight {
  /** Degrees from north, clockwise. */
  bearing: number;
  distanceKm: number;
  /** Apparent elevation angle of the landmark's top, degrees. */
  elevation: number;
}

export function lineOfSight(from: GeoPoint, to: Landmark, eyeHeight = 1.6, k = THRESHOLDS.alignment.refractionK): LineOfSight {
  const f1 = from.lat * rad;
  const f2 = to.lat * rad;
  const dl = (to.lon - from.lon) * rad;
  const bearing = toBearing(Math.atan2(Math.sin(dl) * Math.cos(f2), Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl)) / rad);
  const a = Math.sin((f2 - f1) / 2) ** 2 + Math.cos(f1) * Math.cos(f2) * Math.sin(dl / 2) ** 2;
  const d = 2 * R * Math.asin(Math.sqrt(a));
  const drop = (d * d * (1 - k)) / (2 * R);
  const elevation = Math.atan2(to.elevation - (from.elevation + eyeHeight) - drop, d) / rad;
  return { bearing, distanceKm: d / 1000, elevation };
}

export type Body = 'sun' | 'moon';

export interface Alignment {
  date: IsoDate;
  minutes: Minutes;
  body: Body;
  event: 'rise' | 'set';
  azimuth: number;
  /** Azimuth − landmark bearing, degrees (> 0: right of the top). */
  offset: number;
  /** Moon: illuminated fraction 0–1. */
  fraction?: number;
}

function position(body: Body, date: IsoDate, m: Minutes, p: LatLon): { alt: number; az: number } {
  const t = instantAt(date, m);
  const pos = body === 'sun' ? getPosition(t, p.lat, p.lon) : getMoonPosition(t, p.lat, p.lon);
  return { alt: pos.altitude, az: toBearing(pos.azimuth) };
}

const wrap = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;

/** Moments on `date` when the sun / moon crosses the landmark's elevation angle within the tolerance of its bearing. */
export function alignmentsOn(date: IsoDate, from: GeoPoint, los: LineOfSight, bodies: readonly Body[] = ['sun', 'moon'], cfg = THRESHOLDS.alignment): Alignment[] {
  const out: Alignment[] = [];
  for (const body of bodies) {
    const f = (m: Minutes) => position(body, date, m, from).alt - los.elevation;
    let m0: Minutes = 0;
    let v0 = f(m0);
    for (let m1: Minutes = cfg.stepMinutes; m1 <= 1440; m1 += cfg.stepMinutes) {
      const v1 = f(m1);
      if (v0 === 0 || Math.sign(v0) !== Math.sign(v1)) {
        // Bisection to ~10 s.
        let lo = m0;
        let hi = m1;
        let vlo = v0;
        for (let i = 0; i < 7; i++) {
          const mid = (lo + hi) / 2;
          const vm = f(mid);
          if (Math.sign(vm) === Math.sign(vlo)) {
            lo = mid;
            vlo = vm;
          } else hi = mid;
        }
        const at = (lo + hi) / 2;
        const { az } = position(body, date, at, from);
        const offset = wrap(az - los.bearing);
        if (Math.abs(offset) <= cfg.toleranceDeg) {
          out.push({
            date,
            minutes: Math.round(at),
            body,
            event: v1 > v0 ? 'rise' : 'set',
            azimuth: Math.round(az * 10) / 10,
            offset: Math.round(offset * 100) / 100,
            ...(body === 'moon' ? { fraction: Math.round(getMoonIllumination(instantAt(date, at)).fraction * 100) / 100 } : {}),
          });
        }
      }
      m0 = m1;
      v0 = v1;
    }
  }
  return out.sort((a, b) => a.minutes - b.minutes);
}

/** All alignments over `days` days from `start` (sun every time; moon only when at least `minMoonFraction` lit). */
export function findAlignments(from: GeoPoint, landmark: Landmark, start: IsoDate, days = 365, cfg = THRESHOLDS.alignment): Alignment[] {
  const los = lineOfSight(from, landmark);
  const out: Alignment[] = [];
  for (let i = 0; i < days; i++) {
    for (const a of alignmentsOn(addDays(start, i), from, los)) if (a.body === 'sun' || (a.fraction ?? 0) >= cfg.minMoonFraction) out.push(a);
  }
  return out;
}
