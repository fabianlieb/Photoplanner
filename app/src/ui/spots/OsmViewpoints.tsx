// «Discover new»: OpenStreetMap viewpoints near the start point that are not yet spots. Adding one makes it an own
// spot (on the watchlist) and opens it for checking the walk and light windows.

import { useEffect, useState } from 'react';
import { estimateDarkness } from '../../data/darkness';
import { getDb } from '../../data/db';
import { saveSpot } from '../../data/repositories';
import { loadViewpoints, newViewpoints, viewpointToSpot, type Viewpoint } from '../../data/viewpoints';
import { estimateMinutes } from '../../engine/travel';
import type { Spot, StartPoint, TravelMode } from '../../engine/types';
import { t } from '../../i18n';
import { Section } from '../components';
import { navigate } from '../router';

const PAGE = 20;

/** `darkOnly`: only viewpoints under a dark sky (Bortle 4 or better), for the Astro filter. */
export function OsmViewpoints({ spots, start, mode, darkOnly = false }: { spots: Spot[]; start: StartPoint; mode: TravelMode; darkOnly?: boolean }) {
  const [all, setAll] = useState<Viewpoint[]>();
  const [shown, setShown] = useState(PAGE);

  useEffect(() => {
    void loadViewpoints().then(setAll);
  }, []);

  const add = (v: Viewpoint) => {
    const spot = viewpointToSpot(v, t('spot.osmNote'));
    void saveSpot(getDb(), spot).then(() => navigate('spot', { id: spot.id }));
  };

  const list = all ? newViewpoints(all, spots, start).filter((v) => !darkOnly || estimateDarkness(v).bortle <= 4) : [];
  return (
    <Section title={t('spots.osmTitle')} aside={t('spots.osmCount', { n: list.length })}>
      <span className="small muted">{t('spots.osmHint')}</span>
      {!all && <span className="small muted">{t('common.loading')}</span>}
      <div className="list">
        {list.slice(0, shown).map((v) => {
          const dark = estimateDarkness(v).bortle;
          return (
            <div key={v.id} className="list-item">
              <span className="list-main">
                <span className="name">{v.name}</span>
                <span className="meta">
                  {[`${v.ele} m`, t('spots.travel', { min: estimateMinutes(start, v, mode) }), t('spots.bortle', { b: dark })].join(' · ')}
                </span>
              </span>
              <button type="button" className="btn" aria-label={t('pick.addName', { name: v.name })} onClick={() => add(v)}>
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
