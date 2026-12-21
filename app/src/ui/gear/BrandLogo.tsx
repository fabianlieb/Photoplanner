// A brand's wordmark at a given height; brands without a free logo get their name as text.

import { BRAND_LABEL, type LensBrand } from '../../data/gearCatalog';
import { BRAND_MARKS } from './brandMarks';

const TEXT: Partial<Record<LensBrand, string>> = { om: 'OM SYSTEM', viltrox: 'VILTROX', samyang: 'SAMYANG' };

/** Wordmarks have different proportions; the factor makes them look equally big. */
const SCALE: Partial<Record<LensBrand, number>> = { nikon: 1.25, canon: 1.05, sony: 0.95, fujifilm: 0.95, laowa: 1.15, tamron: 0.9, sigma: 0.95 };

export function BrandLogo({ brand, height = 14 }: { brand: LensBrand; height?: number }) {
  const mark = BRAND_MARKS[brand];
  const h = height * (SCALE[brand] ?? 1);
  if (!mark) {
    return (
      <span className="brand-text" style={{ fontSize: height * 1.05 }}>
        {TEXT[brand] ?? BRAND_LABEL[brand]}
      </span>
    );
  }
  const [, , w = 1, vh = 1] = mark.viewBox.split(' ').map(Number);
  const svg = (
    <svg className="brand-logo" viewBox={mark.viewBox} width={(h * w) / vh} height={h} role="img" aria-label={BRAND_LABEL[brand]}>
      <path fillRule="evenodd" fill={mark.color} d={mark.d} />
    </svg>
  );
  // Nikon's wordmark stands on yellow.
  return brand === 'nikon' ? <span className="brand-nikon">{svg}</span> : svg;
}
