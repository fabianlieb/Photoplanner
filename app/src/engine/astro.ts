// Sun and moon for a Zurich calendar date at a point (suncalc, computed on the device).
// Based on the Weekendplanner's astro.ts; adds astronomical darkness, sun azimuth and moon altitude.

import { addTime, getMoonIllumination, getMoonPosition, getMoonTimes, getPosition, getTimes, type SunTimes } from 'suncalc';
import { THRESHOLDS } from './thresholds';
import type { AstroDay, GeoPoint, IsoDate, LatLon, Minutes } from './types';
import { addDays, zurichMinutes, zurichNoon, zurichOffsetMinutes } from './util';

const { blueHourLower, blueHourUpper, goldenHourUpper, darkSky } = THRESHOLDS.sun;

// suncalc keeps custom times in a global list; register them once.
let registered = false;
function registerTimes(): void {
  if (registered) return;
  addTime(blueHourLower, 'ppBlueMorningStart', 'ppBlueEveningEnd');
  addTime(blueHourUpper, 'ppBlueMorningEnd', 'ppBlueEveningStart');
  addTime(goldenHourUpper, 'ppGoldenMorningEnd', 'ppGoldenEveningStart');
  addTime(darkSky, 'ppDarkEnd', 'ppDarkStart');
  registered = true;
}

function at(times: SunTimes, name: string, date: IsoDate): Minutes | undefined {
  const v = times[name];
  return v instanceof Date && !Number.isNaN(v.getTime()) ? zurichMinutes(v, date) : undefined;
}

/** suncalc v2 gives azimuths in degrees clockwise from north; normalise to 0–360. */
export function toBearing(azimuthDeg: number): number {
  return ((azimuthDeg % 360) + 360) % 360;
}

/** Instant of `minutes` after Zurich midnight of `date`. */
export function instantAt(date: IsoDate, minutes: Minutes): Date {
  const noon = zurichNoon(date);
  return new Date(noon.getTime() + (minutes - 720) * 60000);
}

const cache = new Map<string, AstroDay>();

export function computeAstroDay(date: IsoDate, point: GeoPoint): AstroDay {
  const key = `${date}|${point.lat.toFixed(3)}|${point.lon.toFixed(3)}|${Math.round(point.elevation / 50)}`;
  const hit = cache.get(key);
  if (hit) return hit;
  if (cache.size > 5000) cache.clear();
  const result = computeUncached(date, point);
  cache.set(key, result);
  return result;
}

/**
 * Height above the horizon for the dip correction: the height above the Swiss plateau (~500 m), not above
 * sea level. In a city or valley the horizon is at about the same height (published times); on a summit
 * the sun rises a few minutes earlier.
 */
export const horizonHeight = (elevation: number) => Math.max(0, elevation - 500);

function computeUncached(date: IsoDate, point: GeoPoint): AstroDay {
  registerTimes();
  const noon = zurichNoon(date);
  const offset = zurichOffsetMinutes(noon);
  const height = horizonHeight(point.elevation);
  const t = getTimes(noon, point.lat, point.lon, height, offset);

  const sunrise = at(t, 'sunrise', date) ?? 8 * 60;
  const sunset = at(t, 'sunset', date) ?? 17 * 60;
  const blueMorningStart = at(t, 'ppBlueMorningStart', date) ?? sunrise - 40;
  const blueMorningEnd = at(t, 'ppBlueMorningEnd', date) ?? sunrise - 20;
  const goldenMorningEnd = at(t, 'ppGoldenMorningEnd', date) ?? sunrise + 50;
  const goldenEveningStart = at(t, 'ppGoldenEveningStart', date) ?? sunset - 50;
  const blueEveningStart = at(t, 'ppBlueEveningStart', date) ?? sunset + 20;
  const blueEveningEnd = at(t, 'ppBlueEveningEnd', date) ?? sunset + 40;
  const darkStart = at(t, 'ppDarkStart', date);

  // Dawn of the next morning, counted from this date's midnight.
  const next = addDays(date, 1);
  const nextNoon = zurichNoon(next);
  const tNext = getTimes(nextNoon, point.lat, point.lon, height, zurichOffsetMinutes(nextNoon));
  const dawn = at(tNext, 'ppDarkEnd', next);
  const darkEnd = darkStart !== undefined && dawn !== undefined ? dawn + 1440 : undefined;

  const sunriseAzimuth = toBearing(getPosition(instantAt(date, sunrise), point.lat, point.lon).azimuth);
  const sunsetAzimuth = toBearing(getPosition(instantAt(date, sunset), point.lat, point.lon).azimuth);

  const moonTimes = getMoonTimes(noon, point.lat, point.lon, offset);
  const illumination = getMoonIllumination(instantAt(date, sunset + 60));

  return {
    sunrise,
    sunset,
    blueMorning: { start: blueMorningStart, end: blueMorningEnd },
    goldenMorning: { start: blueMorningEnd, end: goldenMorningEnd },
    goldenEvening: { start: goldenEveningStart, end: blueEveningStart },
    blueEvening: { start: blueEveningStart, end: blueEveningEnd },
    ...(darkStart !== undefined ? { darkStart } : {}),
    ...(darkEnd !== undefined ? { darkEnd } : {}),
    sunriseAzimuth,
    sunsetAzimuth,
    moonIllumination: illumination.fraction,
    ...(moonTimes.rise ? { moonrise: zurichMinutes(moonTimes.rise, date) } : {}),
    ...(moonTimes.set ? { moonset: zurichMinutes(moonTimes.set, date) } : {}),
  };
}

/** Sun altitude (degrees) and bearing (degrees from north) at `minutes` after midnight of `date`. */
export function sunPosition(date: IsoDate, minutes: Minutes, point: LatLon): { alt: number; az: number } {
  const p = getPosition(instantAt(date, minutes), point.lat, point.lon);
  return { alt: p.altitude, az: toBearing(p.azimuth) };
}

/** Moon altitude in degrees at `minutes` after midnight of `date` (may be > 1440). */
export function moonAltitude(date: IsoDate, minutes: Minutes, point: LatLon): number {
  // suncalc v2: altitude in degrees.
  return getMoonPosition(instantAt(date, minutes), point.lat, point.lon).altitude;
}

/** Moon illumination 0–1 at an instant. */
export function moonFractionAt(date: IsoDate, minutes: Minutes): number {
  return getMoonIllumination(instantAt(date, minutes)).fraction;
}

// ---------------------------------------------------------------------------
// Meteor showers (peak dates, approximate; IMO calendar). Text keys `meteor.<id>`.

export const METEOR_SHOWERS: { id: string; month: number; day: number }[] = [
  { id: 'quadrantids', month: 1, day: 3 },
  { id: 'lyrids', month: 4, day: 22 },
  { id: 'etaAquariids', month: 5, day: 6 },
  { id: 'perseids', month: 8, day: 12 },
  { id: 'orionids', month: 10, day: 21 },
  { id: 'leonids', month: 11, day: 17 },
  { id: 'geminids', month: 12, day: 13 },
];

/** Meteor shower whose peak night is within `days` of the night starting on `date`. */
export function meteorShowerNear(date: IsoDate, days: number = THRESHOLDS.astro.meteorDays): string | undefined {
  const [y, m, d] = date.split('-').map(Number);
  const t = Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1);
  for (const s of METEOR_SHOWERS) {
    for (const year of [(y ?? 1970) - 1, y ?? 1970, (y ?? 1970) + 1]) {
      const peak = Date.UTC(year, s.month - 1, s.day);
      if (Math.abs(t - peak) <= days * 86400000) return s.id;
    }
  }
  return undefined;
}
