// Gear logic: which body + lens combinations exist, what they cover per genre, which kit to pack for a
// shoot and starting settings (incl. the NPF rule for sharp stars).

import { THRESHOLDS } from './thresholds';
import type { Accessory, Body, Gear, Genre, KitItem, Lens, LightWindow, SettingLine, Spot, Text } from './types';

const G = THRESHOLDS.gear;

/** A body with a lens that fits it (or its fixed lens), in full-frame-equivalent focal lengths. */
export interface Combo {
  body: Body;
  lens?: Lens;
  name: string;
  /** Real focal lengths. */
  minFocal: number;
  maxFocal: number;
  /** Equivalent focal lengths (× crop factor). */
  eqMin: number;
  eqMax: number;
  maxAperture: number;
  macro: boolean;
}

/** Crop factor of a body: its own (Canon APS-C 1.6) or the default of its sensor format. */
export const cropFactor = (body: Pick<Body, 'sensor' | 'crop'>): number => body.crop ?? G.cropFactor[body.sensor];

const normalizeMount = (m: string) => m.trim().toLowerCase().replace(/[\s-]+/g, '');

/** Body mounts that also take lenses of other mounts (Canon APS-C DSLRs take EF and EF-S lenses). */
const ALSO_ACCEPTS: Record<string, string[]> = { canonefs: ['canonef'] };

export function lensFits(body: Body, lens: Lens): boolean {
  if (body.fixedLens) return false;
  const b = normalizeMount(body.mount);
  const l = normalizeMount(lens.mount);
  return b !== '' && (b === l || (ALSO_ACCEPTS[b]?.includes(l) ?? false));
}

export function combos(gear: Gear): Combo[] {
  const out: Combo[] = [];
  for (const body of gear.bodies) {
    const crop = cropFactor(body);
    if (body.fixedLens) {
      const f = body.fixedLens;
      out.push({
        body,
        name: body.name,
        minFocal: f.minFocal,
        maxFocal: f.maxFocal,
        eqMin: Math.round(f.minFocal * crop),
        eqMax: Math.round(f.maxFocal * crop),
        maxAperture: f.maxAperture,
        macro: false,
      });
      continue;
    }
    for (const lens of gear.lenses) {
      if (!lensFits(body, lens)) continue;
      out.push({
        body,
        lens,
        name: `${body.name} + ${lens.name}`,
        minFocal: lens.minFocal,
        maxFocal: lens.maxFocal,
        eqMin: Math.round(lens.minFocal * crop),
        eqMax: Math.round(lens.maxFocal * crop),
        maxAperture: lens.maxAperture,
        macro: lens.macro === true,
      });
    }
  }
  return out;
}

export type CoverageStatus = 'ready' | 'limited' | 'none';

export interface Coverage {
  status: CoverageStatus;
  text: Text;
}

const has = (gear: Gear, a: Accessory) => gear.accessories.includes(a);

/** Longest equivalent focal length of all combos. */
export function longestEq(gear: Gear): number {
  return Math.max(0, ...combos(gear).map((c) => c.eqMax));
}

