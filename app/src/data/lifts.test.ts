import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { liftOn } from '../engine/lift';
import { planTiming, scheduleItems } from '../engine/schedule';
import type { Lift, Spot } from '../engine/types';
import { computeDayWindows } from '../engine/windows';
import { PhotoDB } from './db';
import { attachLiftTimes, fetchLiftDay } from './lifts';
import type { RoutingFetch } from './routing';
import { SEED_SPOTS } from './seed';

const SAT = '2026-12-26';
const SUN = '2026-12-27';
const NOW = new Date('2026-12-21T10:00:00Z');
const pilatus = SEED_SPOTS.find((s) => s.id === 'pilatus') as Spot;
const lift = pilatus.lift as Lift;

let n = 0;
const freshDb = () => new PhotoDB(`lifts-${++n}`);
const ride = (date: string, time: string, minutes = 36) => ({ from: { departure: `${date}T${time}:00+0100` }, to: { arrival: `${date}T${time}:00+0100` }, duration: `00d00:${String(minutes).padStart(2, '0')}:00` });

/** A timetable service: rides per date for up, last up and down; everything else is an HTTP status. */
function service(days: Record<string, { up?: string[]; down?: string[]; minutes?: number } | number>) {
  const calls: string[] = [];
  const fetchFn: RoutingFetch = async (url) => {
    calls.push(url);
    const q = new URL(url).searchParams;
    const date = q.get('date') as string;
    const day = days[date];
    if (day === undefined || typeof day === 'number') return { ok: false, status: day ?? 400, json: async () => ({ errors: [] }) };
    const list = q.get('from') === lift.stations?.valley ? day.up : day.down;
    // Like the real service: after the last ride of a day it offers the next day's.
    const connections = list?.length ? list.map((t) => ride(date, t, day.minutes)) : q.get('isArrivalTime') ? [] : [ride('2026-12-31', '09:00')];
    return { ok: true, status: 200, json: async () => ({ connections }) };
  };
  return { fetchFn, calls };
}
const OPEN = { up: ['08:43', '09:13', '16:00'], down: ['15:30', '16:00', '16:30'] };

