// Gear: bodies, lenses as bars on a full-frame-equivalent focal scale (gaps visible), accessories and
// what the gear covers per genre.

import { useEffect, useState } from 'react';
import { getDb } from '../../data/db';
import { brandOf } from '../../data/gearLook';
import { getGear, saveGear } from '../../data/repositories';
import { combos, coverage, cropFactor, focalGaps, lensFits } from '../../engine/gear';
import type { Accessory, Gear } from '../../engine/types';
import { ACCESSORIES, GENRES } from '../../engine/types';
import { t, tx, useLanguage } from '../../i18n';
import { PageHead, Section } from '../components';
import { genreName } from '../format';
import { GenreIcon } from '../icons';
import { ACCESSORY_ICON, MiniIcon } from '../miniIcons';
import { navigate } from '../router';
import { BrandLogo } from './BrandLogo';
import { CameraDrawing, LensDrawing, SensorGlyph } from './GearDrawing';
import { modelName } from './modelName';

// Log scale 10–800 mm equivalent.
const MIN = 10;
const MAX = 800;
const pos = (mm: number) => (Math.log(Math.min(MAX, Math.max(MIN, mm)) / MIN) / Math.log(MAX / MIN)) * 100;
const TICKS = [14, 24, 50, 100, 200, 400, 800];

const STATUS_SWATCH = { ready: 'green', limited: 'orange', none: 'unknown' } as const;

export function GearView() {
  useLanguage();
  const [gear, setGear] = useState<Gear>();
  useEffect(() => {
    void getGear(getDb()).then(setGear);
  }, []);
  if (!gear) return null;

  const toggleAcc = (a: Accessory) => {
    const next: Gear = { ...gear, accessories: gear.accessories.includes(a) ? gear.accessories.filter((x) => x !== a) : [...gear.accessories, a] };
    setGear(next);
    void saveGear(getDb(), next);
  };

  const cov = coverage(gear);
  const gaps = focalGaps(gear);
  const compacts = combos(gear).filter((c) => !c.lens);
  const rows = [
    ...gear.lenses.map((l) => {
      const body = gear.bodies.find((b) => lensFits(b, l));
      const crop = body ? cropFactor(body) : 1;
      return { id: l.id, kind: 'lens' as const, name: l.name, brand: brandOf(l), picture: <LensDrawing lens={l} width={84} />, sub: `f/${l.maxAperture} · ${l.mount}`, min: l.minFocal * crop, max: l.maxFocal * crop, noBody: !body };
    }),
    ...compacts.map((c) => ({ id: c.body.id, kind: 'body' as const, name: c.body.name, brand: brandOf(c.body), picture: <CameraDrawing body={c.body} width={66} />, sub: t('gear.builtIn', { eq: c.eqMin }), min: c.eqMin, max: c.eqMax, noBody: false })),
  ];

  return (
    <>
      <PageHead overline={t('gear.overline')} title={t('gear.title')} lead={t('gear.lead')} />

      <Section
        title={t('gear.bodies')}
        aside={
          <button type="button" className="link-quiet" onClick={() => navigate('pick', { kind: 'body' })}>
            {t('common.add')}
          </button>
        }
      >
        {gear.bodies.length === 0 && <span className="small muted">{t('gear.empty')}</span>}
        <div className="grid-2">
          {gear.bodies.map((b) => {
            const brand = brandOf(b);
            return (
              <button key={b.id} type="button" className="card gear-card" onClick={() => navigate('body', { id: b.id })}>
                <span className="gear-brand">{brand && <BrandLogo brand={brand} height={13} />}</span>
                <CameraDrawing body={b} width={112} />
                <strong>{modelName(b.name, brand)}</strong>
                <span className="gear-specs">
                  <span className="gear-spec">
                    <SensorGlyph format={b.sensor} /> {t(`sensor.${b.sensor}`)}
                  </span>
                  <span>
                    {t('gear.mp', { n: b.megapixels })} · {b.fixedLens ? t('gear.fixedLens', { focal: b.fixedLens.minFocal, f: b.fixedLens.maxAperture }) : b.mount}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </Section>

      <Section
        title={t('gear.lenses')}
        aside={
          <button type="button" className="link-quiet" onClick={() => navigate('pick', { kind: 'lens' })}>
            {t('common.add')}
          </button>
        }
      >
        <span className="tiny muted">{t('gear.focalAxis')}</span>
        {rows.map((r) => (
          <button key={`${r.kind}-${r.id}`} type="button" className="focal-row" onClick={() => navigate(r.kind, { id: r.id })}>
            <span className="lens-row">
              <span className="lens-picture">{r.picture}</span>
              <span className="lens-text">
                {r.brand && (
                  <span className="gear-brand">
                    <BrandLogo brand={r.brand} height={9} />
                  </span>
                )}
                <strong>{modelName(r.name, r.brand)}</strong>
                <span className="muted">
                  {Math.round(r.min) === Math.round(r.max) ? `${Math.round(r.min)} mm` : `${Math.round(r.min)}–${Math.round(r.max)} mm`} {t('gear.eq')} · {r.sub}
                </span>
                {r.noBody ? <span className="accent">{t('gear.fitsNone')}</span> : null}
              </span>
            </span>
            <span className="focal-track" aria-hidden="true">
              <span style={{ left: `${pos(r.min)}%`, width: `${Math.max(1.5, pos(r.max) - pos(r.min))}%` }} />
            </span>
          </button>
        ))}
        {rows.length > 0 && (
          <div className="focal-axis" aria-hidden="true">
            {TICKS.map((mm) => (
              <span key={mm} style={{ left: `${pos(mm)}%` }}>
                {mm}
              </span>
            ))}
          </div>
        )}
        {rows.length > 0 && (
          <span className="tiny muted">{gaps.length > 0 ? t('gear.gaps', { gaps: gaps.map((g) => `${g.from}–${g.to} mm`).join(' · ') }) : t('gear.noGaps')}</span>
        )}
      </Section>

      <Section title={t('gear.accessories')}>
        <div className="acc-grid">
          {ACCESSORIES.map((a) => (
            <button key={a} type="button" className="acc-tile" aria-pressed={gear.accessories.includes(a)} onClick={() => toggleAcc(a)}>
              <MiniIcon name={ACCESSORY_ICON[a]} size={26} />
              <span>{t(`acc.${a}`)}</span>
            </button>
          ))}
        </div>
      </Section>

      <Section title={t('gear.covers')}>
        <div className="list">
          {GENRES.map((g) => (
            <div key={g} className="cover-row">
              <span className="cover-genre">
                <GenreIcon genre={g} size={20} /> {genreName(g)}
              </span>
              <span className="small">
                <span className={`swatch ${STATUS_SWATCH[cov[g].status]}`} aria-hidden="true" /> <strong>{t(`gear.status.${cov[g].status}`)}</strong> · {tx(cov[g].text)}
              </span>
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}
