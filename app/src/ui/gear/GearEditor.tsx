// Add or edit a camera body or a lens.

import { useEffect, useState } from 'react';
import { getDb } from '../../data/db';
import { getGear, newId, saveGear } from '../../data/repositories';
import type { Body, Gear, Lens, SensorFormat } from '../../engine/types';
import { SENSOR_FORMATS } from '../../engine/types';
import { t, useLanguage } from '../../i18n';
import { Field, PageHead, showToast } from '../components';
import { goBack, navigate } from '../router';
import { brandOf } from '../../data/gearLook';
import { BrandLogo } from './BrandLogo';
import { CameraDrawing, LensDrawing } from './GearDrawing';

interface Form {
  name: string;
  sensor: SensorFormat;
  megapixels: string;
  mount: string;
  compact: boolean;
  minFocal: string;
  maxFocal: string;
  maxAperture: string;
  macro: boolean;
}

const EMPTY: Form = { name: '', sensor: 'full_frame', megapixels: '24', mount: '', compact: false, minFocal: '', maxFocal: '', maxAperture: '', macro: false };

const num = (s: string) => {
  const n = Number(s.replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

export function GearEditor({ kind, id }: { kind: 'body' | 'lens'; id?: string }) {
  useLanguage();
  const [gear, setGear] = useState<Gear>();
  const [form, setForm] = useState<Form>(EMPTY);
  const [error, setError] = useState<string>();

  useEffect(() => {
    void getGear(getDb()).then((g) => {
      setGear(g);
      if (kind === 'body') {
        const b = g.bodies.find((x) => x.id === id);
        if (b)
          setForm({
            ...EMPTY,
            name: b.name,
            sensor: b.sensor,
            megapixels: String(b.megapixels),
            mount: b.mount,
            compact: !!b.fixedLens,
            minFocal: b.fixedLens ? String(b.fixedLens.minFocal) : '',
            maxFocal: b.fixedLens ? String(b.fixedLens.maxFocal) : '',
            maxAperture: b.fixedLens ? String(b.fixedLens.maxAperture) : '',
          });
      } else {
        const l = g.lenses.find((x) => x.id === id);
        if (l) setForm({ ...EMPTY, name: l.name, mount: l.mount, minFocal: String(l.minFocal), maxFocal: String(l.maxFocal), maxAperture: String(l.maxAperture), macro: !!l.macro });
        // A new lens: suggest the mount of the first body.
        else if (g.bodies[0] && !g.bodies[0].fixedLens) setForm((f) => ({ ...f, mount: g.bodies[0]?.mount ?? '' }));
      }
    });
  }, [kind, id]);

  if (!gear) return null;
  const set = (patch: Partial<Form>) => setForm({ ...form, ...patch });

  const save = () => {
    const name = form.name.trim();
    const minF = num(form.minFocal);
    const maxF = num(form.maxFocal) ?? minF;
    const ap = num(form.maxAperture);
    const needsLens = kind === 'lens' || form.compact;
    if (!name || (needsLens && (!minF || !maxF || !ap || maxF < minF)) || (kind === 'body' && !num(form.megapixels))) {
      setError('!');
      return;
    }
    let next: Gear;
    if (kind === 'body') {
      const old = gear.bodies.find((b) => b.id === id);
      const body: Body = {
        id: id ?? newId('body'),
        name,
        sensor: form.sensor,
        megapixels: num(form.megapixels) ?? 24,
        mount: form.compact ? '' : form.mount.trim(),
        ...(form.compact && minF && maxF && ap ? { fixedLens: { minFocal: minF, maxFocal: maxF, maxAperture: ap } } : {}),
        // Keep the catalogue link and a special crop factor (Canon APS-C) unless the sensor changed.
        ...(old?.catalogId ? { catalogId: old.catalogId } : {}),
        ...(old?.crop && old.sensor === form.sensor ? { crop: old.crop } : {}),
      };
      next = { ...gear, bodies: id ? gear.bodies.map((b) => (b.id === id ? body : b)) : [...gear.bodies, body] };
    } else {
      const old = gear.lenses.find((l) => l.id === id);
      const lens: Lens = {
        id: id ?? newId('lens'),
        name,
        mount: form.mount.trim(),
        minFocal: minF as number,
        maxFocal: maxF as number,
        maxAperture: ap as number,
        ...(form.macro ? { macro: true } : {}),
        ...(old?.catalogId ? { catalogId: old.catalogId } : {}),
      };
      next = { ...gear, lenses: id ? gear.lenses.map((l) => (l.id === id ? lens : l)) : [...gear.lenses, lens] };
    }
    void saveGear(getDb(), next).then(() => {
      showToast(t('common.saved'));
      navigate('gear', {}, true);
    });
  };

  const remove = () => {
    if (!id) return;
    const next: Gear = kind === 'body' ? { ...gear, bodies: gear.bodies.filter((b) => b.id !== id) } : { ...gear, lenses: gear.lenses.filter((l) => l.id !== id) };
    void saveGear(getDb(), next).then(() => navigate('gear', {}, true));
  };

  const invalid = error ? 'true' : undefined;
  // The drawing follows what is typed.
  const catalogId = (kind === 'body' ? gear?.bodies : gear?.lenses)?.find((x) => x.id === id)?.catalogId;
  const look = { name: form.name, mount: form.mount, ...(catalogId ? { catalogId } : {}) };
  const brand = form.name.trim() ? brandOf(look) : undefined;
  const min = num(form.minFocal);
  const max = num(form.maxFocal) ?? min;
  const f = num(form.maxAperture);
  const optics = min && max && f ? { minFocal: min, maxFocal: max, maxAperture: f } : undefined;
  const preview =
    kind === 'body' ? (
      form.name.trim() ? <CameraDrawing body={{ ...look, sensor: form.sensor, ...(form.compact ? { fixedLens: optics ?? { minFocal: 23, maxFocal: 23, maxAperture: 2 } } : {}) }} width={150} /> : null
    ) : optics ? (
      <LensDrawing lens={{ ...look, ...optics }} width={180} />
    ) : null;
  return (
    <>
      <button type="button" className="back-link" onClick={() => goBack('gear')}>
        ‹ {t('gear.title')}
      </button>
      {preview && (
        <div className="gear-preview">
          {brand && <BrandLogo brand={brand} height={18} />}
          {preview}
        </div>
      )}
      <PageHead title={t(kind === 'body' ? 'gear.editBody' : 'gear.editLens')} />
      <Field label={t('gear.name')} htmlFor="g-name">
        <input id="g-name" className="input" value={form.name} aria-invalid={invalid && !form.name.trim() ? 'true' : undefined} onChange={(e) => set({ name: e.target.value })} />
      </Field>
      {kind === 'body' && (
        <>
          <Field label={t('gear.sensor')} htmlFor="g-sensor">
            <select id="g-sensor" className="input" value={form.sensor} onChange={(e) => set({ sensor: e.target.value as SensorFormat })}>
              {SENSOR_FORMATS.map((s) => (
                <option key={s} value={s}>
                  {t(`sensor.${s}`)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('gear.megapixels')} htmlFor="g-mp">
            <input id="g-mp" className="input" inputMode="decimal" value={form.megapixels} onChange={(e) => set({ megapixels: e.target.value })} />
          </Field>
          <label className="check">
            <input type="checkbox" checked={form.compact} onChange={(e) => set({ compact: e.target.checked })} />
            {t('gear.compact')}
          </label>
        </>
      )}
      {(kind === 'lens' || !form.compact) && (
        <Field label={t('gear.mount')} htmlFor="g-mount" hint={t('gear.mountHint')}>
          <input id="g-mount" className="input" value={form.mount} onChange={(e) => set({ mount: e.target.value })} />
        </Field>
      )}
      {(kind === 'lens' || form.compact) && (
        <>
          <div className="grid-2">
            <Field label={t('gear.minFocal')} htmlFor="g-min">
              <input id="g-min" className="input" inputMode="decimal" value={form.minFocal} aria-invalid={invalid} onChange={(e) => set({ minFocal: e.target.value })} />
            </Field>
            <Field label={t('gear.maxFocal')} htmlFor="g-max">
              <input id="g-max" className="input" inputMode="decimal" value={form.maxFocal} onChange={(e) => set({ maxFocal: e.target.value })} />
            </Field>
          </div>
          <Field label={t('gear.maxAperture')} htmlFor="g-ap">
            <input id="g-ap" className="input" inputMode="decimal" value={form.maxAperture} aria-invalid={invalid} onChange={(e) => set({ maxAperture: e.target.value })} />
          </Field>
          {kind === 'lens' && (
            <label className="check">
              <input type="checkbox" checked={form.macro} onChange={(e) => set({ macro: e.target.checked })} />
              {t('gear.macro')}
            </label>
          )}
        </>
      )}
      {error && <span className="errors">{t('common.fixFields')}</span>}
      <button type="button" className="btn btn-dark btn-block" onClick={save}>
        {t('common.save')}
      </button>
      {id && (
        <button type="button" className="btn btn-danger btn-block" onClick={remove}>
          {t('common.delete')}
        </button>
      )}
    </>
  );
}