describe('live cable-car times', () => {
  it('reads first up, last up and last down of the day', async () => {
    const { fetchFn } = service({ [SAT]: OPEN });
    expect(await fetchLiftDay(lift, SAT, fetchFn)).toEqual({ first: 8 * 60 + 43, lastUp: 16 * 60, last: 16 * 60 + 30, rideMinutes: 36 });
  });

  it('no rides, only a later day, or a long way round by bus: closed', async () => {
    expect(await fetchLiftDay(lift, SAT, service({ [SAT]: {} }).fetchFn)).toBeNull();
    expect(await fetchLiftDay(lift, SAT, service({ [SAT]: { ...OPEN, minutes: 45 } }).fetchFn)).not.toBeNull(); // a slower ride is still the lift
    expect(await fetchLiftDay({ ...lift, rideMinutes: 20 }, SAT, service({ [SAT]: { ...OPEN, minutes: 45 } }).fetchFn)).toBeNull();
  });

  it('ignores late rides down the other side of the mountain (Rigi via Vitznau)', async () => {
    const fetchFn: RoutingFetch = async (url) => {
      const q = new URL(url).searchParams;
      const goingUp = q.get('from') === lift.stations?.valley;
      const rides = goingUp ? [ride(SAT, '08:43')] : [...(Number(q.get('limit')) > 4 ? [ride(SAT, '16:48', 45), ride(SAT, '17:48', 45)] : []), { ...ride(SAT, '19:00'), duration: '00d01:38:00' }, { ...ride(SAT, '20:00'), duration: '00d02:07:00' }];
      return { ok: true, status: 200, json: async () => ({ connections: rides }) };
    };
    expect((await fetchLiftDay(lift, SAT, fetchFn))?.last).toBe(17 * 60 + 48);
  });

  it('attaches both days, caches them and does not ask again', async () => {
    const db = freshDb();
    const { fetchFn, calls } = service({ [SAT]: OPEN, [SUN]: {} });
    const [s] = await attachLiftTimes(db, [pilatus], [SAT, SUN], { now: NOW, fetchFn });
    expect(s!.lift!.times).toMatchObject({ [SAT]: { first: 523 }, [SUN]: null });
    expect(calls.length).toBe(5); // Saturday 3, Sunday 2 (closed: no last ride up to look for)
    await attachLiftTimes(db, [pilatus], [SAT, SUN], { now: NOW, fetchFn });
    expect(calls.length).toBe(5);
    // The check wants newer times; a closed day is asked again after half a day anyway.
    await attachLiftTimes(db, [pilatus], [SAT], { now: new Date(NOW.getTime() + 13 * 3600000), fetchFn, maxAgeHours: 12 });
    expect(calls.length).toBe(8);
  });

  it('sends only station numbers, date and time', async () => {
    const { fetchFn, calls } = service({ [SAT]: OPEN });
    await fetchLiftDay(lift, SAT, fetchFn);
    for (const c of calls) expect([...new URL(c).searchParams.keys()].filter((k) => !['from', 'to', 'date', 'time', 'limit', 'isArrivalTime'].includes(k))).toEqual([]);
  });

  it('unknown date: stored times as far as they are known; offline: old answer, and it stops asking', async () => {
    const db = freshDb();
    const [unknown] = await attachLiftTimes(db, [pilatus], ['2027-06-12', SAT], { now: NOW, fetchFn: service({ [SAT]: OPEN }).fetchFn });
    expect(unknown!.lift!.times).toEqual({ [SAT]: expect.anything() });
    expect(liftOn(unknown!.lift!, '2027-06-12')).toBeUndefined();

    let asked = 0;
    const offline: RoutingFetch = async () => {
      asked++;
      throw new TypeError('offline');
    };
    const later = new Date(NOW.getTime() + 60 * 3600000);
    const many = SEED_SPOTS.filter((x) => x.lift);
    const out = await attachLiftTimes(db, many, [SAT, SUN], { now: later, fetchFn: offline });
    expect(asked).toBeLessThanOrEqual(10); // the ones already on their way, not all 66
    expect(out.find((x) => x.id === 'pilatus')!.lift!.times![SAT]).toMatchObject({ first: 523 }); // old, but real
    expect(liftOn(out.find((x) => x.id === 'rigi')!.lift!, SAT)).toMatchObject({ first: 7 * 60 + 27 }); // stored
  });

  it('the plan does not wait for a slow service', async () => {
    const slow = service({ [SAT]: OPEN, [SUN]: OPEN });
    const fetchFn: RoutingFetch = (u) => new Promise((r) => setTimeout(() => r(slow.fetchFn(u)), 40));
    const out = await attachLiftTimes(freshDb(), SEED_SPOTS.filter((x) => x.lift), [SAT, SUN], { now: NOW, fetchFn, budgetMs: 20 });
    expect(slow.calls.length).toBeLessThan(30);
    expect(out).toHaveLength(SEED_SPOTS.filter((x) => x.lift).length);
  });

  it('works after the stored times have run out', async () => {
    const june = '2027-06-12';
    const [s] = await attachLiftTimes(freshDb(), [pilatus], [june], { now: new Date('2027-06-08T10:00:00Z'), fetchFn: service({ [june]: { up: ['08:30', '17:00'], down: ['17:45', '18:00'] } }).fetchFn });
    const dw = computeDayWindows(june, pilatus.point, 1440);
    const profile = { earliestStart: 300 };
    expect(planTiming(pilatus, dw, 'day', 'landscape', 60, profile)).toBe('liftClosed');
    const timing = planTiming(s!, dw, 'day', 'landscape', 60, profile);
    if (typeof timing === 'string') throw new Error(timing);
    const items = scheduleItems(s!, dw, 'day', timing, { from: 'home', to: 'home' });
    expect(items.find((i) => i.text.key === 's.liftDown')?.text.params).toEqual({ last: '18:00' });
  });

  it('no plan that needs a ride up after the last one', () => {
    const dw = computeDayWindows(SAT, pilatus.point, 1440);
    const with_ = (lastUp: number): Spot => ({ ...pilatus, lift: { ...lift, times: { [SAT]: { first: 500, lastUp, last: 1300, rideMinutes: 36 } } } });
    expect(typeof planTiming(with_(1100), dw, 'sunset', 'landscape', 60, { earliestStart: 300 })).toBe('object');
    expect(planTiming(with_(840), dw, 'sunset', 'landscape', 60, { earliestStart: 300 })).toBe('liftClosed');
  });

  it('every cable-car spot of the start list has its stations', () => {
    for (const s of SEED_SPOTS) if (s.lift) expect(s.lift.stations, s.id).toBeDefined();
  });
});
