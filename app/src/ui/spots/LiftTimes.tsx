// Cable-car times of a spot for the coming weekend, live from the timetable: «Sat 26 Dec 08:43–16:30».

import { useEffect, useState } from 'react';
import { getDb } from '../../data/db';
import { attachLiftTimes } from '../../data/lifts';
import { currentWeekend } from '../../data/planner';
import { liftOn } from '../../engine/lift';
import type { IsoDate, Spot } from '../../engine/types';
import { DAY_KEYS } from '../../engine/types';
import { t } from '../../i18n';
import { Section } from '../components';
import { dayShort, fmtTime, shortDate } from '../format';
import { MiniIcon } from '../miniIcons';

export function LiftTimes({ spot }: { spot: Spot }) {
  const [live, setLive] = useState<Spot>();
  const days = currentWeekend();
  useEffect(() => {
    let on = true;
    const dates = [days.sat, days.sun].filter((d): d is IsoDate => !!d);
    void attachLiftTimes(getDb(), [spot], dates).then(([s]) => on && setLive(s));
    return () => {
      on = false;
    };
  }, [spot.id]);
  if (!spot.lift) return null;
  const lift = (live ?? spot).lift ?? spot.lift;
  const fromTimetable = DAY_KEYS.some((k) => days[k] && lift.times?.[days[k]] !== undefined);
  return (
    <Section title={t('lift.title')} aside={live ? t(fromTimetable ? 'lift.live' : 'lift.stored') : t('common.loading')}>
      {live && DAY_KEYS.map((k) => {
        const date = days[k];
        if (!date) return null;
        const d = liftOn(lift, date);
        return (
          <span key={k} className="icon-line">
            <MiniIcon name="lift" size={18} />
            <span>
              <strong>
                {dayShort(k)} {shortDate(date)}
              </strong>{' '}
              {d ? (
                <>
                  {t('lift.day', { first: fmtTime(d.first), last: fmtTime(d.last), ride: d.rideMinutes })}
                  {d.lastUp !== undefined && <span className="muted"> · {t('lift.lastUp', { time: fmtTime(d.lastUp) })}</span>}
                </>
              ) : (
                <span className="accent">{t(lift.times?.[date] === null ? 'lift.closed' : 'lift.unknown')}</span>
              )}
            </span>
          </span>
        );
      })}
    </Section>
  );
}
