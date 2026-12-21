// Calendar button. A small sheet offers «Open in Calendar» (direct) and «Share as file», because iOS behaves
// differently depending on the version; one of the two always works. (From the Weekendplanner.)

import { useState } from 'react';
import type { Minutes, Spot, Suggestion } from '../../engine/types';
import { t } from '../../i18n';
import { showToast } from '../components';
import { openCalendarFile, shareCalendarFile } from '../files';
import { spotName, suggestionTitle } from '../format';
import { googleMapsUrl } from '../geo';
import { buildIcs } from '../ics';
import { MiniIcon } from '../miniIcons';

export function CalendarButton({ s, spot, leave, home }: { s: Suggestion; spot: Spot | undefined; leave?: Minutes; home?: Minutes }) {
  const [open, setOpen] = useState(false);
  const target = spot ? (spot.parking ?? spot.point) : undefined;
  if (!spot || !target) {
    return (
      <button type="button" className="btn btn-icon" disabled aria-label={t('cal.button')}>
        <MiniIcon name="calendar" size={20} />
      </button>
    );
  }
  const ics = () =>
    buildIcs({
      s,
      place: { name: spotName(spot), lat: target.lat, lon: target.lon },
      navigationUrl: googleMapsUrl(target, s.travel.mode),
      appUrl: `${window.location.origin}${window.location.pathname}?view=shoot&id=${encodeURIComponent(s.id)}`,
      ...(leave !== undefined ? { leave } : {}),
      ...(home !== undefined ? { home } : {}),
    });
  const name = `photoplanner-${s.shoots[0]?.date ?? 'plan'}.ics`;

  return (
    <>
      <button type="button" className="btn btn-icon" aria-label={t('cal.button')} title={t('cal.button')} onClick={() => setOpen(true)}>
        <MiniIcon name="calendar" size={20} />
      </button>
      {open && (
        <div className="sheet-backdrop" onClick={() => setOpen(false)}>
          <div className="sheet" role="dialog" aria-label={t('cal.title')} onClick={(e) => e.stopPropagation()}>
            <strong>{t('cal.title')}</strong>
            <span className="small muted">{t('cal.lead', { spot: suggestionTitle(s) })}</span>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setOpen(false);
                void openCalendarFile(name, ics());
              }}
            >
              {t('cal.open')}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setOpen(false);
                void shareCalendarFile(name, ics()).then(() => showToast(t('cal.shared')));
              }}
            >
              {t('cal.share')}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
              {t('common.cancel')}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
