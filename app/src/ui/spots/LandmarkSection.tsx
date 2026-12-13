// Sun and moon behind a landmark: pick a peak or tower (swisstopo), see the dates of the next 12 months when the
// sun or a full moon rises or sets on it from this spot. Saved on the spot (kept when the start list refreshes).

import { useEffect, useState } from 'react';
import { getDb } from '../../data/db';
import { heightAt, searchLandmarks, type LandmarkHit } from '../../data/landmarks';
import { updateSpot } from '../../data/repositories';
import { findAlignments, lineOfSight, type Alignment } from '../../engine/alignment';
import type { Landmark, Spot } from '../../engine/types';
import { addDays, zurichToday } from '../../engine/util';
import { t } from '../../i18n';
import { Section } from '../components';
import { compassDir, fmtTime, shortDate } from '../format';

/** Scans a year in 30-day chunks so the screen stays responsive. */
function useAlignments(spot: Spot, landmark: Landmark | undefined): Alignment[] | undefined {
  const [list, setList] = useState<Alignment[]>();
  useEffect(() => {
    if (!landmark) return;
    let live = true;
    setList(undefined);
    void (async () => {
      const start = zurichToday();
      const out: Alignment[] = [];
      for (let d = 0; d < 365 && live; d += 30) {
        await new Promise((r) => setTimeout(r, 0));
        out.push(...findAlignments(spot.point, landmark, addDays(start, d), Math.min(30, 365 - d)));
      }
      if (live) setList(out);
    })();
    return () => {
      live = false;
    };
  }, [spot.point.lat, spot.point.lon, spot.point.elevation, landmark?.lat, landmark?.lon, landmark?.elevation]); // eslint-disable-line react-hooks/exhaustive-deps
  return list;
}

export function alignmentText(a: Alignment, landmark: string): string {
  const what = t(`align.${a.body}.${a.event}`, { landmark, pct: Math.round((a.fraction ?? 0) * 100) });
  const off = Math.abs(a.offset) < 0.15 ? t('align.centre') : t(a.offset > 0 ? 'align.right' : 'align.left', { deg: Math.abs(a.offset).toFixed(1) });
  return `${what} · ${off}`;
}

export function LandmarkSection({ spot, onChange }: { spot: Spot; onChange?: (s: Spot) => void }) {
  const [text, setText] = useState('');
  const [hits, setHits] = useState<LandmarkHit[]>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const lm = spot.landmark;
  const list = useAlignments(spot, lm);

  const save = (landmark: Landmark | undefined) => {
    void updateSpot(getDb(), spot.id, { landmark });
    const next = { ...spot };
    if (landmark) next.landmark = landmark;
    else delete next.landmark;
    onChange?.(next);
  };
  const search = async () => {
    if (!text.trim()) return;
    setBusy(true);
    setError(undefined);
    try {
      const h = await searchLandmarks(text.trim(), spot.point);
      setHits(h);
      if (h.length === 0) setError(t('landmark.noResults'));
    } catch {
      setError(t('landmark.error'));
    } finally {
      setBusy(false);
    }
  };
  const pick = async (h: LandmarkHit) => {
    setBusy(true);
    try {
      save({ name: h.name, lat: h.lat, lon: h.lon, elevation: await heightAt(h.e, h.n) });
      setHits(undefined);
      setText('');
    } catch {
      setError(t('landmark.error'));
    } finally {
      setBusy(false);
    }
  };

  const los = lm ? lineOfSight(spot.point, lm) : undefined;
  return (
    <Section title={t('landmark.title')} aside={t('landmark.hint')}>
      {lm && los && (
        <>
          <span className="small">
            <strong>{lm.name}</strong> · {t('landmark.info', { bearing: Math.round(los.bearing), dir: compassDir(los.bearing), km: los.distanceKm.toFixed(1), elev: los.elevation.toFixed(1) })}
          </span>
          <label className="small row">
            {t('landmark.height')}
            <input
              className="input narrow"
              type="number"
              defaultValue={lm.elevation}
              key={`${lm.lat},${lm.lon}`}
              onBlur={(e) => {
                const v = Math.round(Number(e.target.value));
                if (Number.isFinite(v) && v > 0 && v !== lm.elevation) save({ ...lm, elevation: v });
              }}
            />
          </label>
          {!list && <span className="small muted">{t('landmark.computing')}</span>}
          {list && list.length === 0 && <span className="small muted">{t('landmark.none')}</span>}
          {list && list.length > 0 && (
            <ul className="align-list">
              {list.slice(0, 12).map((a) => (
                <li key={`${a.date}-${a.body}-${a.minutes}`} className="small">
                  <strong>
                    {shortDate(a.date)} {fmtTime(a.minutes)}
                  </strong>{' '}
                  {alignmentText(a, lm.name)}
                </li>
              ))}
            </ul>
          )}
          <button type="button" className="btn btn-ghost" onClick={() => save(undefined)}>
            {t('landmark.remove')}
          </button>
        </>
      )}
      <div className="row">
        <input
          className="input grow"
          value={text}
          placeholder={t('landmark.placeholder')}
          aria-label={t('landmark.title')}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void search();
          }}
        />
        <button type="button" className="btn btn-dark" disabled={busy} onClick={() => void search()}>
          {busy ? '…' : t('landmark.search')}
        </button>
      </div>
      {error && <span className="small muted">{error}</span>}
      {hits && hits.length > 0 && (
        <div className="pack-list">
          {hits.map((h) => (
            <button key={`${h.e},${h.n}`} type="button" className="list-btn" onClick={() => void pick(h)}>
              <strong>{h.name}</strong> <span className="small muted">{h.detail} · {h.km.toFixed(0)} km</span>
            </button>
          ))}
        </div>
      )}
      <span className="small muted">{t('landmark.source')}</span>
    </Section>
  );
}
