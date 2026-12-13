// «In season» on the weekend screen as symbols: what is on now, and what starts soon.

import { comingUp, inSeason } from '../../engine/season';
import type { IsoDate } from '../../engine/types';
import { t } from '../../i18n';
import { shortDate } from '../format';
import { MiniIcon, seasonIcon } from '../miniIcons';

const label = (id: string) => (id.startsWith('meteor:') ? t(`meteor.${id.slice(7)}`) : t(`season.${id}`));

export function SeasonLine({ date }: { date: IsoDate }) {
  const now = inSeason(date);
  const soon = comingUp(date).slice(0, 2);
  if (now.length === 0 && soon.length === 0) return null;
  return (
    <div className="info-strip">
      <span className="info-head">{t('season.title')}</span>
      <span className="icon-chips">
        {now.map((i) => (
          <span key={i.id} className="chip">
            <MiniIcon name={seasonIcon(i.id)} />
            {label(i.id)}
          </span>
        ))}
        {soon.map((i) => (
          <span key={i.id} className="chip muted">
            <MiniIcon name={seasonIcon(i.id)} />
            {t('season.from', { item: label(i.id), date: shortDate(i.start) })}
          </span>
        ))}
      </span>
    </div>
  );
}
