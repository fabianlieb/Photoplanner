// Home: the weekend's suggestions. Recomputes when the plan is stale (older than 3 h or settings changed).

import { useEffect, useState } from 'react';
import type { WeekendPlan } from '../../data/db';
import { getDb } from '../../data/db';
import { NoStartPointError, computePlan, currentWeekend, getCurrentPlan, planIsStale } from '../../data/planner';
import { getGear, getInput, getProfile } from '../../data/repositories';
import type { Gear, Profile, WeekendInput } from '../../engine/types';
import { DAY_KEYS, LIGHT_WINDOWS } from '../../engine/types';
import { t, useLanguage } from '../../i18n';
import { Notice, PageHead } from '../components';
import { dayShort, exclusionSummary, modeName, settingsLine, updatedLabel, weekendDates, windowName } from '../format';
import { MiniIcon, WINDOW_ICON } from '../miniIcons';
import { currentPosition } from '../location';
import { navigate } from '../router';
import { AuroraAlert } from './AuroraAlert';
import { FogLine } from './FogLine';
import { SeasonLine } from './SeasonLine';
import { SuggestionCard } from './SuggestionCard';

interface State {
  plan?: WeekendPlan;
  input?: WeekendInput;
  profile?: Profile;
  gear?: Gear;
  busy: boolean;
  error?: string;
}

export function WeekendView({ refresh }: { refresh: boolean }) {
  useLanguage();
  const [s, setS] = useState<State>({ busy: true });

  const run = async (force: boolean) => {
    const db = getDb();
    const [profile, input, gear, current] = await Promise.all([getProfile(db), getInput(db), getGear(db), getCurrentPlan(db)]);
    setS({ plan: current, input, profile, gear, busy: true });
    if (!force && !planIsStale(current, input)) {
      setS({ plan: current, input, profile, gear, busy: false });
      return;
    }
    try {
      const here = input.startPointId === 'here' ? await currentPosition() : undefined;
      const plan = await computePlan(db, { force, ...(here ? { here } : {}) });
      setS({ plan, input, profile, gear, busy: false });
    } catch (e) {
      const error = e instanceof NoStartPointError ? t('weekend.noStart') : e instanceof Error ? e.message : String(e);
      setS({ plan: current, input, profile, gear, busy: false, error });
    }
  };

  useEffect(() => {
    void run(refresh);
  }, []);

  const { plan, input, profile, gear } = s;
  const days = currentWeekend();
  const result = plan?.result;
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
      {(days.sat ?? days.sun) && <SeasonLine date={(days.sat ?? days.sun) as string} />}
      {plan?.fog && plan.fog.length > 0 && <FogLine fog={plan.fog} days={days} />}

      {noGear && (
        <Notice tone="warn">
          <button type="button" className="link-quiet" onClick={() => navigate('gear')}>
            {t('gear.empty')}
          </button>
        </Notice>
      )}
      {s.error && <Notice tone="warn">{s.error}</Notice>}
      {plan?.weather?.error && <Notice tone="warn">{t(plan.weather.fromStaleCache ? 'weekend.weatherStale' : 'weekend.weatherError', { error: plan.weather.error })}</Notice>}
      {s.busy && <span className="small muted" role="status">{t('weekend.computing')}</span>}

      {plan?.chosen && (
        <div className="stack-sm">
          <span className="section-title">{t('weekend.yourPlan')}</span>
          <SuggestionCard s={plan.chosen} prefix={t('weekend.yourPlan')} variant="chosen" />
        </div>
      )}

      {result?.suggestions.map((sg, i) => <SuggestionCard key={sg.id} s={sg} prefix={String(i + 1)} />)}

      {result?.planB && (
        <div className="stack-sm">
          <SuggestionCard s={result.planB} prefix={t('weekend.planB')} variant="planB" />
          <span className="tiny muted">{t('weekend.planBHint')}</span>
        </div>
      )}

      {result && result.suggestions.length === 0 && !s.busy && (
        <Notice>
          <strong>{t('weekend.none')}</strong>
          <br />
          {t('weekend.noneHint', { reasons: exclusionSummary(result.excluded) || '–' })}
        </Notice>
      )}

      <button type="button" className="btn" disabled={s.busy} onClick={() => void run(true)}>
        {t('weekend.refresh')}
      </button>
    </>
  );
}
