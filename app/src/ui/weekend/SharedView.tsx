// A plan someone shared by link (read-only). Nothing is stored unless you add the spot.

import { useEffect, useState } from 'react';
import { getDb } from '../../data/db';
import { newId, saveSpot, updateSpot } from '../../data/repositories';
import { SEED_SPOTS } from '../../data/seed';
import { decodePlan, planFromHash, spotFromShared, type SharedPlan, type SharedShoot } from '../../data/share';
import type { Spot } from '../../engine/types';
import { haversineKm, weekday } from '../../engine/util';
import { t, tx, useLanguage } from '../../i18n';
import { Notice, PageHead, RatingBadge, Section, showToast } from '../components';
import { FactChips } from '../FactChips';
import { dayName, dayShort, fmtTime, genreName, rating, shortDate, spotName, updatedLabel, windowName } from '../format';
import { googleMapsUrl, swisstopoUrl } from '../geo';
import { MiniIcon, WINDOW_ICON } from '../miniIcons';
import { navigate } from '../router';
import { SpotPicture } from '../scene/SpotPicture';
import { cardReasons } from './SuggestionCard';

const day = (date: string) => (weekday(date) === 0 ? 'sun' : 'sat') as 'sat' | 'sun';

/** The same place in our own start list (id and position must match). */
const known = (s: SharedShoot): Spot | undefined => SEED_SPOTS.find((x) => x.id === s.id && haversineKm(x.point, s) < 1);

export function SharedView() {
  useLanguage();
  const [p, setP] = useState<SharedPlan | 'loading' | undefined>('loading');
  useEffect(() => {
    const read = () => void decodePlan(planFromHash(window.location.hash)).then(setP);
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);

  if (p === 'loading') return null;
  const first = p?.shoots[0];
  if (!p || !first) {
    return (
      <>
        <PageHead overline={t('shared.overline')} title={t('shared.broken')} />
        <Notice tone="warn">{t('shared.brokenHint')}</Notice>
        <button type="button" className="btn btn-dark" onClick={() => navigate('weekend')}>
          {t('shared.toApp')}
        </button>
      </>
    );
  }

  const add = (s: SharedShoot) => {
    const mine = known(s);
    const spot = mine ?? spotFromShared(s, newId('own'));
    void (mine ? updateSpot(getDb(), mine.id, { favorite: true }) : saveSpot(getDb(), spot)).then(() => {
      showToast(t('shared.added'));
      navigate('spot', { id: spot.id });
    });
  };
  const spots = new Map<string, Spot>();
  p.shoots.forEach((s, i) => {
    const mine = known(s);
    if (mine) spots.set(`shared-${i}`, mine);
  });
  const over = Date.parse(`${p.shoots[p.shoots.length - 1]?.date}T23:59:00Z`) < Date.now();

  return (
    <>
      <PageHead overline={t('shared.overline')} title={p.shoots.map(spotName).join(' + ')} lead={p.shoots.map((s) => `${dayName(day(s.date))} ${shortDate(s.date)}, ${windowName(s.window, true)}`).join(' + ')} />
      {over && <Notice>{t('shared.over')}</Notice>}
      {p.shoots.map((s, i) => {
        const target = s.parking ?? s;
        return (
          <div key={i} className="card sg-card">
            <SpotPicture shoots={[{ spotId: `shared-${i}`, genre: s.genre, window: s.window, facts: s.facts, reasons: s.reasons }]} spots={spots}>
              <span className="hero-chip hero-day">
                <MiniIcon name={WINDOW_ICON[s.window]} size={16} />
                {dayShort(day(s.date))} {shortDate(s.date)}
              </span>
              <span className="hero-chip hero-rating">
                <RatingBadge rating={rating(s.score)} />
              </span>
            </SpotPicture>
            <span className="card-body">
              <span className="card-name">{spotName(s)}</span>
              <span className="card-kind">
                {genreName(s.genre)} · {windowName(s.window)} · {s.ele} m{s.walk > 0 ? ` · ${t('shoot.walk', { min: s.walk })}` : ''}
              </span>
              <FactChips facts={s.facts} genre={s.genre} />
              <span className="card-text">{cardReasons({ conditions: s }, 3).map(tx).join(' ')}</span>
            </span>
            <div className="card-actions">
              <button type="button" className="btn btn-dark grow" onClick={() => add(s)}>
                <MiniIcon name="star" size={18} /> {t('shared.add')}
              </button>
              <a className="btn btn-icon" href={swisstopoUrl(s)} target="_blank" rel="noreferrer" aria-label="swisstopo" title="swisstopo">
                <MiniIcon name="map" size={20} />
              </a>
              <a className="btn btn-icon" href={googleMapsUrl(target)} target="_blank" rel="noreferrer" aria-label={t('shoot.navigation')} title={t('shoot.navigation')}>
                <MiniIcon name="navigate" size={20} />
              </a>
            </div>
          </div>
        );
      })}
      {p.schedule.length > 0 && (
        <Section title={t('shoot.schedule')} aside={t('shared.schedule')}>
          <ol className="schedule">
            {p.schedule.map((i, k) => (
              <li key={k}>
                <strong className="sched-time">
                  {p.shoots.length > 1 && i.day ? `${dayShort(i.day)} ` : ''}
                  {fmtTime(i.time)}
                </strong>
                <span>{tx(i.text)}</span>
              </li>
            ))}
          </ol>
        </Section>
      )}
      <span className="small muted">{t('shared.forecast', { when: updatedLabel(p.at) })}</span>
      <button type="button" className="btn" onClick={() => navigate('weekend')}>
        {t('shared.toApp')}
      </button>
    </>
  );
}
