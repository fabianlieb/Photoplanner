// Aurora alert on the weekend screen: shown when the NOAA Kp forecast reaches the photo level (Kp ≥ 6) during
// the dark hours of Saturday or Sunday night. Clouds are checked per spot in the astro suggestions.

import { useEffect, useState } from 'react';
import { KP_ATTRIBUTION, loadKp } from '../../data/aurora';
import { getDb } from '../../data/db';
import { auroraNight, type AuroraNight, type KpEntry } from '../../engine/aurora';
import type { DayKey, IsoDate, Profile } from '../../engine/types';
import { computeDayWindows } from '../../engine/windows';
import { t } from '../../i18n';
import { Notice } from '../components';
import { dayName } from '../format';
import { MiniIcon } from '../miniIcons';

export function AuroraAlert({ days, profile, startPointId }: { days: Partial<Record<DayKey, IsoDate>>; profile: Profile; startPointId?: string }) {
  const [kp, setKp] = useState<KpEntry[]>([]);
  useEffect(() => {
    void loadKp(getDb()).then(setKp);
  }, []);
  const sp = profile.startPoints.find((p) => p.id === startPointId) ?? profile.startPoints[0];
  if (!sp || kp.length === 0) return null;

  const nights: { day: DayKey; a: AuroraNight }[] = [];
  for (const day of ['sat', 'sun'] as DayKey[]) {
    const date = days[day];
    if (!date) continue;
    const dw = computeDayWindows(date, { lat: sp.lat, lon: sp.lon, elevation: 500 }, profile.nightUntil);
    const w = dw.windows.night;
    const dark = { start: Math.max(w.start, dw.astro.darkStart ?? w.start), end: Math.min(w.end, dw.astro.darkEnd ?? w.end) };
    const a = auroraNight(kp, date, dark.end > dark.start ? dark : w);
    if (a) nights.push({ day, a });
  }
  const best = nights.sort((x, y) => y.a.kp - x.a.kp)[0];
  if (!best) return null;
  return (
    <Notice>
      <span className="icon-line">
        <MiniIcon name="aurora" size={20} />
        <strong>{t(best.a.level === 'visible' ? 'aurora.visible' : 'aurora.photo', { day: dayName(best.day), kp: Math.round(best.a.kp * 10) / 10 })}</strong>
      </span>
      <br />
      <span className="small">{t('aurora.how')}</span>
      <br />
      <span className="small muted">{KP_ATTRIBUTION}</span>
    </Notice>
  );
}
