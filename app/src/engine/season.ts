// What's in season: subjects that only happen part of the year (Swiss timing, approximate; varies by year and
// altitude). Matching spots get a bonus and a reason in the suggestions; the weekend screen lists them.

import { meteorShowerNear } from './astro';
import type { Genre, Highlight, IsoDate, Spot } from './types';
import { addDays } from './util';

export interface SeasonItem {
  /** Text keys `season.<id>`. */
  id: string;
  /** Inclusive [month, day]; may wrap over the new year. */
  from: [number, number];
  to: [number, number];
  genre: Genre;
  /** The spot must have one of these highlights … */
  highlights?: Highlight[];
  /** … or lie in this elevation band (metres). */
  minEle?: number;
  maxEle?: number;
  /** Score points for a matching spot (0: shown in the list only). */
  bonus: number;
}

export const SEASON_ITEMS: SeasonItem[] = [
  { id: 'ibexRut', from: [12, 1], to: [1, 31], genre: 'wildlife', highlights: ['ibex'], bonus: 8 },
  { id: 'chamoisRut', from: [11, 1], to: [12, 15], genre: 'wildlife', highlights: ['chamois'], bonus: 8 },
  { id: 'redDeerRut', from: [9, 15], to: [10, 15], genre: 'wildlife', highlights: ['red_deer'], bonus: 8 },
  { id: 'waterbirds', from: [11, 1], to: [2, 28], genre: 'wildlife', highlights: ['waterbirds'], bonus: 5 },
  { id: 'birdMigration', from: [3, 15], to: [5, 15], genre: 'wildlife', highlights: ['birds'], bonus: 5 },
  { id: 'marmots', from: [5, 1], to: [9, 30], genre: 'wildlife', highlights: ['marmots'], bonus: 4 },
  { id: 'larchGold', from: [10, 15], to: [11, 5], genre: 'landscape', minEle: 1400, maxEle: 2400, bonus: 6 },
  { id: 'autumnColours', from: [10, 10], to: [11, 10], genre: 'landscape', maxEle: 1300, bonus: 4 },
  { id: 'crocus', from: [3, 15], to: [5, 15], genre: 'landscape', minEle: 800, maxEle: 1900, bonus: 3 },
  { id: 'alpineFlowers', from: [6, 15], to: [8, 15], genre: 'landscape', minEle: 1600, bonus: 3 },
  { id: 'fogSeaSeason', from: [10, 1], to: [2, 28], genre: 'landscape', highlights: ['fog_sea'], bonus: 0 },
  { id: 'christmasMarkets', from: [11, 20], to: [12, 24], genre: 'street', highlights: ['christmas_market'], bonus: 0 },
  { id: 'milkyWay', from: [4, 1], to: [9, 15], genre: 'astro', bonus: 0 },
];

const md = (date: IsoDate): number => Number(date.slice(5, 7)) * 100 + Number(date.slice(8, 10));

export function isActive(item: SeasonItem, date: IsoDate): boolean {
  const d = md(date);
  const from = item.from[0] * 100 + item.from[1];
  const to = item.to[0] * 100 + item.to[1];
  return from <= to ? d >= from && d <= to : d >= from || d <= to;
}

/** Items active on a date, plus a meteor shower near its peak (id `meteor:<shower>`). */
export function inSeason(date: IsoDate): { id: string; genre: Genre }[] {
  const out: { id: string; genre: Genre }[] = SEASON_ITEMS.filter((i) => isActive(i, date)).map((i) => ({ id: i.id, genre: i.genre }));
  const shower = meteorShowerNear(date, 2);
  if (shower) out.push({ id: `meteor:${shower}`, genre: 'astro' });
  return out;
}

/** Items starting within the next `days` days (not active yet), with their start date. */
export function comingUp(date: IsoDate, days = 45): { id: string; start: IsoDate }[] {
  const out: { id: string; start: IsoDate }[] = [];
  for (const item of SEASON_ITEMS) {
    if (isActive(item, date)) continue;
    for (let k = 1; k <= days; k++) {
      const d = addDays(date, k);
      if (isActive(item, d)) {
        out.push({ id: item.id, start: d });
        break;
      }
    }
  }
  return out.sort((a, b) => a.start.localeCompare(b.start));
}

/** Season items that apply to this spot and genre on this date (strongest first). */
export function seasonFor(spot: Spot, genre: Genre, date: IsoDate): SeasonItem[] {
  return SEASON_ITEMS.filter((i) => {
    if (i.genre !== genre || i.bonus <= 0 || !isActive(i, date)) return false;
    if (i.highlights) return i.highlights.some((h) => spot.highlights?.includes(h));
    const e = spot.point.elevation;
    return (i.minEle === undefined || e >= i.minEle) && (i.maxEle === undefined || e <= i.maxEle);
  }).sort((a, b) => b.bonus - a.bonus);
}
