// «Spots to discover» under Spots → Discover new: the curated open-data set (best viewpoints, most photographed
// places, reserves, protected towns, …) near the start point, filtered by genre. Adding one makes it an own spot
// on the watchlist and opens it for checking the walk and the light windows.

import { useEffect, useState } from 'react';
import { estimateDarkness } from '../../data/darkness';
import { getDb } from '../../data/db';
import { discoverToSpot, loadDiscover, matchesGenre, newDiscover, type DiscoverItem } from '../../data/discover';
import { saveSpot } from '../../data/repositories';
import { estimateMinutes } from '../../engine/travel';
import type { Genre, Spot, StartPoint, TravelMode } from '../../engine/types';
import { t } from '../../i18n';
import { Section } from '../components';
import { discoverMeta, discoverName, genreName, sightingsLine } from '../format';
import { GenreIcon } from '../icons';
import { navigate } from '../router';

const PAGE = 20;

export function addDiscovered(v: DiscoverItem): void {
  const reserve = v.kind === 'bird_reserve' || v.kind === 'game_reserve';
  const note = `${t('spot.discoverNote', { kind: t(`kind.${v.kind}`) })}${reserve ? ` ${t('spot.reserveNote')}` : ''}`;
  const spot = { ...discoverToSpot(v, note), name: v.name || t(`kind.${v.kind}`) };
  void saveSpot(getDb(), spot).then(() => navigate('spot', { id: spot.id }));
}

export function DiscoverList({ spots, start, mode, filter }: { spots: Spot[]; start: StartPoint; mode: TravelMode; filter: Genre | 'all' }) {
  const [all, setAll] = useState<DiscoverItem[]>();
  const [shown, setShown] = useState(PAGE);

  useEffect(() => {
    void loadDiscover().then((d) => setAll(d.items));
  }, []);

  const list = all ? newDiscover(all, spots, start).filter((v) => matchesGenre(v, filter)) : [];
  return (
    <Section title={t('spots.osmTitle')} aside={t('spots.osmCount', { n: list.length })}>
      <span className="small muted">{t('spots.osmHint')}</span>
      {!all && <span className="small muted">{t('common.loading')}</span>}
      <div className="list">
        {list.slice(0, shown).map((v) => {
          const name = discoverName(v);
          const extra = [
            `${v.ele} m`,
            t('spots.travel', { min: estimateMinutes(start, v, mode) }),
            v.genre === 'landscape' ? t('spots.bortle', { b: estimateDarkness(v).bortle }) : undefined,
          ].filter(Boolean);
          return (
            <div key={v.id} className="list-item">
              <span className="discover-symbol" aria-hidden="true">
                <GenreIcon genre={v.genre} size={18} />
              </span>
              <span className="list-main">
                <span className="name">
                  {name}
                  {v.popular && <span className="tag discover-tag">{t('discover.popular')}</span>}
                </span>
                <span className="meta">
                  {genreName(v.genre)} · {discoverMeta(v)}
                </span>
                {v.sightings?.length ? <span className="meta">{sightingsLine(v.sightings)}</span> : null}
                <span className="meta">{extra.join(' · ')}</span>
              </span>
              <button type="button" className="btn" aria-label={t('pick.addName', { name })} onClick={() => addDiscovered(v)}>
                {t('common.add')}
              </button>
            </div>
          );
        })}
      </div>
      {list.length > shown && (
        <button type="button" className="btn" onClick={() => setShown(shown + PAGE)}>
          {t('spots.osmMore')}
        </button>
      )}
      <span className="tiny muted">{t('spots.osmAttribution')}</span>
    </Section>
  );
}
