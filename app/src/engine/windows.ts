// Light windows: the four parts of a day a photographer cares about. Their times follow the date
// and the place, so in December the sunrise window is around 07:20–09:00 and in June 04:35–06:20.

import { computeAstroDay } from './astro';
import { THRESHOLDS } from './thresholds';
import type { DayWindows, GeoPoint, IsoDate, LightWindow, Minutes, TimeWindow } from './types';

/**
 * Sunrise: blue hour starts → golden hour ends.
 * Day: golden hour ends → evening golden hour starts.
 * Sunset: evening golden hour starts → blue hour ends.
 * Night: blue hour ends → «night shoots until» (at least an hour).
 */
export function computeDayWindows(date: IsoDate, point: GeoPoint, nightUntil: Minutes): DayWindows {
  const astro = computeAstroDay(date, point);
  const nightStart = astro.blueEvening.end;
  const windows: Record<LightWindow, TimeWindow> = {
    sunrise: { start: astro.blueMorning.start, end: astro.goldenMorning.end },
    day: { start: astro.goldenMorning.end, end: astro.goldenEvening.start },
    sunset: { start: astro.goldenEvening.start, end: astro.blueEvening.end },
    night: { start: nightStart, end: Math.max(nightUntil, nightStart + THRESHOLDS.time.minNightMinutes) },
  };
  return { date, astro, windows };
}

/** The light event of a window, for display and planning (sunrise, sunset, start of darkness). */
export function keyEvent(dw: DayWindows, window: LightWindow): { kind: 'sunrise' | 'sunset' | 'dark' | 'blue'; time: Minutes } | undefined {
  switch (window) {
    case 'sunrise':
      return { kind: 'sunrise', time: dw.astro.sunrise };
    case 'sunset':
      return { kind: 'sunset', time: dw.astro.sunset };
    case 'night':
      return dw.astro.darkStart !== undefined ? { kind: 'dark', time: dw.astro.darkStart } : { kind: 'blue', time: dw.astro.blueEvening.end };
    default:
      return undefined;
  }
}
