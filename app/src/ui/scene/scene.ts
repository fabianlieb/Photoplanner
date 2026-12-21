// What the drawn picture of a shoot shows, derived from the forecast and the spot. Pure, so it can be tested.

import type { ConditionFacts, Genre, Highlight, LightWindow, Text } from '../../engine/types';

export type Motif = 'mountain' | 'fogSea' | 'lake' | 'waterfall' | 'stars' | 'ibex' | 'deer' | 'birds' | 'city' | 'bridge';

export interface Scene {
  window: LightWindow;
  motif: Motif;
  /** 0 clear … 3 overcast. */
  clouds: 0 | 1 | 2 | 3;
  rain: boolean;
  snow: boolean;
  rainbow: boolean;
  aurora: boolean;
  milkyWay: boolean;
  /** Night only: illuminated fraction. */
  moon?: number;
  /** Varies shapes, so cards do not look alike. */
  seed: number;
}

export interface SceneInput {
  spotId: string;
  genre: Genre;
  window: LightWindow;
  facts: ConditionFacts;
  reasons: readonly Text[];
  highlights?: readonly Highlight[] | undefined;
  calmWater?: boolean | undefined;
}

/** A stable number per place. */
export function seedOf(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
}

function motif({ genre, facts, highlights = [], calmWater }: SceneInput): Motif {
  const has = (...h: Highlight[]) => h.some((x) => highlights.includes(x));
  switch (genre) {
    case 'astro':
      return 'stars';
    case 'street':
      return has('bridge') ? 'bridge' : 'city';
    case 'wildlife':
      return has('birds', 'waterbirds') ? 'birds' : has('ibex', 'chamois') ? 'ibex' : has('deer', 'red_deer') ? 'deer' : 'ibex';
    default:
      if ((facts.fogSea ?? 0) >= 50) return 'fogSea';
      if (has('waterfall')) return 'waterfall';
      return calmWater || has('lake_reflection', 'alpine_lake') ? 'lake' : 'mountain';
  }
}

/** The spot as it is known: clear sky, its first light window, a fog sea where that is its highlight. */
export function typicalScene(spot: { id: string; genre: Genre; window: LightWindow; highlights?: readonly Highlight[] | undefined }): Omit<SceneInput, 'calmWater'> {
  const fogSea = spot.genre === 'landscape' && spot.highlights?.includes('fog_sea') ? { fogSea: 100 } : {};
  return { spotId: spot.id, genre: spot.genre, window: spot.window, highlights: spot.highlights, reasons: [], facts: { tempMin: 5, tempMax: 10, cloudMean: 25, lowCloudMean: 0, gustMax: 5, precipSum: 0, ...fogSea } };
}

export function sceneFor(i: SceneInput): Scene {
  const has = (prefix: string) => i.reasons.some((r) => r.key.startsWith(prefix));
  const c = i.facts.cloudMean;
  const wet = i.facts.precipSum >= 0.3;
  const cold = i.facts.tempMax <= 0.5;
  const night = i.window === 'night';
  return {
    window: i.window,
    motif: motif(i),
    clouds: c < 20 ? 0 : c < 50 ? 1 : c < 85 ? 2 : 3,
    rain: wet && !cold,
    snow: wet && cold,
    rainbow: has('r.rainbow'),
    aurora: has('r.aurora'),
    milkyWay: has('r.milkyWay'),
    ...(night && i.facts.moonIllumination !== undefined ? { moon: i.facts.moonIllumination } : {}),
    seed: seedOf(i.spotId),
  };
}
