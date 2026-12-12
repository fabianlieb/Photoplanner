// Travel time from a start point to a spot: own value (car), routed value (OSRM / timetable, attached by
// the planner), or an estimate from the air distance.

import { THRESHOLDS } from './thresholds';
import type { LatLon, Spot, StartPoint, TravelMode, TravelTime } from './types';
import { haversineKm } from './util';

/** Identifies a start point by mode and rounded position (routed times are cached per key). */
export function startKey(sp: LatLon, mode: TravelMode): string {
  const d = THRESHOLDS.routing.startDecimals;
  return `${mode}|${sp.lat.toFixed(d)},${sp.lon.toFixed(d)}`;
}

/** Where the journey ends: the parking (or valley station) if known, else the spot itself. */
export function travelDestination(spot: Pick<Spot, 'point' | 'parking'>): LatLon {
  return spot.parking ?? spot.point;
}

export function estimateMinutes(from: LatLon, to: LatLon, mode: TravelMode): number {
  const t = THRESHOLDS.travelEstimate;
  const p = mode === 'transit' ? t.transit : t;
  const km = haversineKm(from, to) * p.roadFactor;
  return Math.round((km / p.averageSpeedKmh) * 60 + p.fixedMinutes);
}

export function travelFor(spot: Spot, sp: StartPoint, mode: TravelMode): TravelTime {
  const own = spot.travelMinutes?.[sp.id];
  if (mode === 'car' && own !== undefined && Number.isFinite(own)) return { minutes: own, estimated: false, mode, source: 'own' };
  const r = spot.routedTravel;
  if (r && r.mode === mode && r.startKey === startKey(sp, mode)) {
    return { minutes: r.minutes, estimated: false, mode, source: 'routed', ...(r.transit ? { transit: r.transit } : {}) };
  }
  return { minutes: estimateMinutes(sp, travelDestination(spot), mode), estimated: true, mode, source: 'estimate' };
}

/** Earliest departure: by public transport not before the first trains. */
export function earliestDeparture(profileEarliest: number, mode: TravelMode): number {
  return mode === 'transit' ? Math.max(profileEarliest, THRESHOLDS.routing.transitFirstDeparture) : profileEarliest;
}
