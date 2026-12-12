// Timing of a shoot: when to be at the spot, when to leave, when back home.

import { THRESHOLDS } from './thresholds';
import { keyEvent } from './windows';
import type { DayKey, DayWindows, Genre, LightWindow, Minutes, Profile, ScheduleItem, Spot, TimeWindow } from './types';
import { formatTime } from './util';

export interface ShootTiming {
  onSpot: TimeWindow;
  /** Leave the start point (or the overnight place). */
  departure: Minutes;
  /** Arrive at the parking / valley station. */
  parkingArrive: Minutes;
  /** Back at the parking after the shoot. */
  parkingBack: Minutes;
  /** Back at the start point. */
  returnHome: Minutes;
}

export type TimingExclusion = 'tooEarly' | 'liftClosed';

/** Time at the spot for a window. */
export function onSpotWindow(dw: DayWindows, window: LightWindow, genre: Genre): TimeWindow {
  const w = dw.windows[window];
  const t = THRESHOLDS.time;
  switch (window) {
    case 'day': {
      const start = Math.max(w.start, Math.min(9 * 60, w.end - t.dayShootMinutes));
      return { start, end: Math.min(w.end, start + t.dayShootMinutes) };
    }
    case 'night': {
      const dark = dw.astro.darkStart;
      const start = genre === 'astro' && dark !== undefined && dark >= w.start && dark < w.end - 30 ? dark : w.start;
      return { start, end: Math.min(w.end, start + t.nightShootMinutes) };
    }
    default:
      return { ...w };
  }
}

/** Minutes from the parking to the spot (walk + lift ride). */
export function approachMinutes(spot: Spot): number {
  return spot.walkMinutes + (spot.lift?.rideMinutes ?? 0);
}

export function planTiming(
  spot: Spot,
  dw: DayWindows,
  window: LightWindow,
  genre: Genre,
  travelMinutes: number,
  profile: Pick<Profile, 'earliestStart'>,
  returnTravelMinutes: number = travelMinutes,
): ShootTiming | TimingExclusion {
  const t = THRESHOLDS.time;
  let onSpot = onSpotWindow(dw, window, genre);
  const setup = window === 'day' ? 0 : t.setupMinutes;
  // Day window: flexible – start once the first cable car is up instead of dropping the spot.
  if (window === 'day' && spot.lift && onSpot.start - approachMinutes(spot) < spot.lift.first) {
    const start = spot.lift.first + approachMinutes(spot);
    const end = Math.min(dw.windows.day.end, start + t.dayShootMinutes);
    if (end - start >= 60) onSpot = { start, end };
  }
  const parkingArrive = onSpot.start - setup - approachMinutes(spot);
  const departure = parkingArrive - travelMinutes - t.bufferMinutes;
  const parkingBack = onSpot.end + approachMinutes(spot);
  if (spot.lift) {
    const date = dw.date;
    if (spot.lift.knownUntil && date > spot.lift.knownUntil) return 'liftClosed';
    if (spot.lift.closed?.some((c) => date >= c.from && date <= c.to)) return 'liftClosed';
    if (parkingArrive < spot.lift.first) return 'liftClosed';
    if (onSpot.end + spot.walkMinutes > spot.lift.last) return 'liftClosed';
  }
  if (departure < profile.earliestStart) return 'tooEarly';
  return { onSpot, departure, parkingArrive, parkingBack, returnHome: parkingBack + returnTravelMinutes };
}

/** Schedule items of one shoot. `from`: «leave» from home or from the overnight place. */
export function scheduleItems(
  spot: Spot,
  dw: DayWindows,
  window: LightWindow,
  timing: ShootTiming,
  opts: { day?: DayKey; from: 'home' | 'overnight'; to: 'home' | 'overnight' },
): ScheduleItem[] {
  const d = opts.day ? { day: opts.day } : {};
  const items: ScheduleItem[] = [
    { time: timing.departure, kind: 'leave', text: { key: opts.from === 'home' ? 's.leaveHome' : 's.leaveOvernight' }, ...d },
  ];
  if (spot.lift) {
    items.push({ time: timing.parkingArrive, kind: 'lift', text: { key: 's.lift', params: { ride: spot.lift.rideMinutes, walk: spot.walkMinutes } }, ...d });
  } else if (spot.walkMinutes > 0) {
    items.push({ time: timing.parkingArrive, kind: 'parking', text: { key: 's.parkingWalk', params: { walk: spot.walkMinutes } }, ...d });
  }
  items.push({ time: timing.onSpot.start - (window === 'day' ? 0 : THRESHOLDS.time.setupMinutes), kind: 'spot', text: { key: 's.atSpot' }, ...d });
  const ev = keyEvent(dw, window);
  if (ev && ev.time >= timing.onSpot.start - 30 && ev.time <= timing.onSpot.end) {
    items.push({ time: ev.time, kind: 'event', text: { key: `s.event.${ev.kind}` }, ...d });
  }
  items.push({ time: timing.onSpot.end, kind: 'end', text: { key: 's.done' }, ...d });
  if (opts.to === 'home') items.push({ time: timing.returnHome, kind: 'home', text: { key: 's.home' }, ...d });
  else items.push({ time: timing.parkingBack, kind: 'overnight', text: { key: 's.overnight' }, ...d });
  return items.sort((a, b) => a.time - b.time);
}

/** «06:50» for display, also past midnight. */
export const timeLabel = (m: Minutes) => formatTime(m);
