// Spot radar on the weekend screen: something exceptional at a watchlist spot in the next days. One line per spot
// with a symbol for the event; three at first, the rest on tap.

import { useState } from 'react';
import type { RadarHit } from '../../engine/radar';
import { t, tx } from '../../i18n';
import { shortDate, spotName, weekdayShort, windowName } from '../format';
import { MiniIcon, type MiniIconName } from '../miniIcons';
import { navigate } from '../router';

const SHOWN = 3;

/** Event → symbol and short name; anything else is «outstanding light». */
const EVENT: Record<string, { icon: MiniIconName; key: string }> = {
  'r.auroraVisible': { icon: 'aurora', key: 'radar.aurora' },
  'r.auroraPhoto': { icon: 'aurora', key: 'radar.aurora' },
  'r.sunRiseBehind': { icon: 'mountain', key: 'radar.behind' },
  'r.sunSetBehind': { icon: 'mountain', key: 'radar.behind' },
  'r.moonRiseBehind': { icon: 'moon', key: 'radar.behind' },
  'r.moonSetBehind': { icon: 'moon', key: 'radar.behind' },
  'r.rainbow': { icon: 'rainbow', key: 'radar.rainbow' },
  'r.fogSeaTop': { icon: 'fogTop', key: 'radar.fogSea' },
  'r.fogSea': { icon: 'fogTop', key: 'radar.fogSea' },
  'r.clearing': { icon: 'sun', key: 'radar.clearing' },
};

export function RadarList({ hits }: { hits: readonly RadarHit[] }) {
  const [all, setAll] = useState(false);
  if (hits.length === 0) return null;
  const shown = all ? hits : hits.slice(0, SHOWN);
  return (
    <section className="radar" aria-label={t('radar.title')}>
      <span className="info-head icon-line">
        <MiniIcon name="radar" size={15} /> {t('radar.title')}
      </span>
      {shown.map((h) => {
        const e = EVENT[h.headline.key] ?? { icon: 'sun' as const, key: 'radar.light' };
        return (
          <button key={`${h.spotId}${h.date}${h.window}`} type="button" className="radar-item" title={tx(h.headline)} onClick={() => navigate('spot', { id: h.spotId })}>
            <MiniIcon name={e.icon} size={22} />
            <span className="row-text">
              <span className="row-title">
                {spotName(h)} <span className="radar-event">· {t(e.key)}</span>
              </span>
              <span className="row-facts">
                {weekdayShort(h.date)} {shortDate(h.date)} · {windowName(h.window)}
              </span>
            </span>
            <span className="row-arrow" aria-hidden="true">
              ›
            </span>
          </button>
        );
      })}
      {hits.length > shown.length && (
        <button type="button" className="link-quiet radar-more" onClick={() => setAll(true)}>
          {t('radar.more', { n: hits.length - shown.length })}
        </button>
      )}
    </section>
  );
}
