// Pick a body or lens from the catalogue: brand → sensor size → models. Manual entry stays possible.

import { useEffect, useMemo, useState } from 'react';
import { getDb } from '../../data/db';
import { BODY_BRANDS, BRAND_LABEL, CATALOG_BODIES, CATALOG_LENSES, FORMAT_ORDER, LENS_BRANDS, type CatalogBody, type CatalogLens, type LensBrand } from '../../data/gearCatalog';
import { getGear, newId, saveGear } from '../../data/repositories';
import { lensFits } from '../../engine/gear';
import type { Body, Gear, Lens, SensorFormat } from '../../engine/types';
import { t, useLanguage } from '../../i18n';
import { PageHead, showToast } from '../components';
import { goBack, navigate } from '../router';
import { BrandLogo } from './BrandLogo';
import { CameraDrawing, LensDrawing, SensorGlyph } from './GearDrawing';

type Item = CatalogBody | CatalogLens;
const isBody = (i: Item): i is CatalogBody => 'megapixels' in i;
const formatOf = (i: Item): SensorFormat => (isBody(i) ? i.sensor : i.format);

/** Name as it appears in the gear list: «Fujifilm X-T5», «Sigma 18-50mm F2.8 DC DN | Contemporary», «XF 16mm F1.4 R WR». */
export function gearName(i: Item): string {
  if (isBody(i)) return i.brand === 'om' ? i.name : `${BRAND_LABEL[i.brand]} ${i.name}`;
  const firstParty = ['fujifilm', 'nikon', 'canon', 'sony', 'om'].includes(i.brand);
  return firstParty ? i.name : `${BRAND_LABEL[i.brand]} ${i.name}`;
}

const BODY_BRAND_OF = new Map(CATALOG_BODIES.map((b) => [b.id, b.brand]));

