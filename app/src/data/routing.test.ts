import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { clear } from '../engine/__fixtures__/weather';
import { GEAR, HOERNLI, HOME, INPUT, OLD_TOWN, PROFILE } from '../engine/__fixtures__/scenario';
import { suggest } from '../engine/suggest';
import { startKey, travelFor } from '../engine/travel';
import { PhotoDB } from './db';
import { attachRoutedTravel, parseDuration, type RoutingFetch } from './routing';

let n = 0;
const freshDb = () => new PhotoDB(`routing-${++n}`);

const json = (body: unknown) => ({ ok: true, status: 200, json: async () => body });

describe('routing', () => {
  it('parses timetable durations', () => {
    expect(parseDuration('00d01:05:00')).toBe(65);
    expect(parseDuration('01d00:10:00')).toBe(1450);
    expect(parseDuration(undefined)).toBeUndefined();
  });

  it('car: OSRM time × 1.1 + 10 min, cached, used instead of the estimate', async () => {
    const db = freshDb();
    let calls = 0;
    const fetchFn: RoutingFetch = async (url) => {
      calls++;
      expect(url).toContain('router.project-osrm.org/table/v1/driving/8.54,47.38;');
      return json({ code: 'Ok', durations: [[0, 3000]] }); // 50 min
    };
    const [routed] = await attachRoutedTravel(db, [HOERNLI], HOME, 'car', { fetchMissing: true, fetchFn });
    const tt = travelFor(routed!, HOME, 'car');
    expect(tt.source).toBe('routed');
    expect(tt.minutes).toBe(65);
    // Second time from the cache, no request.
    const [again] = await attachRoutedTravel(db, [HOERNLI], HOME, 'car', { fetchMissing: true, fetchFn });
    expect(travelFor(again!, HOME, 'car').minutes).toBe(65);
    expect(calls).toBe(1);
  });

  it('offline: estimates stay', async () => {
    const db = freshDb();
    const fetchFn: RoutingFetch = async () => {
      throw new Error('offline');
    };
    const [s] = await attachRoutedTravel(db, [HOERNLI], HOME, 'car', { fetchMissing: true, fetchFn });
    expect(travelFor(s!, HOME, 'car').source).toBe('estimate');
  });

  it('transit: walk + connection + walk; a stop too far away means not reachable', async () => {
    const db = freshDb();
    const fetchFn: RoutingFetch = async (url) => {
      if (url.includes('/locations')) {
        const near = url.includes('x=47.38') ? { id: '8503000', name: 'Zürich HB', coordinate: { x: 47.378, y: 8.540 } } : { id: '8503300', name: 'Steg', coordinate: { x: 47.347, y: 8.931 } };
        return json({ stations: [near] });
      }
      return json({ connections: [{ from: { departure: '2026-12-12T06:10:00+0100' }, to: { arrival: '2026-12-12T07:05:00+0100' }, duration: '00d00:55:00', transfers: 1, products: ['S26'] }] });
    };
    const [s] = await attachRoutedTravel(db, [HOERNLI], HOME, 'transit', { fetchMissing: true, fetchFn, date: '2026-12-12' });
    const tt = travelFor(s!, HOME, 'transit');
    expect(tt.source).toBe('routed');
    expect(tt.transit?.from.name).toBe('Zürich HB');
    expect(tt.transit?.to.name).toBe('Steg');
    expect(tt.minutes).toBeGreaterThan(55);

    // A spot whose nearest stop is far away: not reachable by public transport.
    const remote = { ...HOERNLI, id: 'remote', parking: { lat: 47.6, lon: 9.2 } };
    const far: RoutingFetch = async (url) =>
      url.includes('/locations') && url.includes('x=47.6') ? json({ stations: [{ id: '1', name: 'Far', coordinate: { x: 47.7, y: 9.2 } }] }) : fetchFn(url);
    const [r] = await attachRoutedTravel(db, [remote], HOME, 'transit', { fetchMissing: true, fetchFn: far, date: '2026-12-12' });
    expect(travelFor(r!, HOME, 'transit').minutes).toBe(Infinity);
  });

  it('the engine excludes a spot not reachable by train and never leaves before the first trains', () => {
    const key = startKey(HOME, 'transit');
    const unreachable = { ...HOERNLI, routedTravel: { startKey: key, mode: 'transit' as const, minutes: Infinity } };
    const r = suggest({
      input: { ...INPUT, travelMode: 'transit' },
      profile: { ...PROFILE, earliestStart: 4 * 60 },
      gear: GEAR,
      spots: [unreachable, OLD_TOWN],
      weather: { hoernli: clear('2026-12-12'), 'zh-oldtown': clear('2026-12-12') },
      days: { sat: '2026-12-12', sun: '2026-12-13' },
      startPoint: HOME,
    });
    expect(r.suggestions.flatMap((s) => s.shoots).some((sh) => sh.spotId === 'hoernli')).toBe(false);
    for (const s of r.suggestions) expect(s.departure).toBeGreaterThanOrEqual(5 * 60 + 30);
  });
});
