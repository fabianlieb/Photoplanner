// Rainbow and rain-stop moments from the forecast (hourly for planning, 15-minute for the shoot plan).
// A rainbow needs rain and sun at the same time with the sun below 42°; it stands opposite the sun.

import { sunPosition } from './astro';
import { THRESHOLDS } from './thresholds';
import type { IsoDate, LatLon, Minutes, TimeWindow } from './types';

export interface WeatherStep {
  /** Minutes since midnight of the date. */
  start: Minutes;
  length: Minutes;
  /** mm in this step. */
  precipitation: number;
  /** Share of the step with sunshine 0–1; undefined if unknown. */
  sunshine?: number;
  cloudCover?: number;
}

export interface RainbowChance {
  start: Minutes;
  end: Minutes;
  /** Sun altitude at the start, degrees. */
  sunAlt: number;
  /** Where to look (anti-solar bearing), degrees from north. */
  direction: number;
}

export interface RainStop {
  at: Minutes;
  /** Sun out after the rain. */
  sunAfter: boolean;
}

type Cfg = typeof THRESHOLDS.rainbow;

const perHour = (s: WeatherStep) => (s.precipitation * 60) / s.length;
const wet = (s: WeatherStep, c: Cfg) => perHour(s) >= c.wetPerHour;
const dry = (s: WeatherStep, c: Cfg) => perHour(s) < c.dryPerHour;
export const sunOut = (s: WeatherStep, c: Cfg = THRESHOLDS.rainbow) =>
  s.sunshine !== undefined ? s.sunshine >= c.sunShare : s.cloudCover !== undefined && s.cloudCover < c.sunCloudMax;

/** Steps in which rain (now or in the step before) meets sunshine at a low sun, merged into spans. */
export function rainbowChances(steps: readonly WeatherStep[], date: IsoDate, p: LatLon, w: TimeWindow, c: Cfg = THRESHOLDS.rainbow): RainbowChance[] {
  const out: RainbowChance[] = [];
  steps.forEach((s, i) => {
    if (s.start + s.length <= w.start || s.start >= w.end) return;
    const prev = steps[i - 1];
    const rainy = wet(s, c) || (prev !== undefined && prev.start + prev.length === s.start && wet(prev, c));
    if (!rainy || !sunOut(s, c)) return;
    const sun = sunPosition(date, s.start + s.length / 2, p);
    if (sun.alt < c.sunMin || sun.alt > c.sunMax) return;
    const last = out[out.length - 1];
    if (last && last.end === s.start) last.end = s.start + s.length;
    else out.push({ start: s.start, end: s.start + s.length, sunAlt: Math.round(sun.alt), direction: Math.round((sun.az + 180) % 360) });
  });
  return out;
}

/** First moment in the window (or shortly before it) where rain stops and it stays dry for a while. */
export function rainStop(steps: readonly WeatherStep[], w: TimeWindow, c: Cfg = THRESHOLDS.rainbow): RainStop | undefined {
  for (let i = 1; i < steps.length; i++) {
    const s = steps[i]!;
    if (s.start < w.start - c.lookBackMinutes || s.start >= w.end) continue;
    if (!wet(steps[i - 1]!, c) || !dry(s, c)) continue;
    let dryUntil = s.start;
    let j = i;
    while (j < steps.length && dry(steps[j]!, c) && steps[j]!.start === dryUntil) dryUntil += steps[j++]!.length;
    if (dryUntil - s.start < Math.min(c.dryForMinutes, w.end - s.start)) continue;
    return { at: s.start, sunAfter: steps.slice(i, j).some((x) => sunOut(x, c)) };
  }
  return undefined;
}
