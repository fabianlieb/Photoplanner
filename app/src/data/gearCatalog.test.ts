import { describe, expect, it } from 'vitest';
import { combos, coverage, lensFits } from '../engine/gear';
import type { Body, Gear, Lens } from '../engine/types';
import { BODY_BRANDS, CATALOG_BODIES, CATALOG_LENSES, LENS_BRANDS, MOUNT, type CatalogBody, type CatalogLens } from './gearCatalog';

const MOUNTS = Object.values(MOUNT) as string[];

const asBody = (c: CatalogBody): Body => ({ id: c.id, name: c.name, sensor: c.sensor, megapixels: c.megapixels, mount: c.mount, ...(c.crop ? { crop: c.crop } : {}), ...(c.fixedLens ? { fixedLens: c.fixedLens } : {}) });
const asLens = (c: CatalogLens): Lens => ({ id: c.id, name: c.name, mount: c.mount, minFocal: c.minFocal, maxFocal: c.maxFocal, maxAperture: c.maxAperture });
const bodyNamed = (name: string) => asBody(CATALOG_BODIES.find((b) => b.name === name) as CatalogBody);
const lensNamed = (name: string) => asLens(CATALOG_LENSES.find((l) => l.name === name) as CatalogLens);

describe('gear catalogue', () => {
  it('has unique ids', () => {
    const ids = [...CATALOG_BODIES, ...CATALOG_LENSES].map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('bodies are plausible: from 2014 on, known brands and mounts, fixed lens or mount', () => {
    for (const b of CATALOG_BODIES) {
      expect(BODY_BRANDS, b.name).toContain(b.brand);
      expect(b.year, b.name).toBeGreaterThanOrEqual(2014);
      expect(b.megapixels, b.name).toBeGreaterThan(10);
      expect(b.megapixels, b.name).toBeLessThan(110);
      if (b.fixedLens) expect(b.mount, b.name).toBe('');
      else expect(MOUNTS, b.name).toContain(b.mount);
    }
  });

  it('Fujifilm starts with the X-T1 and every brand has models', () => {
    expect(CATALOG_BODIES.some((b) => b.brand === 'fujifilm' && b.name === 'X-T1')).toBe(true);
    for (const brand of BODY_BRANDS) expect(CATALOG_BODIES.some((b) => b.brand === brand), brand).toBe(true);
    for (const brand of LENS_BRANDS) expect(CATALOG_LENSES.some((l) => l.brand === brand), brand).toBe(true);
  });

  it('Canon APS-C bodies use the 1.6 crop factor', () => {
    for (const b of CATALOG_BODIES.filter((x) => x.brand === 'canon' && x.sensor === 'aps_c')) expect(b.crop, b.name).toBe(1.6);
  });

  it('lenses are plausible and each fits at least one catalogue body', () => {
    const bodies = CATALOG_BODIES.map(asBody);
    for (const l of CATALOG_LENSES) {
      expect(LENS_BRANDS, l.name).toContain(l.brand);
      expect(MOUNTS, l.name).toContain(l.mount);
      expect(l.minFocal, l.name).toBeLessThanOrEqual(l.maxFocal);
      expect(l.maxAperture, l.name).toBeGreaterThanOrEqual(0.95);
      expect(l.maxAperture, l.name).toBeLessThanOrEqual(11);
      expect(bodies.some((b) => lensFits(b, asLens(l))), `${l.name} (${l.mount})`).toBe(true);
    }
  });
});

describe('mounts and crop with catalogue gear', () => {
  it('Canon APS-C DSLRs take EF and EF-S lenses, full-frame EF bodies only EF', () => {
    const d90 = bodyNamed('EOS 90D');
    const d5 = bodyNamed('EOS 5D Mark IV');
    expect(lensFits(d90, lensNamed('EF 70-200mm f/4L IS II USM'))).toBe(true);
    expect(lensFits(d90, lensNamed('EF-S 10-18mm f/4.5-5.6 IS STM'))).toBe(true);
    expect(lensFits(d5, lensNamed('EF-S 10-18mm f/4.5-5.6 IS STM'))).toBe(false);
  });

  it('Canon R7 with the RF 100-500mm reaches 800 mm equivalent', () => {
    const gear: Gear = { bodies: [bodyNamed('EOS R7')], lenses: [lensNamed('RF 100-500mm F4.5-7.1 L IS USM')], accessories: [] };
    expect(combos(gear)[0]?.eqMax).toBe(800);
    expect(coverage(gear).wildlife.status).toBe('ready');
  });

  it('a Fujifilm kit: X-T5 + XF 16-55 + XF 100-400 + tripod covers landscape, astro (limited) and wildlife', () => {
    const gear: Gear = {
      bodies: [bodyNamed('X-T5'), bodyNamed('X100VI')],
      lenses: [lensNamed('XF 16-55mm F2.8 R LM WR'), lensNamed('XF 100-400mm F4.5-5.6 R LM OIS WR')],
      accessories: ['tripod'],
    };
    const cov = coverage(gear);
    expect(cov.landscape.status).toBe('ready');
    expect(cov.wildlife.status).toBe('ready');
    expect(cov.street.status).toBe('ready');
    // 16 mm × 1.5 = 24 mm equivalent at f/2.8: ready for astro.
    expect(cov.astro.status).toBe('ready');
  });
});
