// Named viewpoints from OpenStreetMap (© OpenStreetMap contributors, ODbL), built by scripts/build-osm.mjs into
// public/catalog/viewpoints.json. Loaded on demand for «Discover new»; added ones become own spots.

import type { LatLon, Spot } from '../engine/types';
import { haversineKm } from '../engine/util';
import { estimateDarkness } from './darkness';
import { newId } from './repositories';

export interface Viewpoint {
  id: string;
  name: string;
  lat: number;
  lon: number;
  ele: number;
}

export const OSM_ATTRIBUTION = 'Viewpoints: © OpenStreetMap contributors (ODbL)';

let cache: Promise<Viewpoint[]> | undefined;

export function loadViewpoints(): Promise<Viewpoint[]> {
  cache ??= fetch(`${import.meta.env.BASE_URL}catalog/viewpoints.json`)
    .then((r) => (r.ok ? r.json() : { viewpoints: [] }))
    .then((j: { viewpoints?: Viewpoint[] }) => j.viewpoints ?? [])
    .catch(() => {
      cache = undefined;
      return [];
    });
  return cache;
}

/** Viewpoints not yet among the spots (nothing within 300 m), nearest first. */
export function newViewpoints(all: readonly Viewpoint[], spots: readonly Spot[], from: LatLon): (Viewpoint & { km: number })[] {
  return all
    .filter((v) => !spots.some((s) => haversineKm(s.point, v) < 0.3))
    .map((v) => ({ ...v, km: haversineKm(from, v) }))
    .sort((a, b) => a.km - b.km);
}

/** An own spot from a viewpoint: landscape at sunrise and sunset, astro too where the sky is dark. */
export function viewpointToSpot(v: Viewpoint, note: string): Spot {
  const bortle = estimateDarkness(v).bortle;
  return {
    id: newId('own'),
    name: v.name,
    point: { lat: v.lat, lon: v.lon, elevation: v.ele },
    walkMinutes: 10,
    genres: {
      landscape: { windows: ['sunrise', 'sunset'] },
      ...(bortle <= 4 ? { astro: { windows: ['night'] } } : {}),
    },
    own: true,
    favorite: true,
    note,
    link: `https://www.openstreetmap.org/node/${v.id.replace(/^osm-/, '')}`,
  };
}
