// Fog sea (Nebelmeer) heuristic, version 2 – calibrated on archived forecasts of winter 2025/26 (CALIBRATION.md).
//
// - Fog / stratus in the valley: low cloud at the valley point.
// - Clear above: the models' cloud cover is a column value, so at the summit's grid cell it also contains the
//   stratus *below* the summit (version 1 used it and found far too few fog seas). Clear above is therefore
//   judged from mid and high cloud at the summit.
// - Inversion: summit warmer than the standard lapse rate would give. Only a supporting signal: the weather
//   service downscales temperatures to the requested elevation with a standard lapse rate, which hides part
//   of a real inversion.
// All constants in THRESHOLDS.fogSea.

import { THRESHOLDS } from './thresholds';
import type { GeoPoint, HourWeather, PointDayWeather, TimeWindow } from './types';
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

  // Fog below and clear above are both needed (product); the inversion only strengthens or weakens.
  const likelihood = Math.round(100 * lowPart * clearPart * (1 - cfg.inversionWeight + cfg.inversionWeight * inversionPart));
  return { likelihood, likely: likelihood >= cfg.likelyAt, valleyLowCloud, aloftCloud, inversionExcess };
}
