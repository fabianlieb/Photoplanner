// Live cable-car times: first ride up, last ride up and last ride down of a date from the Swiss timetable
// (transport.opendata.ch), cached on the device. Only the two public station numbers and the date are sent.
//
// The service answers in three ways: rides on that date; none, or only on a later date (= not running); or an
// HTTP error for dates it does not know yet. The last one, like being offline, means «unknown»: an older cached
// answer is used, else the stored times of the spot (engine/lift.ts).

import type { IsoDate, Lift, LiftDay, Minutes, Spot, StationRef } from '../engine/types';
import { zurichToday } from '../engine/util';
import type { PhotoDB } from './db';
import { fetchConnections, TransportError, type RoutingFetch, type TravelCacheRow } from './routing';

/** A running day is read again after this time, a day without rides sooner. */
const MAX_AGE_HOURS = 48;
const CLOSED_MAX_AGE_HOURS = 12;
const CONCURRENCY = 5;
/** Connections per question: few are quick; more only where ways round hide the direct rides. */
const FEW = 4;
const MANY = 14;
/** The weekend plan does not wait longer than this; what is missing then is read next time. */
export const PLAN_BUDGET_MS = 10_000;

const rowId = (s: NonNullable<Lift['stations']>, date: IsoDate) => `lift>${s.valley}>${s.top}>${date}`;
const hours = (a: Date, iso: string) => (a.getTime() - Date.parse(iso)) / 3600000;
/** «2026-12-26T08:43:00+0100» → minutes; the service gives Swiss local time. */
const minutesOf = (iso: string): Minutes => Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16));

/** `null`: no rides on this date. Throws if the service does not know. */
export async function fetchLiftDay(lift: Lift, date: IsoDate, fetchFn?: RoutingFetch): Promise<LiftDay | null> {
  if (!lift.stations) throw new Error('no stations');
  const valley = { id: lift.stations.valley, name: '' };
  const top = { id: lift.stations.top, name: '' };
  // The timetable also offers long ways round – while the lift is closed, or late rides down the other side of the
  // mountain and back by bus (Rigi: last direct train 17:48, but «20:00» via Vitznau, two hours). Not the lift.
  const max = Math.max(lift.rideMinutes * 1.25 + 5, lift.rideMinutes + 15); // slack for changing between sections
  const rides = async (from: StationRef, to: StationRef, time: string, arrival: boolean) => {
    for (const limit of [FEW, MANY]) {
      const today = (await fetchConnections(from, to, date, time, { limit, arrival, ...(fetchFn ? { fetchFn } : {}) })).filter((c) => c.departure.slice(0, 10) === date);
      const direct = today.filter((c) => c.minutes <= max).sort((a, b) => a.departure.localeCompare(b.departure));
      if (direct.length > 0 || today.length === 0) return direct;
    }
    return [];
  };
  const [up, down] = await Promise.all([rides(valley, top, '04:00', false), rides(top, valley, '23:59', true)]);
  const first = up[0];
  const last = down[down.length - 1];
  if (!first && !last) return null;
  if (!first || !last) throw new Error('incomplete');
  const lastUp = (await rides(valley, top, '23:59', true)).pop();
  return { first: minutesOf(first.departure), ...(lastUp ? { lastUp: minutesOf(lastUp.departure) } : {}), last: minutesOf(last.departure), rideMinutes: first.minutes };
}

export interface LiftOptions {
  now?: Date;
  fetchFn?: RoutingFetch;
  /** Read running days again after this many hours (the evening check asks for newer data). */
  maxAgeHours?: number;
  /** Start no new question after this time. */
  budgetMs?: number;
}

/** Spots with `lift.times` for the dates, from the cache or the timetable. Never throws. */
export async function attachLiftTimes(db: PhotoDB, spots: readonly Spot[], dates: readonly IsoDate[], opts: LiftOptions = {}): Promise<Spot[]> {
  const now = opts.now ?? new Date();
  const jobs = spots.flatMap((s) => (s.lift?.stations ? dates.map((date) => ({ spotId: s.id, lift: s.lift as Lift, date, id: rowId(s.lift!.stations!, date) })) : []));
  if (jobs.length === 0) return [...spots];

  const found = new Map<string, LiftDay | null>();
  const stale: typeof jobs = [];
  const rows = await db.travelCache.bulkGet(jobs.map((j) => j.id));
  jobs.forEach((j, i) => {
    const row = rows[i];
    if (row?.lift === undefined) {
      stale.push(j);
      return;
    }
    found.set(j.id, row.lift); // also when old: better than the stored times, if the service cannot be reached
    const max = row.lift === null ? CLOSED_MAX_AGE_HOURS : (opts.maxAgeHours ?? MAX_AGE_HOURS);
    if (hours(now, row.fetchedAt) >= max) stale.push(j);
  });

  // Days without any answer yet first, then the ones that only need a refresh.
  stale.sort((a, b) => Number(found.has(a.id)) - Number(found.has(b.id)));
  const started = Date.now();
  let next = 0;
  let down = false;
  const put: TravelCacheRow[] = [];
  const worker = async () => {
    while (next < stale.length && !down && (opts.budgetMs === undefined || Date.now() - started < opts.budgetMs)) {
      const j = stale[next++] as (typeof jobs)[number];
      try {
        const lift = await fetchLiftDay(j.lift, j.date, opts.fetchFn);
        found.set(j.id, lift);
        put.push({ id: j.id, fetchedAt: now.toISOString(), lift });
      } catch (e) {
        // Unknown date or odd answer: only this one. Offline, blocked or too many requests: stop asking.
        const status = e instanceof TransportError ? e.status : undefined;
        if (!(e instanceof Error && e.message === 'incomplete') && (status === undefined || status === 429 || status >= 500)) down = true;
      }
    }
  };
  if (stale.length) {
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    await db.travelCache.bulkPut(put);
    await prune(db, now);
  }

  return spots.map((s) => {
    if (!s.lift?.stations) return s;
    const times: NonNullable<Lift['times']> = {};
    for (const j of jobs) {
      const t = j.spotId === s.id ? found.get(j.id) : undefined;
      if (t !== undefined) times[j.date] = t;
    }
    return Object.keys(times).length ? { ...s, lift: { ...s.lift, times } } : s;
  });
}

/** Days that are over are not needed any more. */
async function prune(db: PhotoDB, now: Date): Promise<void> {
  const today = zurichToday(now);
  const keys = (await db.travelCache.where('id').startsWith('lift>').primaryKeys()).filter((k) => k.slice(-10) < today);
  if (keys.length) await db.travelCache.bulkDelete(keys);
}