export function coverage(gear: Gear): Record<Genre, Coverage> {
  const cs = combos(gear);
  const tripod = has(gear, 'tripod');
  const widest = Math.min(Infinity, ...cs.map((c) => c.eqMin));

  // Landscape
  let landscape: Coverage;
  if (cs.length === 0) landscape = { status: 'none', text: { key: 'cover.noCamera' } };
  else if (widest <= G.landscape.wideEq && tripod) landscape = { status: 'ready', text: { key: 'cover.landscapeReady', params: { eq: widest } } };
  else if (widest <= G.landscape.anyEq) landscape = { status: tripod ? 'ready' : 'limited', text: { key: tripod ? 'cover.landscapeReady' : 'cover.landscapeNoTripod', params: { eq: widest } } };
  else landscape = { status: 'limited', text: { key: 'cover.landscapeNotWide', params: { eq: widest } } };

  // Astro
  const astroReady = cs.filter((c) => c.eqMin <= G.astro.wideEq && c.maxAperture <= G.astro.aperture);
  const astroLimited = cs.filter((c) => c.eqMin <= G.astro.limitedWideEq && c.maxAperture <= G.astro.limitedAperture);
  let astro: Coverage;
  if (!tripod) astro = { status: 'none', text: { key: 'cover.astroNoTripod' } };
  else if (astroReady.length > 0) {
    const best = bestAstroCombo(astroReady);
    astro = { status: 'ready', text: { key: 'cover.astroReady', params: { eq: best.eqMin, f: best.maxAperture, s: npfSeconds(best.body, best.minFocal, best.maxAperture) } } };
  } else if (astroLimited.length > 0) astro = { status: 'limited', text: { key: 'cover.astroLimited' } };
  else astro = { status: 'none', text: { key: 'cover.astroNone' } };

  // Wildlife
  const longest = Math.max(0, ...cs.map((c) => c.eqMax));
  const wildlife: Coverage =
    longest >= G.wildlife.readyEq
      ? { status: 'ready', text: { key: 'cover.wildlifeReady', params: { eq: longest } } }
      : longest >= G.wildlife.limitedEq
        ? { status: 'limited', text: { key: 'cover.wildlifeLimited', params: { eq: longest } } }
        : { status: 'none', text: { key: 'cover.wildlifeNone' } };

  // Street
  const streetCombos = cs.filter((c) => c.eqMin <= G.street.maxEq && c.eqMax >= G.street.minEq);
  const street: Coverage =
    streetCombos.length > 0
      ? { status: 'ready', text: { key: 'cover.streetReady', params: { name: smallestStreetCombo(streetCombos).name } } }
      : cs.length > 0
        ? { status: 'limited', text: { key: 'cover.streetLimited' } }
        : { status: 'none', text: { key: 'cover.noCamera' } };

  return { landscape, astro, wildlife, street };
}

/** Focal-length gaps between the lenses (equivalent mm), for the gear screen. */
export function focalGaps(gear: Gear): { from: number; to: number }[] {
  const ranges = combos(gear)
    .map((c) => [c.eqMin, c.eqMax] as const)
    .sort((a, b) => a[0] - b[0]);
  const gaps: { from: number; to: number }[] = [];
  let reach = ranges[0]?.[1] ?? 0;
  for (const [min, max] of ranges.slice(1)) {
    // Ignore tiny gaps (e.g. 70 → 75 mm): a step of 15 % or less is no real gap.
    if (min > reach * 1.15) gaps.push({ from: reach, to: min });
    reach = Math.max(reach, max);
  }
  return gaps;
}

// ---------------------------------------------------------------------------
// NPF rule: longest exposure for pin-point stars, seconds.
// t = (35 × N + 30 × p) / f, with N = f-number, p = pixel pitch in µm, f = real focal length in mm.

export function pixelPitchMicrons(body: Body): number {
  // A body with its own crop factor (Canon APS-C): width from the crop, else from the format.
  const width = body.crop ? 36 / body.crop : G.sensorWidthMm[body.sensor];
  const aspect = G.aspect[body.sensor];
  const horizontalPixels = Math.sqrt(Math.max(1, body.megapixels) * 1e6 * aspect);
  return (width / horizontalPixels) * 1000;
}

export function npfSeconds(body: Body, focal: number, aperture: number): number {
  return Math.max(1, Math.round((35 * aperture + 30 * pixelPitchMicrons(body)) / focal));
}

function bestAstroCombo(cs: Combo[]): Combo {
  // Most light: shortest focal and widest aperture; prefer larger sensors.
  return [...cs].sort((a, b) => a.eqMin - b.eqMin || a.maxAperture - b.maxAperture || cropFactor(a.body) - cropFactor(b.body))[0] as Combo;
}

function smallestStreetCombo(cs: Combo[]): Combo {
  // A compact with a fixed lens first (small and quiet), then the combo closest to 35 mm.
  return [...cs].sort((a, b) => Number(!!b.body.fixedLens) - Number(!!a.body.fixedLens) || Math.abs(a.eqMin - 35) - Math.abs(b.eqMin - 35))[0] as Combo;
}

