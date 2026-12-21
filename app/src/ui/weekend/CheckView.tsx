// Evening check (morning check on the day): does the chosen plan still hold with the newest forecast? Shows what
// changed and offers the best alternative.

import { useEffect, useState } from 'react';
import { latestCheck, runCheck, type CheckOutcome } from '../../data/check';
import { getDb } from '../../data/db';
import { choose, getCurrentPlan } from '../../data/planner';
import { listSpots } from '../../data/repositories';
import type { ShootCheck } from '../../engine/check';
import type { Spot, Suggestion } from '../../engine/types';
import { t, tx, useLanguage } from '../../i18n';
import { Notice, PageHead, RatingBadge, Section, showToast } from '../components';
import { changeIcon, changeLabel, changeValues, clock, dayName, rating, spotName, suggestionTitle, windowName } from '../format';
import { MiniIcon } from '../miniIcons';
import { navigate } from '../router';
import { SuggestionCard } from './SuggestionCard';

/** A check younger than this is shown as it is; older ones are repeated on opening. */
const FRESH_MINUTES = 10;

function ThenNow({ c, name }: { c: ShootCheck; name: string }) {
  return (
    <Section title={`${name} · ${dayName(new Date(`${c.date}T12:00:00Z`).getUTCDay() === 6 ? 'sat' : 'sun')}, ${windowName(c.window, true)}`}>
      <table className="then-now">
        <thead>
          <tr>
            <th />
            <th>{t('check.then')}</th>
            <th>{t('check.now')}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">{t('check.conditions')}</th>
            <td>
              <RatingBadge rating={rating(c.before)} />
            </td>
            <td>{c.after === undefined ? '–' : c.after >= 40 ? <RatingBadge rating={rating(c.after)} /> : <strong className="accent">{t('check.poor')}</strong>}</td>
          </tr>
          {c.changes.map((x) => {
            const [from, to] = changeValues(x);
            return (
              <tr key={x.fact}>
                <th scope="row">
                  <span className="icon-line">
                    <MiniIcon name={changeIcon(x)} /> {changeLabel(x)}
                  </span>
                </th>
                <td className="muted">{from}</td>
                <td>
                  <strong>{to}</strong>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {c.changes.length === 0 && c.after !== undefined && <span className="small muted">{t('check.unchanged')}</span>}
    </Section>
  );
}

export function CheckView() {
  useLanguage();
  const [o, setO] = useState<CheckOutcome>();
  const [spots, setSpots] = useState<ReadonlyMap<string, Spot>>(new Map());
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string>();

  const run = async (force: boolean) => {
    setBusy(true);
    setError(undefined);
    const db = getDb();
    try {
      const [plan, list] = await Promise.all([getCurrentPlan(db), listSpots(db)]);
      setSpots(new Map(list.map((s) => [s.id, s])));
      const last = latestCheck(plan);
      if (!force && plan?.chosen && last && Date.now() - Date.parse(last.at) < FRESH_MINUTES * 60000) setO({ status: 'checked', plan, chosen: plan.chosen, check: last });
      else setO(await runCheck(db, { force }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    void run(false);
  }, []);

  const kind = o?.status === 'checked' ? o.check.kind : 'evening';
  const head = (
    <>
      <button type="button" className="back-link" onClick={() => navigate('weekend')}>
        ‹ {t('weekend.title')}
      </button>
      <PageHead overline={t(`check.kind.${kind}`)} title={t('check.title')} {...(o?.status === 'checked' ? { lead: `${suggestionTitle(o.chosen)} · ${t('check.at', { time: clock(o.check.at) })}` } : {})} />
    </>
  );
  if (busy && !o) {
    return (
      <>
        {head}
        <span className="small muted" role="status">
          {t('check.running')}
        </span>
      </>
    );
  }
  if (error || !o) return (<>{head}<Notice tone="warn">{error}</Notice></>);
  if (o.status !== 'checked') {
    return (
      <>
        {head}
        <Notice>{t(o.status === 'over' ? 'check.over' : 'check.noPlan')}</Notice>
        <button type="button" className="btn btn-dark" onClick={() => navigate('weekend')}>
          {t('check.toSuggestions')}
        </button>
      </>
    );
  }

  const { result } = o.check;
  const name = (id: string) => {
    const s = spots.get(id);
    return s ? spotName(s) : id;
  };
  const adopt = (s: Suggestion) =>
    void choose(getDb(), o.plan.weekend, s).then(() => {
      showToast(t('check.adopted'));
      navigate('weekend');
    });
  const again = (
    <button type="button" className="btn" disabled={busy} onClick={() => void run(true)}>
      <MiniIcon name="refresh" size={18} /> {busy ? t('check.running') : t('check.again')}
    </button>
  );
  if (result.status === 'unknown') {
    return (
      <>
        {head}
        <Notice tone="warn">
          <strong>{t('check.unknown')}</strong>
          <br />
          {t('check.unknownHint')}
        </Notice>
        {again}
      </>
    );
  }

  return (
    <>
      {head}
      <h2 className={`verdict verdict-${result.status}`}>
        <MiniIcon name={result.status === 'holds' ? 'check' : 'warn'} size={26} />
        {t(result.status === 'holds' ? 'check.holds' : 'check.switch')}
      </h2>
      {result.status === 'switch' && result.reason && <span>{tx(result.reason)}</span>}
      {result.shoots.map((c) => (
        <ThenNow key={`${c.spotId}${c.date}${c.window}`} c={c} name={name(c.spotId)} />
      ))}
      {result.status === 'switch' &&
        (result.alternative ? (
          <Section title={t('check.better')}>
            <SuggestionCard s={result.alternative} spots={spots} linked={false} />
            <button type="button" className="btn btn-primary btn-block" onClick={() => result.alternative && adopt(result.alternative)}>
              {t('check.adopt')}
            </button>
          </Section>
        ) : (
          <Notice>{t('check.noAlternative')}</Notice>
        ))}
      <div className="stack-sm">
        {(result.status === 'holds' || !result.alternative) && (
          <button type="button" className="btn btn-dark" onClick={() => navigate('shoot', { id: o.chosen.id })}>
            {t('plan.open')}
          </button>
        )}
        {again}
      </div>
    </>
  );
}
