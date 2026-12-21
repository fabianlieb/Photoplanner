// Spot radar: when does a watchlist spot get something exceptional in the coming days – a fog sea, a rainbow,
// aurora, the sun behind its landmark, or simply outstanding light? Shown when the app is opened (a web app
// without a server cannot send messages by itself).

import type { KpEntry } from './aurora';
import { conditions } from './conditions';
import { planTiming } from './schedule';
import { THRESHOLDS } from './thresholds';
import type { Genre, IsoDate, LightWindow, Minutes, Profile, Spot, SpotWeather, Text } from './types';
import { computeDayWindows } from './windows';

export interface RadarHit {
  spotId: string;
  name: string;
  nameDe?: string;
  genre: Genre;
  date: IsoDate;
  window: LightWindow;
  score: number;
  /** What makes it special. */
  headline: Text;
  /** A rare event, not only good light. */
  special: boolean;
}

/** Reasons that are worth an alert, rarest first. */
const SPECIAL = [
  'r.auroraVisible',
  'r.auroraPhoto',
  'r.sunRiseBehind',
  'r.sunSetBehind',
  'r.moonRiseBehind',
  'r.moonSetBehind',
  'r.rainbow',
  'r.fogSeaTop',
  'r.fogSea',
  'r.clearing',
];

export interface RadarInput {
  spots: readonly Spot[];
  weather: Readonly<Record<string, SpotWeather>>;
  dates: readonly IsoDate[];
  profile: Pick<Profile, 'genres' | 'nightUntil'>;
  kp?: readonly KpEntry[];
  /** Windows that have started today are left out. */
  now?: { date: IsoDate; minutes: Minutes };
}

export function spotRadar({ spots, weather, dates, profile, kp, now }: RadarInput): RadarHit[] {
  const r = THRESHOLDS.radar;
  const hits: (RadarHit & { rank: number })[] = [];
  for (const spot of spots) {
    if (!spot.favorite || spot.hidden) continue;
    const w = weather[spot.id];
    if (!w) continue;
    for (const date of dates) {
      const month = Number(date.slice(5, 7));
      const dw = computeDayWindows(date, spot.point, profile.nightUntil);
      for (const [genre, g] of Object.entries(spot.genres) as [Genre, NonNullable<Spot['genres'][Genre]>][]) {
        if (!profile.genres[genre].enabled || (g.months && !g.months.includes(month))) continue;
        for (const window of g.windows) {
          if (now && now.date === date && dw.windows[window].start <= now.minutes) continue;
          // No use if the cable car does not run then.
          if (spot.lift && planTiming(spot, dw, window, genre, 0, { earliestStart: -1440 }) === 'liftClosed') continue;
          const c = conditions({ genre, window, date, dw, spot, weather: w, ...(kp ? { kp } : {}) });
          if (!c || c.score < r.minScore) continue;
          const special = c.reasons.filter((x) => SPECIAL.includes(x.key)).sort((a, b) => SPECIAL.indexOf(a.key) - SPECIAL.indexOf(b.key))[0];
          const headline = special ?? (c.score >= r.outstandingScore ? c.reasons[0] : undefined);
          if (!headline) continue;
          hits.push({
            spotId: spot.id,
            name: spot.name,
            ...(spot.nameDe ? { nameDe: spot.nameDe } : {}),
            genre,
            date,
            window,
            score: c.score,
            headline,
            special: !!special,
            rank: (special ? 100 + 3 * (SPECIAL.length - SPECIAL.indexOf(special.key)) : 0) + c.score,
          });
        }
      }
    }
  }
  // Best first, one hit per spot (its best moment), then shown in order of time.
  const seen = new Set<string>();
  return hits
    .sort((a, b) => b.rank - a.rank || a.date.localeCompare(b.date))
    .filter((h) => !seen.has(h.spotId) && seen.add(h.spotId))
    .slice(0, r.maxHits)
    .sort((a, b) => a.date.localeCompare(b.date) || b.score - a.score)
    .map(({ rank: _rank, ...h }) => h);
}