// ---------------------------------------------------------------------------
// Can the gear do this genre at this spot?

export type GearExclusion = 'noGear' | 'focalTooShort' | undefined;

export function gearExclusion(gear: Gear, genre: Genre, spot: Spot): GearExclusion {
  const cov = coverage(gear)[genre];
  if (cov.status === 'none') return 'noGear';
  if (genre === 'wildlife') {
    const need = spot.genres.wildlife?.minFocalEq;
    if (need !== undefined && longestEq(gear) < need) return 'focalTooShort';
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Kit for a shoot

const bodyItem = (b: Body, why?: Text): KitItem => ({ kind: 'body', ref: b.id, name: b.name, ...(why ? { why } : {}) });
const lensItem = (l: Lens, why?: Text): KitItem => ({ kind: 'lens', ref: l.id, name: l.name, ...(why ? { why } : {}) });
const accItem = (a: Accessory, why?: Text): KitItem => ({ kind: 'accessory', ref: a, name: a, ...(why ? { why } : {}) });

export interface KitContext {
  genre: Genre;
  window: LightWindow;
  spot: Spot;
  /** Month 1–12 of the shoot. */
  month: number;
}

export interface Kit {
  items: KitItem[];
  settings: SettingLine[];
}

export function kitFor(gear: Gear, ctx: KitContext): Kit {
  const cs = combos(gear);
  if (cs.length === 0) return { items: [], settings: [] };
  const items: KitItem[] = [];
  const settings: SettingLine[] = [];
  const { genre, window, spot } = ctx;
  const addCombo = (c: Combo, why?: Text) => {
    if (!items.some((i) => i.kind === 'body' && i.ref === c.body.id)) items.push(bodyItem(c.body));
    if (c.lens && !items.some((i) => i.kind === 'lens' && i.ref === c.lens?.id)) items.push(lensItem(c.lens, why));
    else if (!c.lens && why) {
      const body = items.find((i) => i.kind === 'body' && i.ref === c.body.id);
      if (body && !body.why) body.why = why;
    }
  };

  if (genre === 'landscape') {
    // Main body: the full-frame / highest resolution one with interchangeable lenses.
    const main = mainBody(cs);
    const own = cs.filter((c) => c.body.id === main.id);
    // Prefer a lens that covers ~24 mm equivalent (a wide zoom) over an ultra-wide prime.
    const covers24 = own.filter((c) => c.eqMin <= G.landscape.wideEq && c.eqMax >= G.landscape.wideEq);
    const wide = (covers24.length > 0 ? [...covers24].sort((a, b) => b.eqMax - b.eqMin - (a.eqMax - a.eqMin)) : [...own].sort((a, b) => a.eqMin - b.eqMin))[0] as Combo;
    addCombo(wide, { key: 'kit.wide', params: { from: wide.minFocal, to: Math.min(wide.maxFocal, Math.round(G.landscape.anyEq / cropFactor(main))) } });
    const tele = [...own].sort((a, b) => b.eqMax - a.eqMax)[0];
    if (tele && tele !== wide && tele.eqMax >= G.landscape.teleEq) addCombo(tele, { key: 'kit.tele', params: { from: Math.max(tele.minFocal, Math.round(G.landscape.teleEq / cropFactor(main))), to: tele.maxFocal } });
    const f = wideFocal(wide);
    const lowLight = window !== 'day';
    settings.push({ focal: f, aperture: 8, iso: '100', shutter: lowLight ? 'bracket' : 'auto', ...(lowLight ? { extra: { key: 'set.bracket' } } : {}) });
    if (tele && tele !== wide && tele.eqMax >= G.landscape.teleEq) settings.push({ focal: Math.min(tele.maxFocal, Math.max(tele.minFocal, Math.round(300 / cropFactor(main)))), aperture: 8, iso: '200', shutter: '1/250' });
    if (has(gear, 'tripod')) items.push(accItem('tripod', lowLight ? { key: 'kit.tripodBracket' } : undefined));
    if (has(gear, 'remote') && lowLight) items.push(accItem('remote'));
    if (window === 'day' && has(gear, 'polarizer')) items.push(accItem('polarizer', { key: 'kit.polarizer' }));
    if ((spot.calmWater || spot.highlights?.includes('waterfall')) && has(gear, 'nd10')) items.push(accItem('nd10', { key: 'kit.longExposure' }));
    else if ((spot.calmWater || spot.highlights?.includes('waterfall')) && has(gear, 'nd6')) items.push(accItem('nd6', { key: 'kit.longExposure' }));
  } else if (genre === 'astro') {
    const ok = cs.filter((c) => c.eqMin <= G.astro.limitedWideEq && c.maxAperture <= G.astro.limitedAperture);
    const best = bestAstroCombo(ok.length > 0 ? ok : cs);
    addCombo(best, { key: 'kit.astroLens' });
    const s = npfSeconds(best.body, best.minFocal, best.maxAperture);
    settings.push({ focal: best.minFocal, aperture: best.maxAperture, iso: best.maxAperture <= 2 ? '1600' : '3200', shutter: `${s} s`, extra: { key: 'set.npf', params: { s } } });
    if (has(gear, 'tripod')) items.push(accItem('tripod'));
    if (has(gear, 'remote')) items.push(accItem('remote'));
  } else if (genre === 'wildlife') {
    const best = [...cs].sort((a, b) => b.eqMax - a.eqMax || a.maxAperture - b.maxAperture)[0] as Combo;
    addCombo(best, { key: 'kit.wildlifeLens', params: { eq: best.eqMax } });
    settings.push({ focal: best.maxFocal, aperture: Math.max(best.maxAperture, 5.6), iso: 'auto', shutter: '1/1000', extra: { key: 'set.wildlife' } });
    if (has(gear, 'rain_cover')) items.push(accItem('rain_cover'));
  } else {
    const streetOk = cs.filter((c) => c.eqMin <= G.street.maxEq && c.eqMax >= G.street.minEq);
    const best = smallestStreetCombo(streetOk.length > 0 ? streetOk : cs);
    addCombo(best, best.body.fixedLens ? { key: 'kit.streetLens' } : { key: 'kit.street35' });
    const focal = Math.min(best.maxFocal, Math.max(best.minFocal, Math.round(35 / cropFactor(best.body))));
    if (window === 'night' || window === 'sunset') settings.push({ focal, aperture: best.maxAperture, iso: 'auto', shutter: '1/60', extra: { key: 'set.streetNight' } });
    else settings.push({ focal, aperture: 5.6, iso: 'auto', shutter: '1/250', extra: { key: 'set.streetDay' } });
  }

  // Getting there and back in the dark, slippery paths in winter.
  if (spot.walkMinutes > 0 && window !== 'day' && has(gear, 'headlamp')) items.push(accItem('headlamp', { key: 'kit.headlamp' }));
  const ms = G.microspikes;
  if (has(gear, 'microspikes') && (ms.months as readonly number[]).includes(ctx.month) && spot.walkMinutes >= ms.minWalk && spot.point.elevation >= ms.minElevation) {
    items.push(accItem('microspikes', { key: 'kit.microspikes' }));
  }
  return { items, settings };
}

function mainBody(cs: Combo[]): Body {
  const interchangeable = cs.filter((c) => !c.body.fixedLens);
  const pool = interchangeable.length > 0 ? interchangeable : cs;
  return [...pool].sort((a, b) => cropFactor(a.body) - cropFactor(b.body) || b.body.megapixels - a.body.megapixels)[0]?.body as Body;
}

function wideFocal(c: Combo): number {
  // Around 24 mm equivalent, within the lens range.
  const target = Math.round(24 / cropFactor(c.body));
  return Math.min(c.maxFocal, Math.max(c.minFocal, target));
}

/** Gear items that stay at home for this kit (for «Stays home: …»). */
export function staysHome(gear: Gear, kit: KitItem[]): string[] {
  const packed = new Set(kit.filter((k) => k.kind !== 'accessory').map((k) => k.ref));
  return [...gear.bodies.filter((b) => !packed.has(b.id)).map((b) => b.name), ...gear.lenses.filter((l) => !packed.has(l.id)).map((l) => l.name)];
}
