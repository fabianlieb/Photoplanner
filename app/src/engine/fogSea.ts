// Fog sea (Nebelmeer) heuristic, version 2 – calibrated on archived forecasts of winter 2025/26 (CALIBRATION.md).
//
// - Fog / stratus in the valley: low cloud at the valley point.
// - Clear above: the models' cloud cover is a column value, so at the summit's grid cell it also contains the
//   stratus *below* the summit (version 1 used it and found far too few fog seas). Clear above is therefore
//   judged from mid and high cloud at the summit.
// - Inversion: summit warmer than the standard lapse rate would give. Only a supporting signal: the weather
//   service downscales temperatures to the requested elevation with a standard lapse rate, which hides part
//   of a real inversion.
// - Fog top (when the pressure-level profile is loaded): a spot inside the layer sees grey, not a sea; this
//   factor overrides the guesswork of the other signals about the height.
// All constants in THRESHOLDS.fogSea and THRESHOLDS.fogTop.

import { aboveFog } from './fogTop';
import { THRESHOLDS } from './thresholds';
import type { GeoPoint, HourWeather, IsoDate, PointDayWeather, Spot, SpotWeather, TimeWindow } from './types';
import { clamp, mean } from './util';

export interface FogSeaResult {
  /** 0–100 */
  likelihood: number;
  likely: boolean;
  valleyLowCloud: number;
  /** Mid/high cloud above the summit, %. */
  aloftCloud: number;
  /** Temperature difference summit − valley beyond the standard lapse rate, °C (> 0: inversion). */
  inversionExcess: number;
  /** Estimated fog top in the window, m a.s.l. (if the profile is known). */
  fogTop?: number;
}

type FogSeaConfig = typeof THRESHOLDS.fogSea;

function inWindow(hours: HourWeather[], w: TimeWindow): HourWeather[] {
  return hours.filter((h) => h.hour * 60 < w.end && h.hour * 60 + 60 > w.start);
}

export function fogSea(
  valley: PointDayWeather,
  summit: PointDayWeather,
  valleyPoint: GeoPoint,
  summitPoint: GeoPoint,
  /** Defaults to the morning window of the config. */
  window?: TimeWindow,
  cfg: FogSeaConfig = THRESHOLDS.fogSea,
): FogSeaResult {
  const w = window ?? cfg.window;
  const v = inWindow(valley.hours, w);
  const s = inWindow(summit.hours, w);
  const none: FogSeaResult = { likelihood: 0, likely: false, valleyLowCloud: 0, aloftCloud: 100, inversionExcess: 0 };
  if (v.length === 0 || s.length === 0) return none;
  const dh = summitPoint.elevation - valleyPoint.elevation;
  if (dh < cfg.minHeightDifference) return none;

  const valleyLowCloud = mean(v.map((h) => h.cloudLow));
  const aloftCloud = mean(s.map((h) => Math.max(h.cloudMid, h.cloudHigh)));
  const expected = -cfg.lapseRatePerMetre * dh;
  const inversionExcess = mean(s.map((h) => h.temperature)) - mean(v.map((h) => h.temperature)) - expected;

  const lowPart = clamp((valleyLowCloud - cfg.valleyLowFrom) / (cfg.valleyLowFull - cfg.valleyLowFrom), 0, 1);
  const clearPart = clamp((cfg.aloftBad - aloftCloud) / (cfg.aloftBad - cfg.aloftGood), 0, 1);
  const inversionPart = clamp(0.5 + inversionExcess / cfg.inversionScale, 0, 1);

  // Fog top: known for most hours of the window → the summit must be above it.
  const tops = v.map((h) => h.fogTop).filter((x): x is number => x !== undefined);
  const fogTop = tops.length * 2 >= v.length ? Math.round(mean(tops) / 50) * 50 : undefined;
  const abovePart = fogTop !== undefined ? aboveFog(summitPoint.elevation, fogTop) : 1;

  // Fog below and clear above are both needed (product); the inversion only strengthens or weakens.
  const likelihood = Math.round(100 * lowPart * clearPart * abovePart * (1 - cfg.inversionWeight + cfg.inversionWeight * inversionPart));
  return { likelihood, likely: likelihood >= cfg.likelyAt, valleyLowCloud, aloftCloud, inversionExcess, ...(fogTop !== undefined ? { fogTop } : {}) };
}

export interface FogOutlook {
  date: IsoDate;
  /** Fog top in the morning, m a.s.l.: lowest and (if clearly different) highest over the valleys. */
  top: number;
  topMax?: number;
  /** Fog-sea spots above and inside the fog (lowest first). */
  above: Pick<Spot, 'id' | 'name' | 'nameDe'>[];
  inside: Pick<Spot, 'id' | 'name' | 'nameDe'>[];
}

/** «Fog top ~950 m: Uetliberg inside, Hörnli above» for a morning, over all spots with a valley point. */
export function fogOutlook(spots: readonly Spot[], weather: Record<string, SpotWeather>, date: IsoDate, cfg: FogSeaConfig = THRESHOLDS.fogSea): FogOutlook | undefined {
  const tops: number[] = [];
  const above: Spot[] = [];
  const inside: Spot[] = [];
  for (const s of spots) {
    const day = s.valley ? weather[s.id]?.valley?.[date] : undefined;
    if (!day) continue;
    const v = inWindow(day.hours, cfg.window);
    if (v.length === 0 || mean(v.map((h) => h.cloudLow)) < cfg.valleyLowFrom) continue;
    const t = v.map((h) => h.fogTop).filter((x): x is number => x !== undefined);
    if (t.length * 2 < v.length) continue;
    const top = Math.round(mean(t) / 50) * 50;
    tops.push(top);
    (s.point.elevation >= top ? above : inside).push(s);
  }
  if (tops.length === 0) return undefined;
  const low = Math.min(...tops);
  const high = Math.max(...tops);
  const pick = (list: Spot[]) => list.sort((a, b) => a.point.elevation - b.point.elevation).map((s) => ({ id: s.id, name: s.name, ...(s.nameDe ? { nameDe: s.nameDe } : {}) }));
  // One number would contradict the lists when the valleys differ («~1200 m, above: Uetliberg»).
  return { date, top: low, ...(high - low >= 100 ? { topMax: high } : {}), above: pick(above), inside: pick(inside) };
}
