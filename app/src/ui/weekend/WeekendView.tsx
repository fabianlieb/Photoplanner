// Home: your plan with its check, the spot radar and the weekend's suggestions. Recomputes when the plan is stale
// (older than 3 h, a new day or settings changed); from the eve on the check of the chosen plan runs by itself.

import { useEffect, useState } from 'react';
import type { WeekendPlan } from '../../data/db';
import { getDb } from '../../data/db';
import { NoStartPointError, computePlan, currentWeekend, getCurrentPlan, planIsStale } from '../../data/planner';
import { checkIsDue, runCheck } from '../../data/check';
import { runRadar } from '../../data/radar';
import { getGear, getInput, getProfile, listSpots } from '../../data/repositories';
import { isOver } from '../../engine/check';
import type { RadarHit } from '../../engine/radar';
import { zurichMinutes, zurichToday } from '../../engine/util';
import type { Gear, Profile, Spot, WeekendInput } from '../../engine/types';
import { DAY_KEYS, LIGHT_WINDOWS } from '../../engine/types';
import { t, useLanguage } from '../../i18n';
import { Notice, PageHead } from '../components';
import { dayShort, exclusionSummary, modeName, settingsLine, updatedLabel, weekendDates, windowName } from '../format';
import { MiniIcon, WINDOW_ICON } from '../miniIcons';
import { currentPosition } from '../location';
import { navigate } from '../router';
import { AuroraAlert } from './AuroraAlert';
import { FogLine } from './FogLine';
import { PlanCard } from './PlanCard';
import { RadarList } from './RadarList';
import { SeasonLine } from './SeasonLine';
import { SuggestionCard, SuggestionRow } from './SuggestionCard';

const RETRY_MS = 65_000;
const NO_SPOTS: ReadonlyMap<string, Spot> = new Map();

interface State {
  plan?: WeekendPlan;
  input?: WeekendInput;
  profile?: Profile;
  gear?: Gear;
  spots?: ReadonlyMap<string, Spot>;
  busy: boolean;
  error?: string;
}

