// The model without the brand, where the logo already says it: «Fujifilm X-T5» → «X-T5».

import type { LensBrand } from '../../data/gearCatalog';

const PREFIX: Record<LensBrand, RegExp> = {
  fujifilm: /^fuji(film)?\s+/i,
  nikon: /^nikon\s+/i,
  canon: /^canon\s+/i,
  sony: /^sony\s+/i,
  om: /^om system\s+/i,
  sigma: /^sigma\s+/i,
  tamron: /^tamron\s+/i,
  viltrox: /^viltrox\s+/i,
  samyang: /^samyang\s+/i,
  laowa: /^laowa\s+/i,
};

export const modelName = (name: string, brand: LensBrand | undefined): string => (brand && name.replace(PREFIX[brand], '')) || name;
