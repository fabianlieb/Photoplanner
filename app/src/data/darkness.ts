// Night-sky darkness for spots: estimated from OpenStreetMap towns (src/data/towns.json, built by
// scripts/build-osm.mjs) with Walker's law (src/engine/skyGlow.ts). Spots with an own `bortle` keep it.

import { skyDarkness, type SkyDarkness, type Town } from '../engine/skyGlow';
import type { LatLon, Spot } from '../engine/types';
import data from './towns.json';

const TOWNS = (data as unknown as { towns: Town[] }).towns;

export const TOWNS_SOURCE = 'Towns: © OpenStreetMap contributors (ODbL)';

export function estimateDarkness(p: LatLon): SkyDarkness {
  return skyDarkness(p, TOWNS);
}

/** The spot with a Bortle class: its own, else the estimate. */
export function withDarkness(spot: Spot): Spot {
  return spot.bortle !== undefined ? spot : { ...spot, bortle: estimateDarkness(spot.point).bortle };
}
