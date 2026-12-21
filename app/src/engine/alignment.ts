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

/** Every moment on `date` when a body crosses the landmark's elevation angle, wherever on the horizon. */
function crossings(body: Body, date: IsoDate, from: GeoPoint, los: LineOfSight, step: Minutes): Alignment[] {
  const out: Alignment[] = [];
  const f = (m: Minutes) => position(body, date, m, from).alt - los.elevation;
  let m0: Minutes = 0;
  let v0 = f(m0);
  for (let m1: Minutes = step; m1 <= 1440; m1 += step) {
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
      out.push({
        date,
        minutes: Math.round(at),
        body,
        event: v1 > v0 ? 'rise' : 'set',
        azimuth: Math.round(az * 10) / 10,
        offset: Math.round(wrap(az - los.bearing) * 100) / 100,
        ...(body === 'moon' ? { fraction: Math.round(getMoonIllumination(instantAt(date, at)).fraction * 100) / 100 } : {}),
      });
    }
    m0 = m1;
    v0 = v1;
  }
  return out;
}

const near = (a: Alignment, tolerance: number) => Math.abs(a.offset) <= tolerance;

/** Moments on `date` when the sun / moon crosses the landmark's elevation angle within the tolerance of its bearing. */
export function alignmentsOn(date: IsoDate, from: GeoPoint, los: LineOfSight, bodies: readonly Body[] = ['sun', 'moon'], cfg = THRESHOLDS.alignment): Alignment[] {
  return bodies
    .flatMap((b) => crossings(b, date, from, los, cfg.stepMinutes))
    .filter((a) => near(a, cfg.toleranceDeg))
    .sort((a, b) => a.minutes - b.minutes);
}

/**
 * All alignments over `days` days from `start` (sun every time; moon only when at least `minMoonFraction` lit).
 * Days that cannot match are skipped: the place where the sun rises or sets moves by less than
 * `sunDriftDegPerDay`, and away from full moon the moon does not count.
 */
export function findAlignments(from: GeoPoint, landmark: Landmark, start: IsoDate, days = 365, cfg = THRESHOLDS.alignment): Alignment[] {
  const los = lineOfSight(from, landmark);
  const out: Alignment[] = [];
  let sunFrom = 0;
  for (let i = 0; i < days; i++) {
    const date = addDays(start, i);
    const found: Alignment[] = [];
    if (i >= sunFrom) {
      const sun = crossings('sun', date, from, los, cfg.stepMinutes);
      found.push(...sun.filter((a) => near(a, cfg.toleranceDeg)));
      const closest = Math.min(...sun.map((a) => Math.abs(a.offset)));
      if (Number.isFinite(closest)) sunFrom = i + Math.max(1, Math.floor((closest - cfg.toleranceDeg) / cfg.sunDriftDegPerDay));
    }
    const lit = Math.max(...[0, 720, 1440].map((m) => getMoonIllumination(instantAt(date, m)).fraction));
    if (lit >= cfg.minMoonFraction - 0.02) found.push(...crossings('moon', date, from, los, cfg.stepMinutes).filter((a) => near(a, cfg.toleranceDeg) && (a.fraction ?? 0) >= cfg.minMoonFraction));
    out.push(...found.sort((a, b) => a.minutes - b.minutes));
  }
  return out;
}
