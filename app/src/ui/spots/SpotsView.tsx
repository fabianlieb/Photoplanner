// Spots in three lists: «My spots» (own, starred, shot), «Picked» (the hand-checked start list) and «Explore» (open
// data). Genre filter; add a place from a link – a shared plan's link opens the plan.

import { useEffect, useState } from 'react';
import { getDb } from '../../data/db';
import { getInput, getProfile, listSpots, newId, saveSpot, updateSpot } from '../../data/repositories';
import { resolveStartPoint } from '../../data/planner';
import { runRadar } from '../../data/radar';
import { planFromHash } from '../../data/share';
import type { RadarHit } from '../../engine/radar';
import { primaryGenre } from '../../engine/spots';
import { attachRoutedTravel } from '../../data/routing';
import { travelFor } from '../../engine/travel';
import type { Genre, Spot, StartPoint, TravelMode } from '../../engine/types';
import { t, useLanguage } from '../../i18n';
import { Choice, PageHead } from '../components';
import { genreName, spotName } from '../format';
import { parseCoordinatesOrLink } from '../geo';
import { GenreIcon } from '../icons';
import { GenreFilter } from '../GenreFilter';
import { navigate, openShared } from '../router';
import { RadarList } from '../weekend/RadarList';
import { DiscoverList } from './DiscoverList';

export type SpotsTab = 'mine' | 'picked' | 'discover';

export function SpotsView({ tab }: { tab: SpotsTab }) {
  useLanguage();
  const [spots, setSpots] = useState<Spot[]>();
  const [start, setStart] = useState<{ sp?: StartPoint; mode: TravelMode }>({ mode: 'car' });
  const [filter, setFilter] = useState<Genre | 'all'>('all');
  const [link, setLink] = useState('');
  const [linkError, setLinkError] = useState(false);
  const [hits, setHits] = useState<RadarHit[]>([]);

  useEffect(() => {
    const db = getDb();
    void Promise.all([listSpots(db), getProfile(db), getInput(db)]).then(async ([s, p, i]) => {
      const sp = resolveStartPoint(i, p.startPoints);
      setStart({ ...(sp ? { sp } : {}), mode: i.travelMode });
      // Real travel times where already known (cache only, no requests).
      setSpots(sp ? await attachRoutedTravel(db, s, sp, i.travelMode) : s);
    });
  }, []);

  useEffect(() => {
    if (tab === 'mine') void runRadar(getDb()).then((r) => setHits(r.hits)).catch(() => undefined);
  }, [tab]);

  if (!spots) return null;

  const toggleStar = (s: Spot) => {
    const favorite = !s.favorite;
    void updateSpot(getDb(), s.id, { favorite });
    setSpots(spots.map((x) => (x.id === s.id ? { ...x, favorite } : x)));
  };

  const add = () => {
    const shared = planFromHash(link);
    if (shared) {
      openShared(shared);
      return;
    }
    const p = parseCoordinatesOrLink(link);
    if (!p) {
      setLinkError(true);
      return;
    }
    const spot: Spot = {
      id: newId('own'),
      name: t('spot.ownSpot'),
      point: { lat: p.lat, lon: p.lon, elevation: 500 },
      walkMinutes: 0,
      genres: { landscape: { windows: ['sunrise', 'sunset'] } },
      own: true,
      favorite: true,
    };
    void saveSpot(getDb(), spot).then(() => navigate('spot', { id: spot.id }));
  };

  const list = spots
    .filter((s) => (tab === 'mine' ? s.own || s.favorite || (s.shotCount ?? 0) > 0 : !s.own))
    .filter((s) => filter === 'all' || s.genres[filter])
    .map((s) => ({ s, travel: start.sp ? travelFor(s, start.sp, start.mode) : undefined }))
    .sort((a, b) => (a.travel?.minutes ?? 0) - (b.travel?.minutes ?? 0));

  return (
    <>
      <PageHead title={t('spots.title')} />
      <Choice
        label={t('spots.title')}
        value={tab}
        onChange={(v) => navigate('spots', { tab: v }, true)}
        options={[
          { value: 'mine', label: t('spots.mine') },
          { value: 'picked', label: t('spots.picked') },
          { value: 'discover', label: t('spots.explore') },
        ]}
      />

      {tab === 'mine' && (
      <div className="field">
        <label htmlFor="spot-link">{t('spots.add')}</label>
        <div className="row">
          <input
            id="spot-link"
            className="input grow"
            value={link}
            placeholder={t('spots.addPlaceholder')}
            aria-invalid={linkError ? 'true' : undefined}
            onChange={(e) => {
              setLink(e.target.value);
              setLinkError(false);
            }}
          />
          <button type="button" className="btn btn-dark" onClick={add}>
            {t('spots.addButton')}
          </button>
        </div>
        {linkError && <span className="error">{t('spots.badLink')}</span>}
      </div>
      )}

      {tab === 'mine' && <RadarList hits={hits} />}

      <GenreFilter value={filter} onChange={setFilter} />

      {tab === 'picked' && <span className="small muted">{t('spots.pickedHint', { n: list.length })}</span>}
      {tab === 'mine' && list.length === 0 && <span className="small muted">{t('spots.emptyMine')}</span>}

      <div className="list">
        {tab !== 'discover' && list.map(({ s, travel }) => {
          const genres = (Object.keys(s.genres) as Genre[]).map(genreName).join(', ');
          const highlights = (s.highlights ?? []).slice(0, 2).map((h) => t(`highlight.${h}`)).join(', ');
          return (
            <div key={s.id} className="list-item">
              <span className="discover-symbol own-symbol" aria-hidden="true">
                <GenreIcon genre={primaryGenre(s) ?? 'landscape'} size={18} />
              </span>
              <button type="button" className="list-main" onClick={() => navigate('spot', { id: s.id })}>
                <span className="name">{spotName(s)}</span>
                <span className="meta">
                  {genres}
                  {highlights ? ` · ${highlights}` : ''}
                </span>
                <span className="meta">
                  {[s.region, travel && Number.isFinite(travel.minutes) ? t(travel.estimated ? 'spots.travel' : 'spots.travelExact', { min: travel.minutes }) : undefined, (s.shotCount ?? 0) > 0 ? t('spots.shotCount', { n: s.shotCount ?? 0 }) : undefined, s.hidden ? t('spots.hidden') : undefined]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </button>
              <button type="button" className="star-btn" aria-pressed={!!s.favorite} aria-label={t(s.favorite ? 'spots.unwatch' : 'spots.watch', { name: spotName(s) })} onClick={() => toggleStar(s)}>
                {s.favorite ? '★' : '☆'}
              </button>
            </div>
          );
        })}
      </div>
      {tab !== 'discover' && <span className="tiny muted">{t('spots.footer')}</span>}
      {tab === 'discover' && start.sp && <DiscoverList spots={spots} start={start.sp} mode={start.mode} filter={filter} />}
    </>
  );
}
