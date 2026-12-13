// Fog top: how high the fog / stratus layer reaches, from the weather model's humidity and cloud cover on
// pressure levels (1000–800 hPa, ~100–2000 m). The levels are 200–500 m apart; the top is interpolated where the
// humidity drops below 90 %, so expect ±100 m.

import { THRESHOLDS } from './thresholds';

export interface Level {
  /** Geopotential height, m a.s.l. */
  height: number;
  /** Relative humidity, %. */
  rh: number;
  /** Cloud cover at this level, %. */
  cloud: number;
}

type Cfg = typeof THRESHOLDS.fogTop;

/** Top of the lowest cloud layer above the valley floor that has clearer air above it; undefined if none. */
export function fogTopFromProfile(levels: readonly Level[], ground: number, cfg: Cfg = THRESHOLDS.fogTop): number | undefined {
  const ls = [...levels].filter((l) => l.height >= ground - 100).sort((a, b) => a.height - b.height);
  const cloudy = (l: Level) => l.cloud >= cfg.cloudyCloud || l.rh >= cfg.cloudyRh;
  let k = ls.findIndex((l) => cloudy(l) && l.height <= ground + cfg.maxBaseAboveGround);
  if (k < 0) return undefined;
  while (k + 1 < ls.length && cloudy(ls[k + 1]!)) k++;
  const top = ls[k]!;
  const above = ls[k + 1];
  if (!above) return undefined; // cloud up to the top of the profile: no fog sea
  const frac = top.rh > above.rh ? Math.min(1, Math.max(0, (top.rh - cfg.topRh) / (top.rh - above.rh))) : 0.5;
  const h = top.height + frac * (above.height - top.height);
  return Math.round(h / cfg.roundTo) * cfg.roundTo;
}

/** 0 (inside the fog) … 1 (well above it) for a spot elevation and a fog top. */
export function aboveFog(elevation: number, top: number, cfg: Cfg = THRESHOLDS.fogTop): number {
  return Math.min(1, Math.max(0, (elevation - top + cfg.margin) / (2 * cfg.margin)));
}
