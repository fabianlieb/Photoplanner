// IndexedDB via Dexie. All data stays on the device.

import { Dexie, type Table } from 'dexie';
import type { CheckKind, CheckResult } from '../engine/check';
import type { FogOutlook } from '../engine/fogSea';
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

/** A reference photo for a spot (from the camera roll, shrunk to save space). */
export interface PhotoRow {
  id: string;
  spotId: string;
  blob: Blob;
  width: number;
  height: number;
  createdAt: string;
}

/** A check of the chosen plan with the newest weather. */
export interface PlanCheck {
  /** Instant, ISO. */
  at: string;
  kind: CheckKind;
  /** Suggestion id it was made for. */
  planId: string;
  /** «unknown»: no current weather (offline) – neither holds nor switch. */
  result: CheckResult | { status: 'unknown' };
}

/** Suggestions of one weekend and the chosen plan. */
export interface WeekendPlan {
  /** Saturday of the weekend (also on the Sunday itself). */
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
  /** Evening / morning checks of the chosen plan, newest last. */
  checks?: PlanCheck[];
  /** Fog top on the weekend mornings (when a fog sea is in the forecast). */
  fog?: FogOutlook[];
}

export class PhotoDB extends Dexie {
  settings!: Table<SettingsRow, string>;
  spots!: Table<Spot, string>;
  plans!: Table<WeekendPlan, string>;
  weatherCache!: Table<WeatherCacheRow, string>;
  travelCache!: Table<TravelCacheRow, string>;
  photos!: Table<PhotoRow, string>;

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
    // Reference photos per spot.
    this.version(3).stores({ photos: 'id, spotId' });
  }
}

let instance: PhotoDB | undefined;

/** The app's database (created lazily). */
export function getDb(): PhotoDB {
  instance ??= new PhotoDB();
  return instance;
}
