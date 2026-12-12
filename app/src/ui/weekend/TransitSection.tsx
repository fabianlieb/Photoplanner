// Public transport: the concrete connections for the planned day (asked on demand from transport.opendata.ch).
// Nothing is shown without stops; a failed request shows a short note. From the Weekendplanner.

import { fetchConnections, type Connection } from '../../data/routing';
import { THRESHOLDS } from '../../engine/thresholds';
import type { Suggestion } from '../../engine/types';
import { formatTime } from '../../engine/util';
import { t } from '../../i18n';
import { Section, useAsync } from '../components';

const clock = (iso: string) => iso.slice(11, 16);
const toMin = (iso: string) => Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16));

function Leg({ label, c, from, to }: { label: string; c: Connection | undefined; from: string; to: string }) {
  if (!c) return <span className="small muted">{t('transit.none', { label })}</span>;
  return (
    <div className="stack-sm">
      <span className="small">
        <strong>{label}</strong> {clock(c.departure)} {from} → {clock(c.arrival)} {to}
      </span>
      <span className="tiny muted">
        {c.transfers === 0 ? t('transit.direct') : t('transit.changes', { n: c.transfers })}
        {c.products.length ? ` · ${c.products.join(', ')}` : ''}
      </span>
    </div>
  );
}

export interface TransitPlan {
  outbound?: Connection;
  back?: Connection;
}

/** The concrete outbound and return connections for a single-day plan by public transport. */
export function useTransitConnections(s: Suggestion): { data: TransitPlan | 'offline' | undefined; loading: boolean } {
  const tr = s.travel.transit;
  const date = s.shoots[0]?.date;
  return useAsync(async () => {
    if (!tr || !date || s.kind !== 'single') return undefined;
    const buffer = THRESHOLDS.time.bufferMinutes;
    // Arrive at the stop in time to walk to the parking; leave once back at the stop.
    const arriveBy = s.departure + buffer + s.travel.minutes - tr.walkFromMinutes;
    const leaveFrom = s.returnHome - s.travel.minutes + tr.walkFromMinutes + THRESHOLDS.routing.transitReturnBufferMinutes;
    try {
      const [outbound, back] = await Promise.all([
        fetchConnections(tr.from, tr.to, date, formatTime(arriveBy), { arrival: true, limit: 3 }),
        fetchConnections(tr.to, tr.from, date, formatTime(leaveFrom), { limit: 3 }),
      ]);
      const out = outbound.filter((c) => toMin(c.arrival) <= arriveBy).at(-1) ?? outbound[0];
      const ret = back.find((c) => toMin(c.departure) >= leaveFrom) ?? back[0];
      return { ...(out ? { outbound: out } : {}), ...(ret ? { back: ret } : {}) };
    } catch {
      return 'offline' as const;
    }
  }, [s.id]);
}

/** Leave home = first train minus the walk to the stop; back home = last train plus the walk home. */
export function transitTimes(s: Suggestion, plan: TransitPlan | 'offline' | undefined): { leave?: number; home?: number } {
  const tr = s.travel.transit;
  if (!tr || !plan || plan === 'offline') return {};
  return {
    ...(plan.outbound ? { leave: toMin(plan.outbound.departure) - tr.walkToMinutes } : {}),
    ...(plan.back ? { home: toMin(plan.back.arrival) + tr.walkToMinutes } : {}),
  };
}

export function TransitSection({ s, data, loading }: { s: Suggestion; data: TransitPlan | 'offline' | undefined; loading: boolean }) {
  const tr = s.travel.transit;
  if (!tr || s.kind !== 'single') return null;
  return (
    <Section title={t('transit.title')} aside={t('transit.aside')}>
      <span className="tiny muted">{t('transit.walks', { to: tr.walkToMinutes, from: tr.walkFromMinutes, stop: tr.from.name })}</span>
      {loading && !data && <span className="small muted">{t('transit.searching')}</span>}
      {data === 'offline' && <span className="small muted">{t('transit.offline')}</span>}
      {data && data !== 'offline' && (
        <>
          <Leg label={t('transit.out')} c={data.outbound} from={tr.from.name} to={tr.to.name} />
          <Leg label={t('transit.back')} c={data.back} from={tr.to.name} to={tr.from.name} />
        </>
      )}
    </Section>
  );
}
