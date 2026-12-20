// Spots to discover: a curated set from open data (built by scripts/build-discover.mjs into
// public/catalog/discover.json): the best OSM viewpoints, the most photographed places (Wikimedia Commons),
// federal bird and game reserves, protected towns (ISOS), bird hides, towers, waterfalls and castles, with
// reported wildlife sightings (GBIF). Loaded on demand; an added one becomes an own spot on the watchlist.

import type { Genre, Highlight, LatLon, Spot } from '../engine/types';
import { haversineKm } from '../engine/util';
import { estimateDarkness } from './darkness';
import { newId } from './repositories';

export type DiscoverKind =
  | 'viewpoint'
  | 'tower'
  | 'waterfall'
  | 'castle'
  | 'bird_hide'
  | 'bird_reserve'
  | 'game_reserve'
  | 'town'
  | 'gorge'
  | 'bridge'
  | 'abbey'
  | 'church'
  | 'cave'
  | 'sight';

export interface Sighting {
  taxon: 'ibex' | 'chamois' | 'red_deer' | 'marmot' | 'birds';
  /** Records within 5 km (mammals) or 3 km (birds). */
  n: number;
  /** Birds: number of species. */
  species?: number;
  /** Months with the most records (reporting effort included). */
  months?: number[];
}

export interface DiscoverItem {
  id: string;
  name: string;
  nameDe?: string;
  lat: number;
  lon: number;
  ele: number;
  genre: Genre;
  kind: DiscoverKind;
  /** Geotagged pictures on Wikimedia Commons within 300 m (500 = 500 or more). */
  photos: number;
  /** Among the 20 most photographed places. */
  popular?: boolean;
  /** Bird reserve: international or national importance. */
  level?: 'international' | 'national';
  /** Reserves: the hide / tower / viewpoint the dot stands on. */
  via?: string;
  ruin?: boolean;
  sightings?: Sighting[];
  link?: string;
}

export interface DiscoverData {
  builtAt?: string;
  items: DiscoverItem[];
  /** Sightings around the start list's wildlife spots, by spot id. */
  spotSightings: Record<string, Sighting[]>;
}

export const DISCOVER_ATTRIBUTION = 'OpenStreetMap contributors (ODbL) · BAFU · BAK ISOS · Wikidata · Wikimedia Commons · GBIF.org';

let cache: Promise<DiscoverData> | undefined;

export function loadDiscover(): Promise<DiscoverData> {
  cache ??= fetch(`${import.meta.env.BASE_URL}catalog/discover.json`)
    .then((r) => (r.ok ? r.json() : {}))
    .then((j: Partial<DiscoverData>) => ({ ...(j.builtAt ? { builtAt: j.builtAt } : {}), items: j.items ?? [], spotSightings: j.spotSightings ?? {} }))
    .catch(() => {
      cache = undefined;
      return { items: [], spotSightings: {} };
    });
  return cache;
}

/** Items that are not spots yet (nothing within 300 m, nothing added from them), nearest first. */
export function newDiscover(all: readonly DiscoverItem[], spots: readonly Spot[], from: LatLon): (DiscoverItem & { km: number })[] {
  const added = new Set(spots.map((s) => s.discoverId).filter(Boolean));
  return all
    .filter((v) => !added.has(v.id) && !spots.some((s) => haversineKm(s.point, v) < 0.3))
    .map((v) => ({ ...v, km: haversineKm(from, v) }))
    .sort((a, b) => a.km - b.km);
}

/** Landscape dots that also work for astro: viewpoints and towers under a dark sky. */
export const darkEnough = (v: DiscoverItem) => (v.kind === 'viewpoint' || v.kind === 'tower') && estimateDarkness(v).bortle <= 4;

/** Does an item show under a genre filter? */
export function matchesGenre(v: DiscoverItem, g: Genre | 'all'): boolean {
  return g === 'all' || v.genre === g || (g === 'astro' && darkEnough(v));
}

const HIGHLIGHTS: Partial<Record<DiscoverKind, Highlight[]>> = {
  viewpoint: ['panorama'],
  tower: ['panorama'],
  waterfall: ['waterfall'],
  bird_hide: ['birds'],
  bird_reserve: ['waterbirds', 'birds'],
  game_reserve: ['ibex', 'chamois'],
  town: ['old_town'],
  bridge: ['bridge'],
  abbey: ['old_town'],
  church: ['old_town'],
};

/** An own spot from an item, with sensible light windows for its kind. `note` is the translated hint. */
export function discoverToSpot(v: DiscoverItem, note: string): Spot {
  const genres: Spot['genres'] = {};
  if (v.genre === 'landscape') {
    genres.landscape = { windows: v.kind === 'waterfall' || v.kind === 'gorge' || v.kind === 'cave' ? ['day'] : ['sunrise', 'day', 'sunset'] };
    if (darkEnough(v)) genres.astro = { windows: ['night'] };
  } else if (v.genre === 'wildlife') {
    genres.wildlife = { windows: ['sunrise', 'day'], minFocalEq: v.kind === 'game_reserve' ? 300 : 400 };
  } else if (v.genre === 'street') {
    genres.street = { windows: ['day', 'sunset', 'night'] };
  } else {
    genres.astro = { windows: ['night'] };
  }
  const highlights = HIGHLIGHTS[v.kind];
  return {
    id: newId('own'),
    name: v.name,
    ...(v.nameDe ? { nameDe: v.nameDe } : {}),
    point: { lat: v.lat, lon: v.lon, elevation: v.ele || 500 },
    walkMinutes: v.kind === 'game_reserve' ? 20 : 10,
    genres,
    ...(highlights ? { highlights } : {}),
    own: true,
    favorite: true,
    discoverId: v.id,
    note,
    ...(v.link ? { link: v.link } : {}),
  };
}

/** Sightings for a spot: from the start list's table, or from the item it was added from. */
export function sightingsFor(spot: Pick<Spot, 'id' | 'discoverId'>, data: DiscoverData): Sighting[] {
  return data.spotSightings[spot.id] ?? data.items.find((i) => i.id === spot.discoverId)?.sightings ?? [];
}
