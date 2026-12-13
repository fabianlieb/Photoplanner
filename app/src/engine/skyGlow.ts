// Night-sky darkness estimated from towns (Walker's law): each town adds artificial sky glow in proportion to its
// population and falling with distance^-2.5 (softened close to the town). The sum, relative to the natural sky,
// gives a sky brightness (SQM, mag/arcsec²) and from that a Bortle class. A planning estimate, not a measurement:
// it ignores terrain shielding, street lighting styles and the altitude of the site. Constants in THRESHOLDS.skyGlow.

import { THRESHOLDS } from './thresholds';
import type { LatLon } from './types';
import { haversineKm } from './util';

/** [lat, lon, population] */
export type Town = readonly [number, number, number];

export interface SkyDarkness {
  /** Sky brightness at the zenith, mag/arcsec² (higher = darker; natural ≈ 22). */
  sqm: number;
  /** Bortle class 1 (darkest) … 9 (inner city). */
  bortle: number;
}

/** Bortle class from a sky brightness (lower SQM bounds per class). */
export function bortleFromSqm(sqm: number): number {
  const bounds: [number, number][] = [
    [21.99, 1],
    [21.89, 2],
    [21.69, 3],
    [20.49, 4],
    [19.5, 5],
    [18.94, 6],
    [18.38, 7],
    [17.8, 8],
  ];
  for (const [min, cls] of bounds) if (sqm >= min) return cls;
  return 9;
}

export function skyDarkness(p: LatLon, towns: readonly Town[], cfg = THRESHOLDS.skyGlow): SkyDarkness {
  let glow = 0;
  for (const [lat, lon, pop] of towns) {
    const d = haversineKm(p, { lat, lon });
    if (d > cfg.maxKm) continue;
    glow += pop * (d * d + cfg.softeningKm * cfg.softeningKm) ** -1.25;
  }
  const ratio = cfg.k * glow;
  const sqm = Math.round((cfg.naturalSqm - 2.5 * Math.log10(1 + ratio)) * 100) / 100;
  return { sqm, bortle: bortleFromSqm(sqm) };
}
