// «Sunday morning: fog top ~950 m · above: Hörnli, Rigi · inside: Uetliberg» on the weekend screen.

import type { FogOutlook } from '../../engine/fogSea';
import type { DayKey, IsoDate } from '../../engine/types';
import { t } from '../../i18n';
import { dayName, shortDate, spotName } from '../format';

const names = (list: FogOutlook['above']) => list.slice(0, 3).map(spotName).join(', ') + (list.length > 3 ? ' …' : '');

export function FogLine({ fog, days }: { fog: FogOutlook[]; days: Partial<Record<DayKey, IsoDate>> }) {
  const day = (d: IsoDate) => {
    const k = (Object.keys(days) as DayKey[]).find((x) => days[x] === d);
    return k ? dayName(k) : shortDate(d);
  };
  return (
    <div className="season-line">
      {fog.map((f) => (
        <span key={f.date} className="small">
          <strong>{t('fogTop.line', { day: day(f.date), top: f.top })}</strong>
          {f.above.length > 0 && ` · ${t('fogTop.above', { spots: names(f.above) })}`}
          {f.inside.length > 0 && ` · ${t('fogTop.inside', { spots: names(f.inside) })}`}
        </span>
      ))}
    </div>
  );
}
