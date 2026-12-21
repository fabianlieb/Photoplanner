// «Sunday morning: fog top ~950 m · above: Hörnli, Rigi · inside: Uetliberg» on the weekend screen.

import type { FogOutlook } from '../../engine/fogSea';
import type { DayKey, IsoDate } from '../../engine/types';
import { t } from '../../i18n';
import { dayName, shortDate, spotName } from '../format';
import { MiniIcon } from '../miniIcons';

const names = (list: FogOutlook['above']) => list.slice(0, 3).map((s) => spotName(s).split(',')[0]).join(', ') + (list.length > 3 ? ' …' : '');

export function FogLine({ fog, days }: { fog: FogOutlook[]; days: Partial<Record<DayKey, IsoDate>> }) {
  const day = (d: IsoDate) => {
    const k = (Object.keys(days) as DayKey[]).find((x) => days[x] === d);
    return k ? dayName(k) : shortDate(d);
  };
  return (
    <div className="info-strip">
      {fog.map((f) => (
        <span key={f.date} className="small icon-line">
          <MiniIcon name="fogTop" size={18} />
          <span>
            <strong>{t('fogTop.line', { day: day(f.date), top: f.topMax ? `${f.top}–${f.topMax}` : f.top })}</strong>
            {f.above.length > 0 && (
              <>
                <br />
                {t('fogTop.above', { spots: names(f.above) })}
              </>
            )}
            {f.inside.length > 0 && (
              <>
                <br />
                <span className="muted">{t('fogTop.inside', { spots: names(f.inside) })}</span>
              </>
            )}
          </span>
        </span>
      ))}
    </div>
  );
}
