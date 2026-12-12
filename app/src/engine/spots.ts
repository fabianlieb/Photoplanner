// Small helpers around spots.

import type { Genre, Profile, Spot } from './types';
import { GENRES } from './types';

/** The spot's genres, its main genre first. */
export function spotGenres(spot: Spot): Genre[] {
  const list = (Object.keys(spot.genres) as Genre[]).filter((g) => GENRES.includes(g) && spot.genres[g]);
  return spot.primary && list.includes(spot.primary) ? [spot.primary, ...list.filter((g) => g !== spot.primary)] : list;
}

/**
 * The genre a spot stands for (its symbol on the map): its main genre, or the next one you have switched on
 * in the profile. If none of its genres is switched on, still its main genre.
 */
export function primaryGenre(spot: Spot, genres?: Profile['genres']): Genre | undefined {
  const list = spotGenres(spot);
  return (genres ? list.find((g) => genres[g].enabled) : undefined) ?? list[0];
}