export function WeekendView({ refresh }: { refresh: boolean }) {
  useLanguage();
  const [s, setS] = useState<State>({ busy: true });
  const [hits, setHits] = useState<RadarHit[]>([]);
  const [checking, setChecking] = useState(false);

  /** After the plan: the check, if it is time for one, and the radar for the watchlist. Both are extras – no error. */
  const extras = async (plan: WeekendPlan | undefined) => {
    const db = getDb();
    if (checkIsDue(plan)) {
      setChecking(true);
      const o = await runCheck(db).catch(() => undefined);
      setChecking(false);
      if (o?.status === 'checked') setS((x) => ({ ...x, plan: o.plan }));
    }
    const r = await runRadar(db).catch(() => undefined);
    if (r) setHits(r.hits);
  };

  const run = async (force: boolean) => {
    const db = getDb();
    const [profile, input, gear, current, list] = await Promise.all([getProfile(db), getInput(db), getGear(db), getCurrentPlan(db), listSpots(db)]);
    const base = { input, profile, gear, spots: new Map(list.map((x) => [x.id, x])) };
    setS({ ...base, plan: current, busy: true });
    if (!force && !planIsStale(current, input)) {
      setS({ ...base, plan: current, busy: false });
      void extras(current);
      return;
    }
    try {
      const here = input.startPointId === 'here' ? await currentPosition() : undefined;
      const plan = await computePlan(db, { force, ...(here ? { here } : {}) });
      setS({ ...base, plan, busy: false });
      void extras(plan);
    } catch (e) {
      const error = e instanceof NoStartPointError ? t('weekend.noStart') : e instanceof Error ? e.message : String(e);
      setS({ ...base, plan: current, busy: false, error });
    }
  };

  useEffect(() => {
    void run(refresh);
  }, []);

  // After a failed load try again by itself: back online, back in the app, or after a minute (the weather service
  // limits requests per minute).
  const failed = !!s.plan?.weather?.error && !s.busy;
  useEffect(() => {
    if (!failed) return;
    const again = () => {
      if (document.visibilityState === 'visible') void run(false);
    };
    const timer = setTimeout(again, RETRY_MS);
    window.addEventListener('online', again);
    document.addEventListener('visibilitychange', again);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('online', again);
      document.removeEventListener('visibilitychange', again);
    };
  }, [failed]);

  const { plan, input, profile, gear } = s;
  const spots = s.spots ?? NO_SPOTS;
  const result = plan?.result;
  const now = new Date();
  const chosen = plan?.chosen && !isOver(plan.chosen, zurichToday(now), zurichMinutes(now, zurichToday(now))) ? plan.chosen : undefined;
  // What is suggested anyway needs no alert.
  const planned = new Set([...(result?.suggestions ?? []), ...(chosen ? [chosen] : [])].flatMap((x) => x.shoots.map((sh) => `${sh.spotId}|${sh.date}`)));
  // «new» only says something once some spots have been shot.
  const markNew = [...spots.values()].some((x) => (x.shotCount ?? 0) > 0);
  const days = currentWeekend();
  const noGear = gear && gear.bodies.length === 0;
  const startName = input?.startPointId === 'here' ? t('settings.here') : (profile?.startPoints.find((p) => p.id === input?.startPointId)?.name ?? '');
  const lead = result
    ? `${t(result.planB ? 'weekend.count' : 'weekend.countNoB', { n: result.suggestions.length })}${plan ? ` · ${updatedLabel(plan.createdAt)}` : ''}`
    : undefined;

  return (
    <>
      <PageHead overline={t('weekend.overline', { dates: weekendDates(days) })} title={t('weekend.title')} lead={lead} />

      {input && (
        <button type="button" className="settings-line" onClick={() => navigate('settings')}>
          <span className="settings-chips" aria-label={settingsLine(input, startName, days)}>
            {DAY_KEYS.filter((k) => days[k]).map((k) => (
              <span key={k} className="chip" aria-hidden="true">
                <strong>{dayShort(k)}</strong>
                {input.windows[k].length > 0 ? (
                  LIGHT_WINDOWS.filter((w) => input.windows[k].includes(w)).map((w) => <MiniIcon key={w} name={WINDOW_ICON[w]} title={windowName(w)} />)
                ) : (
                  <span className="muted">–</span>
                )}
              </span>
            ))}
            <span className="chip" aria-hidden="true">
              <MiniIcon name={input.travelMode === 'transit' ? 'train' : 'car'} title={modeName(input.travelMode)} />
              {t('common.hours', { n: input.maxTravelHours })}
            </span>
            <span className="chip" aria-hidden="true">
              <MiniIcon name="pin" />
              {startName}
            </span>
            {input.allowOvernight && (
              <span className="chip" aria-hidden="true">
                <MiniIcon name="bed" />
              </span>
            )}
          </span>
          <span className="settings-edit">{t('weekend.change')}</span>
        </button>
      )}

      {profile && <AuroraAlert days={days} profile={profile} {...(input?.startPointId ? { startPointId: input.startPointId } : {})} />}
      {noGear && (
        <Notice tone="warn">
          <button type="button" className="link-quiet" onClick={() => navigate('gear')}>
            {t('gear.empty')}
          </button>
        </Notice>
      )}
      {s.error && <Notice tone="warn">{s.error}</Notice>}
      {plan?.weather?.error && !s.busy && (
        <Notice tone="warn">
          {t(plan.weather.fromStaleCache ? 'weekend.weatherStale' : 'weekend.weatherError', { error: plan.weather.error })}
          <br />
          <button type="button" className="link-quiet" onClick={() => void run(false)}>
            {t('weekend.retry')}
          </button>
        </Notice>
      )}
      {s.busy && <span className="small muted" role="status">{t('weekend.computing')}</span>}

      {plan && chosen && <PlanCard plan={plan} chosen={chosen} spots={spots} checking={checking} />}
      <RadarList hits={hits.filter((h) => !planned.has(`${h.spotId}|${h.date}`))} />

      {result && chosen && (
        <details className="others">
          <summary>{t('weekend.others')}</summary>
          <div className="sg-rows">
            {[...result.suggestions, ...(result.planB ? [result.planB] : [])]
              .filter((x) => x.id !== chosen.id)
              .map((x) => (
                <SuggestionRow key={x.id} s={x} spots={spots} {...(x === result.planB ? { note: t('weekend.planB') } : {})} />
              ))}
          </div>
        </details>
      )}
      {result && !chosen && (
        <>
          {result.suggestions.map((x, i) => (
            <SuggestionCard key={x.id} s={x} spots={spots} n={i + 1} markNew={markNew} />
          ))}
          {result.planB && (
            <div className="stack-sm">
              <span className="info-head">
                {t('weekend.planB')} · {t('weekend.planBHint')}
              </span>
              <SuggestionRow s={result.planB} spots={spots} />
            </div>
          )}
        </>
      )}

      {result && result.suggestions.length === 0 && !s.busy && (
        <Notice>
          <strong>{t('weekend.none')}</strong>
          <br />
          {t('weekend.noneHint', { reasons: exclusionSummary(result.excluded) || '–' })}
        </Notice>
      )}

      {(days.sat ?? days.sun) && <SeasonLine date={(days.sat ?? days.sun) as string} />}
      {plan?.fog && plan.fog.length > 0 && <FogLine fog={plan.fog} days={days} />}

      <button type="button" className="btn" disabled={s.busy} onClick={() => void run(true)}>
        <MiniIcon name="refresh" size={18} /> {t('weekend.refresh')}
      </button>
    </>
  );
}
