// «In season» on the weekend screen: what is on now, and what starts soon.

import { comingUp, inSeason } from '../../engine/season';
import type { IsoDate } from '../../engine/types';
import { t } from '../../i18n';
import { shortDate } from '../format';

const label = (id: string) => (id.startsWith('meteor:') ? t(`meteor.${id.slice(7)}`) : t(`season.${id}`));

export function SeasonLine({ date }: { date: IsoDate }) {
  const now = inSeason(date);
  const soon = comingUp(date).slice(0, 2);
  if (now.length === 0 && soon.length === 0) return null;
  return (
    <div className="season-line">
      {now.length > 0 && (
        <span className="small">
          <strong>{t('season.title')}:</strong> {now.map((i) => label(i.id)).join(' · ')}
        </span>
      )}
      {soon.length > 0 && (
        <span className="small muted">
          {t('season.soon')}: {soon.map((i) => t('season.from', { item: label(i.id), date: shortDate(i.start) })).join(' · ')}
        </span>
      )}
    </div>
  );
}
