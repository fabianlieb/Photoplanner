// When does the cable car (or mountain railway) of a spot run on a date? Live times from the timetable win; without
// them the stored ones count, but only as far as they are known.

import type { IsoDate, Lift, LiftDay } from './types';

/** Undefined: no rides that day, or not known (then the spot is not suggested). */
export function liftOn(lift: Lift, date: IsoDate): LiftDay | undefined {
  const live = lift.times?.[date];
  if (live !== undefined) return live ?? undefined;
  if (lift.knownUntil && date > lift.knownUntil) return undefined;
  if (lift.closed?.some((c) => date >= c.from && date <= c.to)) return undefined;
  return { first: lift.first, ...(lift.lastUp !== undefined ? { lastUp: lift.lastUp } : {}), last: lift.last, rideMinutes: lift.rideMinutes };
}
