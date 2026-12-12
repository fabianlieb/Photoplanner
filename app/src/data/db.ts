// IndexedDB via Dexie. All data stays on the device.

import { Dexie, type Table } from 'dexie';
import type { IsoDate, PlanResult, PointDayWeather, Spot, StartPoint, Suggestion, WeekendInput } from '../engine/types';
import type { TravelCacheRow } from './routing';

export interface SettingsRow<T = unknown> {
  key: string;
  value: T;
}

export interface WeatherCacheRow {
  /** Point key, see `pointKey`. */
  key: string;
  fetchedAt: string;
  days: Record<IsoDate, PointDayWeather>;
}

/** Suggestions of one weekend and the chosen plan. */
export interface WeekendPlan {
  /** Saturday of the weekend (Sunday if computed on a Sunday). */
  weekend: IsoDate;
  createdAt: string;
  computedOn: IsoDate;
  input: WeekendInput;
  startPoint: StartPoint;
  result: PlanResult;
  /** Snapshot of the chosen suggestion: it stays even if a later computation no longer lists it. */
  chosen?: Suggestion;
  /** Kit items ticked off while packing, per suggestion id. */
  packed?: Record<string, string[]>;
  weather?: { fetchedAt?: string; fromStaleCache: boolean; error?: string };
}

export class PhotoDB extends Dexie {
  settings!: Table<SettingsRow, string>;
  spots!: Table<Spot, string>;
  plans!: Table<WeekendPlan, string>;
  weatherCache!: Table<WeatherCacheRow, string>;
  travelCache!: Table<TravelCacheRow, string>;

  constructor(name = 'photoplanner') {
    super(name);
    this.version(1).stores({
      settings: 'key',
      spots: 'id',
      plans: 'weekend',
      weatherCache: 'key, fetchedAt',
    });
    // Routed travel times (OSRM, timetable).
    this.version(2).stores({ travelCache: 'id' });
  }
}

let instance: PhotoDB | undefined;

/** The app's database (created lazily). */
export function getDb(): PhotoDB {
  instance ??= new PhotoDB();
  return instance;
}