export function GearPicker({ kind }: { kind: 'body' | 'lens' }) {
  useLanguage();
  const [gear, setGear] = useState<Gear>();
  const [brand, setBrand] = useState<LensBrand>();
  const [format, setFormat] = useState<SensorFormat | 'all'>('all');
  const [query, setQuery] = useState('');
  const [fitsMine, setFitsMine] = useState(true);

  useEffect(() => {
    void getGear(getDb()).then((g) => {
      setGear(g);
      // Lenses: start with the brand of the first camera.
      if (kind === 'lens') {
        const first = g.bodies.find((b) => b.catalogId && BODY_BRAND_OF.has(b.catalogId));
        const b = first?.catalogId ? BODY_BRAND_OF.get(first.catalogId) : undefined;
        if (b) setBrand(b);
      }
    });
  }, [kind]);

  const ofBrand = useMemo<Item[]>(() => (brand ? (kind === 'body' ? CATALOG_BODIES.filter((b) => b.brand === brand) : CATALOG_LENSES.filter((l) => l.brand === brand)) : []), [brand, kind]);
  const formats = FORMAT_ORDER.filter((f) => ofBrand.some((i) => formatOf(i) === f));

  if (!gear) return null;

  const interchangeable = gear.bodies.filter((b) => !b.fixedLens && b.mount.trim() !== '');
  const canFilterFit = kind === 'lens' && interchangeable.length > 0;
  const fits = (l: CatalogLens) => interchangeable.some((b) => lensFits(b, { id: '', name: '', mount: l.mount, minFocal: 0, maxFocal: 0, maxAperture: 0 }));
  const q = query.trim().toLowerCase();
  const owned = new Set([...gear.bodies, ...gear.lenses].map((x) => x.catalogId).filter(Boolean));

  const list = ofBrand
    .filter((i) => format === 'all' || formatOf(i) === format)
    .filter((i) => !q || `${i.name} ${i.mount}`.toLowerCase().includes(q))
    .filter((i) => isBody(i) || !canFilterFit || !fitsMine || fits(i))
    .sort((a, b) =>
      isBody(a) && isBody(b)
        ? b.year - a.year || a.name.localeCompare(b.name)
        : FORMAT_ORDER.indexOf(formatOf(a)) - FORMAT_ORDER.indexOf(formatOf(b)) || (a as CatalogLens).minFocal - (b as CatalogLens).minFocal || (a as CatalogLens).maxFocal - (b as CatalogLens).maxFocal || a.name.localeCompare(b.name),
    );

  const add = (i: Item) => {
    let next: Gear;
    if (isBody(i)) {
      const b: Body = {
        id: newId('body'),
        name: gearName(i),
        sensor: i.sensor,
        megapixels: i.megapixels,
        mount: i.mount,
        catalogId: i.id,
        ...(i.crop ? { crop: i.crop } : {}),
        ...(i.fixedLens ? { fixedLens: { ...i.fixedLens } } : {}),
      };
      next = { ...gear, bodies: [...gear.bodies, b] };
    } else {
      const l: Lens = { id: newId('lens'), name: gearName(i), mount: i.mount, minFocal: i.minFocal, maxFocal: i.maxFocal, maxAperture: i.maxAperture, catalogId: i.id, ...(i.macro ? { macro: true } : {}) };
      next = { ...gear, lenses: [...gear.lenses, l] };
    }
    setGear(next);
    void saveGear(getDb(), next).then(() => showToast(t('pick.added', { name: gearName(i) })));
  };

  const pickBrand = (b: LensBrand) => {
    setBrand(b);
    setFormat('all');
    setQuery('');
  };

  return (
    <>
      <button type="button" className="back-link" onClick={() => goBack('gear')}>
        ‹ {t('gear.title')}
      </button>
      <PageHead overline={t('gear.overline')} title={t(kind === 'body' ? 'pick.bodyTitle' : 'pick.lensTitle')} lead={t('pick.lead')} />

      <div className="field">
        <span className="label">1 · {t('pick.brand')}</span>
        <div className="brand-grid" role="group" aria-label={t('pick.brand')}>
          {(kind === 'body' ? BODY_BRANDS : LENS_BRANDS).map((b) => (
            <button key={b} type="button" className="brand-tile" aria-pressed={brand === b} aria-label={BRAND_LABEL[b]} onClick={() => pickBrand(b)}>
              <BrandLogo brand={b} height={15} />
            </button>
          ))}
        </div>
      </div>

      {brand && formats.length > 0 && (
        <div className="field">
          <span className="label">2 · {t('pick.sensor')}</span>
          <div className="chip-row" role="group" aria-label={t('pick.sensor')}>
            {(['all', ...formats] as const).map((f) => (
              <button key={f} type="button" className="chip" aria-pressed={format === f} onClick={() => setFormat(f)}>
                {f === 'all' ? t('pick.allSizes') : (
                  <>
                    <SensorGlyph format={f} /> {t(`sensor.${f}`)}
                  </>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {brand && (
        <>
          <div className="field">
            <label htmlFor="pick-search">3 · {t('pick.models', { n: list.length })}</label>
            <input id="pick-search" className="input" type="search" value={query} placeholder={t('pick.search')} onChange={(e) => setQuery(e.target.value)} />
          </div>
          {canFilterFit && (
            <label className="check">
              <input type="checkbox" checked={fitsMine} onChange={(e) => setFitsMine(e.target.checked)} />
              {t('pick.fitsMine')}
            </label>
          )}
          <div className="list">
            {list.map((i) => {
              const have = owned.has(i.id);
              const sub = isBody(i)
                ? [t(`sensor.${i.sensor}`), t('gear.mp', { n: i.megapixels }), i.fixedLens ? t('gear.fixedLens', { focal: i.fixedLens.minFocal === i.fixedLens.maxFocal ? i.fixedLens.minFocal : `${i.fixedLens.minFocal}–${i.fixedLens.maxFocal}`, f: i.fixedLens.maxAperture }) : i.mount, String(i.year)]
                : [i.mount, t(`sensor.${i.format}`), ...(i.macro ? [t('gear.macro')] : [])];
              return (
                <div key={i.id} className="list-item">
                  <span className="lens-picture">{isBody(i) ? <CameraDrawing body={{ ...i, catalogId: i.id }} width={66} /> : <LensDrawing lens={{ ...i, name: gearName(i), catalogId: i.id }} width={78} />}</span>
                  <span className="list-main">
                    <span className="name">{i.name}</span>
                    <span className="meta">{sub.join(' · ')}</span>
                  </span>
                  {have ? (
                    <span className="tag chosen">{t('pick.inGear')}</span>
                  ) : (
                    <button type="button" className="btn" aria-label={t('pick.addName', { name: gearName(i) })} onClick={() => add(i)}>
                      {t('common.add')}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          {list.length === 0 && <span className="small muted">{canFilterFit && fitsMine ? t('pick.noneFit') : t('pick.none')}</span>}
        </>
      )}
      {!brand && <span className="small muted">{t('pick.chooseBrand')}</span>}

      <button type="button" className="link-quiet" onClick={() => navigate(kind)}>
        {t('pick.manual')}
      </button>
      <span className="tiny muted">{t('pick.catalogNote')}</span>
    </>
  );
}
