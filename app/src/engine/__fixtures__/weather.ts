// Synthetic weather for tests: 24 hours per day, with overrides.
import type { HourWeather, IsoDate, PointDayWeather, SpotWeather } from '../types';
import { addDays } from '../util';

export type HourPatch = Partial<Omit<HourWeather, 'hour'>>;

export function day(date: IsoDate, base: HourPatch = {}, perHour: (h: number) => HourPatch = () => ({})): PointDayWeather {
  const hours: HourWeather[] = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    temperature: -2,
    cloudCover: 10,
    cloudLow: 5,
    cloudMid: 5,
    cloudHigh: 10,
    windSpeed: 5,
    windGusts: 12,
    visibility: 40000,
    precipitation: 0,
    snowfall: 0,
    ...base,
    ...perHour(hour),
  }));
  return { date, hours, newSnow72h: 0, model: 'test' };
}

/** Same weather on `from` and the following `count - 1` days. */
export function days(from: IsoDate, count: number, base: HourPatch = {}, perHour?: (h: number) => HourPatch): Record<IsoDate, PointDayWeather> {
  const out: Record<IsoDate, PointDayWeather> = {};
  for (let i = 0; i < count; i++) {
    const d = addDays(from, i);
    out[d] = day(d, base, perHour);
  }
  return out;
}

export const clear = (from: IsoDate): SpotWeather => ({ point: days(from, 3) });
export const overcastRain = (from: IsoDate): SpotWeather => ({ point: days(from, 3, { cloudCover: 100, cloudLow: 100, cloudMid: 100, cloudHigh: 90, precipitation: 0.5, visibility: 3000 }) });
