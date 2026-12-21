// How a body or lens looks in the drawings: brand, camera shape, silver top plate, white tele lens. Derived from the
// catalogue entry or the name, so gear entered by hand gets a picture too.

import type { Body, Lens } from '../engine/types';
import { CATALOG_BODIES, CATALOG_LENSES, type LensBrand } from './gearCatalog';

const BRAND_BY_ID = new Map<string, LensBrand>([...CATALOG_BODIES, ...CATALOG_LENSES].map((i) => [i.id, i.brand]));

const BRAND_BY_NAME: [RegExp, LensBrand][] = [
  [/\bsigma\b/i, 'sigma'],
  [/\btamron\b/i, 'tamron'],
  [/\bviltrox\b/i, 'viltrox'],
  [/\b(samyang|rokinon)\b/i, 'samyang'],
  [/\b(laowa|venus)\b/i, 'laowa'],
  [/fuji|\b(XF|XC|GF)\s?\d|\b(X-[A-Z]|X\d{2,3}[A-Z]|GFX)/i, 'fujifilm'],
  [/nikon|nikkor/i, 'nikon'],
  [/canon|\bEOS\b|\bpowershot\b|\b(RF|EF)(-S|-M)?\s?\d/i, 'canon'],
  [/\bsony\b|\b(FE|E)\s\d|[αa]7\s?[RSC]?\b|\bRX1/i, 'sony'],
  [/olympus|om system|zuiko|\bOM-\d/i, 'om'],
];
const BRAND_BY_MOUNT: [RegExp, LensBrand][] = [
  [/fuji/i, 'fujifilm'],
  [/nikon/i, 'nikon'],
  [/canon/i, 'canon'],
  [/sony/i, 'sony'],
  [/four thirds|mft/i, 'om'],
];

export function brandOf(item: { name: string; mount: string; catalogId?: string }): LensBrand | undefined {
  const known = item.catalogId ? BRAND_BY_ID.get(item.catalogId) : undefined;
  return known ?? BRAND_BY_NAME.find(([re]) => re.test(item.name))?.[1] ?? BRAND_BY_MOUNT.find(([re]) => re.test(item.mount))?.[1];
}

export type BodyShape = 'slr' | 'dslr' | 'flat' | 'compact';

export function bodyShape(b: Pick<Body, 'name' | 'mount' | 'fixedLens'>): BodyShape {
  const n = b.name;
  if (/RX10\b/.test(n)) return 'slr';
  if (b.fixedLens) return /\bX100|GFX100RF/i.test(n) ? 'flat' : 'compact';
  if (/^(Nikon F|Canon EF(-S)?)$/i.test(b.mount.trim())) return 'dslr';
  // Rangefinder style: no hump over the lens.
  if (/\bX-(Pro|E|M|A)\d|GFX ?50R|\bPEN\b|[αa](5\d{3}|6\d{3}|7C)|ZV-E|\bFX\d|EOS M(3|6|1\d\d|10|200)\b|Z 30\b/i.test(n)) return 'flat';
  return 'slr';
}

/** Classic look with a silver top plate. */
export const isRetro = (name: string): boolean => /\bX-(T\d+|E\d|Pro\d|M5)|\bX100|\bZ ?fc?\b|\bPEN\b|\bOM-3\b/i.test(name);

/** Big white tele lenses. */
export const isWhiteLens = (l: Pick<Lens, 'name' | 'maxFocal'>): boolean =>
  l.maxFocal >= 200 && (/\b(RF|EF)\b.*\bL\b/.test(l.name) || /\b(FE)\b.*\b(GM|G)\b/.test(l.name) || /XF ?(150-600|200mm|500mm)/i.test(l.name) || /M\.?Zuiko.*(150-400|300mm|50-200)/i.test(l.name));
