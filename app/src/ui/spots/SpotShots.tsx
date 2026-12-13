// Shot list and reference photos for a spot. Saved at once (also for start-list spots: kept when the start
// list is refreshed). Photos are shrunk to 1600 px and stay on this phone.

import { useEffect, useMemo, useState } from 'react';
import type { PhotoRow } from '../../data/db';
import { getDb } from '../../data/db';
import { addPhoto, deletePhoto, listPhotos } from '../../data/photos';
import { newId, updateSpot } from '../../data/repositories';
import type { ShotNote, Spot } from '../../engine/types';
import { t } from '../../i18n';
import { Section, showToast } from '../components';
import { shrinkImage } from '../image';

export function SpotShots({ spot, onChange }: { spot: Spot; onChange?: (s: Spot) => void }) {
  const [text, setText] = useState('');
  const [photos, setPhotos] = useState<PhotoRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<PhotoRow>();
  const shots = spot.shots ?? [];

  useEffect(() => {
    void listPhotos(getDb(), spot.id).then(setPhotos);
  }, [spot.id]);

  const urls = useMemo(() => new Map(photos.map((p) => [p.id, URL.createObjectURL(p.blob)])), [photos]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);

  const saveShots = (next: ShotNote[]) => {
    void updateSpot(getDb(), spot.id, { shots: next });
    onChange?.({ ...spot, shots: next });
  };
  const addShot = () => {
    const v = text.trim();
    if (!v) return;
    saveShots([...shots, { id: newId('shot'), text: v }]);
    setText('');
  };

  const pick = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      for (const f of Array.from(files)) await addPhoto(getDb(), spot.id, await shrinkImage(f));
      setPhotos(await listPhotos(getDb(), spot.id));
    } catch {
      showToast(t('photos.failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Section title={t('shots.title')} aside={t('shots.hint')}>
        {shots.length === 0 && <span className="small muted">{t('shots.empty')}</span>}
        <div className="pack-list">
          {shots.map((s) => (
            <div key={s.id} className="shot-row">
              <label className="check kit-item grow">
                <input type="checkbox" checked={!!s.done} onChange={() => saveShots(shots.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)))} />
                <span className={s.done ? 'muted' : undefined}>{s.text}</span>
              </label>
              <button type="button" className="btn btn-ghost" aria-label={t('shots.remove', { text: s.text })} onClick={() => saveShots(shots.filter((x) => x.id !== s.id))}>
                ✕
              </button>
            </div>
          ))}
        </div>
        <div className="row">
          <input
            className="input grow"
            value={text}
            placeholder={t('shots.placeholder')}
            aria-label={t('shots.title')}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') addShot();
            }}
          />
          <button type="button" className="btn btn-dark" onClick={addShot}>
            {t('common.add')}
          </button>
        </div>
      </Section>

      <Section title={t('photos.title')} aside={t('photos.hint')}>
        {photos.length > 0 && (
          <div className="thumb-grid">
            {photos.map((p, i) => (
              <button key={p.id} type="button" className="thumb-btn" aria-label={t('photos.alt', { n: i + 1 })} onClick={() => setOpen(p)}>
                <img src={urls.get(p.id)} alt="" />
              </button>
            ))}
          </div>
        )}
        <label className="btn file-btn">
          {busy ? t('photos.adding') : t('photos.add')}
          <input type="file" accept="image/*" multiple className="sr-only" disabled={busy} onChange={(e) => void pick(e.target.files).then(() => (e.target.value = ''))} />
        </label>
      </Section>

      {open && (
        <div className="sheet-backdrop" onClick={() => setOpen(undefined)}>
          <div className="sheet photo-view" role="dialog" aria-label={t('photos.title')} onClick={(e) => e.stopPropagation()}>
            <img src={urls.get(open.id)} alt="" />
            <div className="grid-2">
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  void deletePhoto(getDb(), open.id).then(() => {
                    setPhotos(photos.filter((p) => p.id !== open.id));
                    setOpen(undefined);
                  });
                }}
              >
                {t('photos.delete')}
              </button>
              <button type="button" className="btn" onClick={() => setOpen(undefined)}>
                {t('photos.close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
