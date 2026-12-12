// Travel time from a start point to a spot: own value per start point (car), else an estimate from the
// air distance. Routed times (OSRM, public transport) follow in release 2, as in the Weekendplanner.

import { THRESHOLDS } from './thresholds';
import type { LatLon, Spot, StartPoint, TravelMode, TravelTime } from './types';
import { haversineKm } from './util';

/** Where the journey ends: the parking if known, else the spot itself. */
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
  if (mode === 'car' && own !== undefined && Number.isFinite(own)) return { minutes: own, estimated: false, mode };
  return { minutes: estimateMinutes(sp, travelDestination(spot), mode), estimated: true, mode };
}
