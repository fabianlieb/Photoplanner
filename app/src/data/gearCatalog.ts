// Catalogue of camera bodies and lenses to pick from in the Gear tab (brand → sensor size → model).
// Compiled from the makers' published specifications, status end of 2026: Fujifilm from the X-T1 (2014) on,
// Nikon, Canon, Sony and OM System / Olympus from 2014 on, plus popular third-party lenses.
// Anything missing can still be entered by hand. Focal lengths are real (not equivalent); the aperture is
// the widest one (at the short end for zooms). `macro` only for true 1:1 (or more) macro lenses.

import type { SensorFormat } from '../engine/types';

export type BodyBrand = 'fujifilm' | 'nikon' | 'canon' | 'sony' | 'om';
export type LensBrand = BodyBrand | 'sigma' | 'tamron' | 'viltrox' | 'samyang' | 'laowa';

export const BRAND_LABEL: Record<LensBrand, string> = {
  fujifilm: 'Fujifilm',
  nikon: 'Nikon',
  canon: 'Canon',
  sony: 'Sony',
  om: 'OM System / Olympus',
  sigma: 'Sigma',
  tamron: 'Tamron',
  viltrox: 'Viltrox',
  samyang: 'Samyang',
  laowa: 'Laowa',
};

export const BODY_BRANDS: BodyBrand[] = ['fujifilm', 'nikon', 'canon', 'sony', 'om'];
export const LENS_BRANDS: LensBrand[] = ['fujifilm', 'nikon', 'canon', 'sony', 'om', 'sigma', 'tamron', 'viltrox', 'samyang', 'laowa'];

export interface CatalogBody {
  id: string;
  brand: BodyBrand;
  name: string;
  year: number;
  sensor: SensorFormat;
  megapixels: number;
  /** Lens mount; empty for compacts with a fixed lens. */
  mount: string;
  /** Crop factor if it differs from the sensor format's default (Canon APS-C: 1.6). */
  crop?: number;
  fixedLens?: { minFocal: number; maxFocal: number; maxAperture: number };
}

export interface CatalogLens {
  id: string;
  brand: LensBrand;
  name: string;
  mount: string;
  /** Sensor format the lens is made for. */
  format: SensorFormat;
  minFocal: number;
  maxFocal: number;
  maxAperture: number;
  macro?: boolean;
}

// Mounts (lensFits in engine/gear.ts compares them without spaces and hyphens).
export const MOUNT = {
  fujiX: 'Fujifilm X',
  fujiG: 'Fujifilm G',
  nikonZ: 'Nikon Z',
  nikonF: 'Nikon F',
  canonRF: 'Canon RF',
  canonEF: 'Canon EF',
  canonEFS: 'Canon EF-S',
  canonEFM: 'Canon EF-M',
  sonyE: 'Sony E',
  mft: 'Micro Four Thirds',
} as const;
const { fujiX, fujiG, nikonZ, nikonF, canonRF, canonEF, canonEFS, canonEFM, sonyE, mft } = MOUNT;

const slug = (...parts: string[]) =>
  parts
    .join('-')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

type BodyExtra = Pick<CatalogBody, 'crop' | 'fixedLens'>;

function body(brand: BodyBrand, name: string, year: number, sensor: SensorFormat, megapixels: number, mount: string, extra: BodyExtra = {}): CatalogBody {
  return { id: slug(brand, name), brand, name, year, sensor, megapixels, mount, ...extra };
}

const fixed = (minFocal: number, maxFocal: number, maxAperture: number): BodyExtra => ({ fixedLens: { minFocal, maxFocal, maxAperture } });
const CANON_CROP: BodyExtra = { crop: 1.6 };

function lens(brand: LensBrand, name: string, mount: string, format: SensorFormat, minFocal: number, maxFocal: number, maxAperture: number, macro = false): CatalogLens {
  return { id: slug(brand, name, mount), brand, name, mount, format, minFocal, maxFocal, maxAperture, ...(macro ? { macro: true } : {}) };
}

/** A third-party lens made for several mounts: one entry per mount. */
function multi(brand: LensBrand, name: string, mounts: string[], format: SensorFormat, minFocal: number, maxFocal: number, maxAperture: number, macro = false): CatalogLens[] {
  return mounts.map((m) => lens(brand, name, m, format, minFocal, maxFocal, maxAperture, macro));
}

// ---------------------------------------------------------------------------
// Bodies

export const CATALOG_BODIES: CatalogBody[] = [
  // Fujifilm X (APS-C), from the X-T1 on
  body('fujifilm', 'X-T1', 2014, 'aps_c', 16.3, fujiX),
  body('fujifilm', 'X-T10', 2015, 'aps_c', 16.3, fujiX),
  body('fujifilm', 'X-A2', 2015, 'aps_c', 16.3, fujiX),
  body('fujifilm', 'X-E2S', 2016, 'aps_c', 16.3, fujiX),
  body('fujifilm', 'X-Pro2', 2016, 'aps_c', 24.3, fujiX),
  body('fujifilm', 'X-T2', 2016, 'aps_c', 24.3, fujiX),
  body('fujifilm', 'X-A3', 2016, 'aps_c', 24.2, fujiX),
  body('fujifilm', 'X-T20', 2017, 'aps_c', 24.3, fujiX),
  body('fujifilm', 'X-E3', 2017, 'aps_c', 24.3, fujiX),
  body('fujifilm', 'X-H1', 2018, 'aps_c', 24.3, fujiX),
  body('fujifilm', 'X-A5', 2018, 'aps_c', 24.2, fujiX),
  body('fujifilm', 'X-T100', 2018, 'aps_c', 24.2, fujiX),
  body('fujifilm', 'X-T3', 2018, 'aps_c', 26.1, fujiX),
  body('fujifilm', 'X-T30', 2019, 'aps_c', 26.1, fujiX),
  body('fujifilm', 'X-Pro3', 2019, 'aps_c', 26.1, fujiX),
  body('fujifilm', 'X-A7', 2019, 'aps_c', 24.2, fujiX),
  body('fujifilm', 'X-T4', 2020, 'aps_c', 26.1, fujiX),
  body('fujifilm', 'X-T200', 2020, 'aps_c', 24.2, fujiX),
  body('fujifilm', 'X-S10', 2020, 'aps_c', 26.1, fujiX),
  body('fujifilm', 'X-E4', 2021, 'aps_c', 26.1, fujiX),
  body('fujifilm', 'X-T30 II', 2021, 'aps_c', 26.1, fujiX),
  body('fujifilm', 'X-H2S', 2022, 'aps_c', 26.1, fujiX),
  body('fujifilm', 'X-H2', 2022, 'aps_c', 40.2, fujiX),
  body('fujifilm', 'X-T5', 2022, 'aps_c', 40.2, fujiX),
  body('fujifilm', 'X-S20', 2023, 'aps_c', 26.1, fujiX),
  body('fujifilm', 'X-T50', 2024, 'aps_c', 40.2, fujiX),
  body('fujifilm', 'X-M5', 2024, 'aps_c', 26.1, fujiX),
  body('fujifilm', 'X-E5', 2025, 'aps_c', 40.2, fujiX),
  body('fujifilm', 'X-T30 III', 2025, 'aps_c', 26.1, fujiX),
  // Fujifilm compacts
  body('fujifilm', 'X100T', 2014, 'aps_c', 16.3, '', fixed(23, 23, 2)),
  body('fujifilm', 'X70', 2016, 'aps_c', 16.3, '', fixed(18.5, 18.5, 2.8)),
  body('fujifilm', 'X100F', 2017, 'aps_c', 24.3, '', fixed(23, 23, 2)),
  body('fujifilm', 'XF10', 2018, 'aps_c', 24.2, '', fixed(18.5, 18.5, 2.8)),
  body('fujifilm', 'X100V', 2020, 'aps_c', 26.1, '', fixed(23, 23, 2)),
  body('fujifilm', 'X100VI', 2024, 'aps_c', 40.2, '', fixed(23, 23, 2)),
  body('fujifilm', 'X half', 2025, 'one_inch', 17.7, '', fixed(10.8, 10.8, 2.8)),
  // Fujifilm GFX (medium format)
  body('fujifilm', 'GFX 50S', 2017, 'medium_format', 51.4, fujiG),
  body('fujifilm', 'GFX 50R', 2018, 'medium_format', 51.4, fujiG),
  body('fujifilm', 'GFX 100', 2019, 'medium_format', 102, fujiG),
  body('fujifilm', 'GFX 100S', 2021, 'medium_format', 102, fujiG),
  body('fujifilm', 'GFX 50S II', 2021, 'medium_format', 51.4, fujiG),
  body('fujifilm', 'GFX 100 II', 2023, 'medium_format', 102, fujiG),
  body('fujifilm', 'GFX 100S II', 2024, 'medium_format', 102, fujiG),
  body('fujifilm', 'GFX100RF', 2025, 'medium_format', 102, '', fixed(35, 35, 4)),

  // Nikon Z full frame
  body('nikon', 'Z 7', 2018, 'full_frame', 45.7, nikonZ),
  body('nikon', 'Z 6', 2018, 'full_frame', 24.5, nikonZ),
  body('nikon', 'Z 5', 2020, 'full_frame', 24.3, nikonZ),
  body('nikon', 'Z 6II', 2020, 'full_frame', 24.5, nikonZ),
  body('nikon', 'Z 7II', 2020, 'full_frame', 45.7, nikonZ),
  body('nikon', 'Z 9', 2021, 'full_frame', 45.7, nikonZ),
  body('nikon', 'Z 8', 2023, 'full_frame', 45.7, nikonZ),
  body('nikon', 'Z f', 2023, 'full_frame', 24.5, nikonZ),
  body('nikon', 'Z 6III', 2024, 'full_frame', 24.5, nikonZ),
  body('nikon', 'Z 5II', 2025, 'full_frame', 24.5, nikonZ),
  // Nikon Z DX
  body('nikon', 'Z 50', 2019, 'aps_c', 20.9, nikonZ),
  body('nikon', 'Z fc', 2021, 'aps_c', 20.9, nikonZ),
  body('nikon', 'Z 30', 2022, 'aps_c', 20.9, nikonZ),
  body('nikon', 'Z 50II', 2024, 'aps_c', 20.9, nikonZ),
  // Nikon F (DSLR) full frame
  body('nikon', 'D750', 2014, 'full_frame', 24.3, nikonF),
  body('nikon', 'D810', 2014, 'full_frame', 36.3, nikonF),
  body('nikon', 'D5', 2016, 'full_frame', 20.8, nikonF),
  body('nikon', 'D850', 2017, 'full_frame', 45.7, nikonF),
  body('nikon', 'D6', 2020, 'full_frame', 20.8, nikonF),
  body('nikon', 'D780', 2020, 'full_frame', 24.5, nikonF),
  // Nikon F (DSLR) DX
  body('nikon', 'D3300', 2014, 'aps_c', 24.2, nikonF),
  body('nikon', 'D5500', 2015, 'aps_c', 24.2, nikonF),
  body('nikon', 'D7200', 2015, 'aps_c', 24.2, nikonF),
  body('nikon', 'D500', 2016, 'aps_c', 20.9, nikonF),
  body('nikon', 'D3400', 2016, 'aps_c', 24.2, nikonF),
  body('nikon', 'D5600', 2016, 'aps_c', 24.2, nikonF),
  body('nikon', 'D7500', 2017, 'aps_c', 20.9, nikonF),
  body('nikon', 'D3500', 2018, 'aps_c', 24.2, nikonF),

  // Canon RF full frame
  body('canon', 'EOS R', 2018, 'full_frame', 30.3, canonRF),
  body('canon', 'EOS RP', 2019, 'full_frame', 26.2, canonRF),
  body('canon', 'EOS R5', 2020, 'full_frame', 45, canonRF),
  body('canon', 'EOS R6', 2020, 'full_frame', 20.1, canonRF),
  body('canon', 'EOS R3', 2021, 'full_frame', 24.1, canonRF),
  body('canon', 'EOS R6 Mark II', 2022, 'full_frame', 24.2, canonRF),
  body('canon', 'EOS R8', 2023, 'full_frame', 24.2, canonRF),
  body('canon', 'EOS R1', 2024, 'full_frame', 24.2, canonRF),
  body('canon', 'EOS R5 Mark II', 2024, 'full_frame', 45, canonRF),
  body('canon', 'EOS R6 Mark III', 2025, 'full_frame', 32.5, canonRF),
  // Canon RF APS-C
  body('canon', 'EOS R7', 2022, 'aps_c', 32.5, canonRF, CANON_CROP),
  body('canon', 'EOS R10', 2022, 'aps_c', 24.2, canonRF, CANON_CROP),
  body('canon', 'EOS R50', 2023, 'aps_c', 24.2, canonRF, CANON_CROP),
  body('canon', 'EOS R100', 2023, 'aps_c', 24.1, canonRF, CANON_CROP),
  // Canon EF (DSLR) full frame
  body('canon', 'EOS 5DS', 2015, 'full_frame', 50.6, canonEF),
  body('canon', 'EOS 5DS R', 2015, 'full_frame', 50.6, canonEF),
  body('canon', 'EOS-1D X Mark II', 2016, 'full_frame', 20.2, canonEF),
  body('canon', 'EOS 5D Mark IV', 2016, 'full_frame', 30.4, canonEF),
  body('canon', 'EOS 6D Mark II', 2017, 'full_frame', 26.2, canonEF),
  body('canon', 'EOS-1D X Mark III', 2020, 'full_frame', 20.1, canonEF),
  // Canon EF-S (DSLR) APS-C
  body('canon', 'EOS 7D Mark II', 2014, 'aps_c', 20.2, canonEFS, CANON_CROP),
  body('canon', 'EOS 760D', 2015, 'aps_c', 24.2, canonEFS, CANON_CROP),
  body('canon', 'EOS 80D', 2016, 'aps_c', 24.2, canonEFS, CANON_CROP),
  body('canon', 'EOS 1300D', 2016, 'aps_c', 18, canonEFS, CANON_CROP),
  body('canon', 'EOS 77D', 2017, 'aps_c', 24.2, canonEFS, CANON_CROP),
  body('canon', 'EOS 800D', 2017, 'aps_c', 24.2, canonEFS, CANON_CROP),
  body('canon', 'EOS 200D', 2017, 'aps_c', 24.2, canonEFS, CANON_CROP),
  body('canon', 'EOS 2000D', 2018, 'aps_c', 24.1, canonEFS, CANON_CROP),
  body('canon', 'EOS 4000D', 2018, 'aps_c', 18, canonEFS, CANON_CROP),
  body('canon', 'EOS 90D', 2019, 'aps_c', 32.5, canonEFS, CANON_CROP),
  body('canon', 'EOS 250D', 2019, 'aps_c', 24.1, canonEFS, CANON_CROP),
  body('canon', 'EOS 850D', 2020, 'aps_c', 24.1, canonEFS, CANON_CROP),
  // Canon EF-M APS-C
  body('canon', 'EOS M3', 2015, 'aps_c', 24.2, canonEFM, CANON_CROP),
  body('canon', 'EOS M10', 2015, 'aps_c', 18, canonEFM, CANON_CROP),
  body('canon', 'EOS M5', 2016, 'aps_c', 24.2, canonEFM, CANON_CROP),
  body('canon', 'EOS M6', 2017, 'aps_c', 24.2, canonEFM, CANON_CROP),
  body('canon', 'EOS M100', 2017, 'aps_c', 24.2, canonEFM, CANON_CROP),
  body('canon', 'EOS M50', 2018, 'aps_c', 24.1, canonEFM, CANON_CROP),
  body('canon', 'EOS M6 Mark II', 2019, 'aps_c', 32.5, canonEFM, CANON_CROP),
  body('canon', 'EOS M200', 2019, 'aps_c', 24.1, canonEFM, CANON_CROP),
  body('canon', 'EOS M50 Mark II', 2020, 'aps_c', 24.1, canonEFM, CANON_CROP),
  // Canon compacts (1-inch)
  body('canon', 'PowerShot G7 X Mark III', 2019, 'one_inch', 20.1, '', fixed(8.8, 36.8, 1.8)),
  body('canon', 'PowerShot G5 X Mark II', 2019, 'one_inch', 20.1, '', fixed(8.8, 44, 1.8)),

  // Sony E full frame
  body('sony', 'α7 II', 2014, 'full_frame', 24.3, sonyE),
  body('sony', 'α7R II', 2015, 'full_frame', 42.4, sonyE),
  body('sony', 'α7S II', 2015, 'full_frame', 12.2, sonyE),
  body('sony', 'α9', 2017, 'full_frame', 24.2, sonyE),
  body('sony', 'α7R III', 2017, 'full_frame', 42.4, sonyE),
  body('sony', 'α7 III', 2018, 'full_frame', 24.2, sonyE),
  body('sony', 'α7R IV', 2019, 'full_frame', 61, sonyE),
  body('sony', 'α9 II', 2019, 'full_frame', 24.2, sonyE),
  body('sony', 'α7S III', 2020, 'full_frame', 12.1, sonyE),
  body('sony', 'α7C', 2020, 'full_frame', 24.2, sonyE),
  body('sony', 'α1', 2021, 'full_frame', 50.1, sonyE),
  body('sony', 'FX3', 2021, 'full_frame', 12.1, sonyE),
  body('sony', 'α7 IV', 2021, 'full_frame', 33, sonyE),
  body('sony', 'α7R V', 2022, 'full_frame', 61, sonyE),
  body('sony', 'α7C II', 2023, 'full_frame', 33, sonyE),
  body('sony', 'α7CR', 2023, 'full_frame', 61, sonyE),
  body('sony', 'α9 III', 2023, 'full_frame', 24.6, sonyE),
  body('sony', 'α1 II', 2024, 'full_frame', 50.1, sonyE),
  body('sony', 'α7 V', 2025, 'full_frame', 33, sonyE),
  // Sony E APS-C
  body('sony', 'α5100', 2014, 'aps_c', 24.3, sonyE),
  body('sony', 'α6000', 2014, 'aps_c', 24.3, sonyE),
  body('sony', 'α6300', 2016, 'aps_c', 24.2, sonyE),
  body('sony', 'α6500', 2016, 'aps_c', 24.2, sonyE),
  body('sony', 'α6100', 2019, 'aps_c', 24.2, sonyE),
  body('sony', 'α6400', 2019, 'aps_c', 24.2, sonyE),
  body('sony', 'α6600', 2019, 'aps_c', 24.2, sonyE),
  body('sony', 'ZV-E10', 2021, 'aps_c', 24.2, sonyE),
  body('sony', 'FX30', 2022, 'aps_c', 26, sonyE),
  body('sony', 'α6700', 2023, 'aps_c', 26, sonyE),
  body('sony', 'ZV-E10 II', 2024, 'aps_c', 26, sonyE),
  // Sony compacts
  body('sony', 'RX100 III', 2014, 'one_inch', 20.1, '', fixed(8.8, 25.7, 1.8)),
  body('sony', 'RX100 IV', 2015, 'one_inch', 20.1, '', fixed(8.8, 25.7, 1.8)),
  body('sony', 'RX1R II', 2015, 'full_frame', 42.4, '', fixed(35, 35, 2)),
  body('sony', 'RX10 III', 2016, 'one_inch', 20.1, '', fixed(8.8, 220, 2.4)),
  body('sony', 'RX100 V', 2016, 'one_inch', 20.1, '', fixed(8.8, 25.7, 1.8)),
  body('sony', 'RX10 IV', 2017, 'one_inch', 20.1, '', fixed(8.8, 220, 2.4)),
  body('sony', 'RX100 VI', 2018, 'one_inch', 20.1, '', fixed(9, 72, 2.8)),
  body('sony', 'RX100 VII', 2019, 'one_inch', 20.1, '', fixed(9, 72, 2.8)),
  body('sony', 'ZV-1', 2020, 'one_inch', 20.1, '', fixed(9.4, 25.7, 1.8)),
  body('sony', 'RX1R III', 2025, 'full_frame', 61, '', fixed(35, 35, 2)),

  // OM System / Olympus (Micro Four Thirds)
  body('om', 'Olympus OM-D E-M5 Mark II', 2015, 'mft', 16.1, mft),
  body('om', 'Olympus OM-D E-M10 Mark II', 2015, 'mft', 16.1, mft),
  body('om', 'Olympus PEN-F', 2016, 'mft', 20.3, mft),
  body('om', 'Olympus OM-D E-M1 Mark II', 2016, 'mft', 20.4, mft),
  body('om', 'Olympus OM-D E-M10 Mark III', 2017, 'mft', 16.1, mft),
  body('om', 'Olympus PEN E-PL9', 2018, 'mft', 16.1, mft),
  body('om', 'Olympus OM-D E-M1X', 2019, 'mft', 20.4, mft),
  body('om', 'Olympus OM-D E-M5 Mark III', 2019, 'mft', 20.4, mft),
  body('om', 'Olympus PEN E-PL10', 2019, 'mft', 16.1, mft),
  body('om', 'Olympus OM-D E-M1 Mark III', 2020, 'mft', 20.4, mft),
  body('om', 'Olympus OM-D E-M10 Mark IV', 2020, 'mft', 20.3, mft),
  body('om', 'Olympus PEN E-P7', 2021, 'mft', 20.3, mft),
  body('om', 'OM System OM-1', 2022, 'mft', 20.4, mft),
  body('om', 'OM System OM-5', 2022, 'mft', 20.4, mft),
  body('om', 'OM System OM-1 Mark II', 2024, 'mft', 20.4, mft),
  body('om', 'OM System OM-3', 2025, 'mft', 20.4, mft),
  body('om', 'OM System OM-5 Mark II', 2025, 'mft', 20.4, mft),

];

// ---------------------------------------------------------------------------
// Lenses

export const CATALOG_LENSES: CatalogLens[] = [
  // Fujifilm XF / XC (APS-C)
  lens('fujifilm', 'XF 8mm F3.5 R WR', fujiX, 'aps_c', 8, 8, 3.5),
  lens('fujifilm', 'XF 14mm F2.8 R', fujiX, 'aps_c', 14, 14, 2.8),
  lens('fujifilm', 'XF 16mm F1.4 R WR', fujiX, 'aps_c', 16, 16, 1.4),
  lens('fujifilm', 'XF 16mm F2.8 R WR', fujiX, 'aps_c', 16, 16, 2.8),
  lens('fujifilm', 'XF 18mm F1.4 R LM WR', fujiX, 'aps_c', 18, 18, 1.4),
  lens('fujifilm', 'XF 18mm F2 R', fujiX, 'aps_c', 18, 18, 2),
  lens('fujifilm', 'XF 23mm F1.4 R', fujiX, 'aps_c', 23, 23, 1.4),
  lens('fujifilm', 'XF 23mm F1.4 R LM WR', fujiX, 'aps_c', 23, 23, 1.4),
  lens('fujifilm', 'XF 23mm F2 R WR', fujiX, 'aps_c', 23, 23, 2),
  lens('fujifilm', 'XF 23mm F2.8 R WR', fujiX, 'aps_c', 23, 23, 2.8),
  lens('fujifilm', 'XF 27mm F2.8 R WR', fujiX, 'aps_c', 27, 27, 2.8),
  lens('fujifilm', 'XF 30mm F2.8 R LM WR Macro', fujiX, 'aps_c', 30, 30, 2.8, true),
  lens('fujifilm', 'XF 33mm F1.4 R LM WR', fujiX, 'aps_c', 33, 33, 1.4),
  lens('fujifilm', 'XF 35mm F1.4 R', fujiX, 'aps_c', 35, 35, 1.4),
  lens('fujifilm', 'XF 35mm F2 R WR', fujiX, 'aps_c', 35, 35, 2),
  lens('fujifilm', 'XC 35mm F2', fujiX, 'aps_c', 35, 35, 2),
  lens('fujifilm', 'XF 50mm F1.0 R WR', fujiX, 'aps_c', 50, 50, 1),
  lens('fujifilm', 'XF 50mm F2 R WR', fujiX, 'aps_c', 50, 50, 2),
  lens('fujifilm', 'XF 56mm F1.2 R', fujiX, 'aps_c', 56, 56, 1.2),
  lens('fujifilm', 'XF 56mm F1.2 R WR', fujiX, 'aps_c', 56, 56, 1.2),
  lens('fujifilm', 'XF 60mm F2.4 R Macro', fujiX, 'aps_c', 60, 60, 2.4),
  lens('fujifilm', 'XF 80mm F2.8 R LM OIS WR Macro', fujiX, 'aps_c', 80, 80, 2.8, true),
  lens('fujifilm', 'XF 90mm F2 R LM WR', fujiX, 'aps_c', 90, 90, 2),
  lens('fujifilm', 'XF 200mm F2 R LM OIS WR', fujiX, 'aps_c', 200, 200, 2),
  lens('fujifilm', 'XF 8-16mm F2.8 R LM WR', fujiX, 'aps_c', 8, 16, 2.8),
  lens('fujifilm', 'XF 10-24mm F4 R OIS WR', fujiX, 'aps_c', 10, 24, 4),
  lens('fujifilm', 'XC 15-45mm F3.5-5.6 OIS PZ', fujiX, 'aps_c', 15, 45, 3.5),
  lens('fujifilm', 'XC 13-33mm F3.5-6.3 OIS', fujiX, 'aps_c', 13, 33, 3.5),
  lens('fujifilm', 'XC 16-50mm F3.5-5.6 OIS II', fujiX, 'aps_c', 16, 50, 3.5),
  lens('fujifilm', 'XF 16-50mm F2.8-4.8 R LM WR', fujiX, 'aps_c', 16, 50, 2.8),
  lens('fujifilm', 'XF 16-55mm F2.8 R LM WR', fujiX, 'aps_c', 16, 55, 2.8),
  lens('fujifilm', 'XF 16-55mm F2.8 R LM WR II', fujiX, 'aps_c', 16, 55, 2.8),
  lens('fujifilm', 'XF 16-80mm F4 R OIS WR', fujiX, 'aps_c', 16, 80, 4),
  lens('fujifilm', 'XF 18-55mm F2.8-4 R LM OIS', fujiX, 'aps_c', 18, 55, 2.8),
  lens('fujifilm', 'XF 18-120mm F4 LM PZ WR', fujiX, 'aps_c', 18, 120, 4),
  lens('fujifilm', 'XF 18-135mm F3.5-5.6 R LM OIS WR', fujiX, 'aps_c', 18, 135, 3.5),
  lens('fujifilm', 'XF 50-140mm F2.8 R LM OIS WR', fujiX, 'aps_c', 50, 140, 2.8),
  lens('fujifilm', 'XC 50-230mm F4.5-6.7 OIS II', fujiX, 'aps_c', 50, 230, 4.5),
  lens('fujifilm', 'XF 55-200mm F3.5-4.8 R LM OIS', fujiX, 'aps_c', 55, 200, 3.5),
  lens('fujifilm', 'XF 70-300mm F4-5.6 R LM OIS WR', fujiX, 'aps_c', 70, 300, 4),
  lens('fujifilm', 'XF 100-400mm F4.5-5.6 R LM OIS WR', fujiX, 'aps_c', 100, 400, 4.5),
  lens('fujifilm', 'XF 150-600mm F5.6-8 R LM OIS WR', fujiX, 'aps_c', 150, 600, 5.6),
  lens('fujifilm', 'XF 500mm F5.6 R LM OIS WR', fujiX, 'aps_c', 500, 500, 5.6),
  // Fujifilm GF (medium format)
  lens('fujifilm', 'GF 20-35mm F4 R WR', fujiG, 'medium_format', 20, 35, 4),
  lens('fujifilm', 'GF 23mm F4 R LM WR', fujiG, 'medium_format', 23, 23, 4),
  lens('fujifilm', 'GF 30mm F3.5 R WR', fujiG, 'medium_format', 30, 30, 3.5),
  lens('fujifilm', 'GF 32-64mm F4 R LM WR', fujiG, 'medium_format', 32, 64, 4),
  lens('fujifilm', 'GF 35-70mm F4.5-5.6 WR', fujiG, 'medium_format', 35, 70, 4.5),
  lens('fujifilm', 'GF 45mm F2.8 R WR', fujiG, 'medium_format', 45, 45, 2.8),
  lens('fujifilm', 'GF 45-100mm F4 R LM OIS WR', fujiG, 'medium_format', 45, 100, 4),
  lens('fujifilm', 'GF 50mm F3.5 R LM WR', fujiG, 'medium_format', 50, 50, 3.5),
  lens('fujifilm', 'GF 55mm F1.7 R WR', fujiG, 'medium_format', 55, 55, 1.7),
  lens('fujifilm', 'GF 63mm F2.8 R WR', fujiG, 'medium_format', 63, 63, 2.8),
  lens('fujifilm', 'GF 80mm F1.7 R WR', fujiG, 'medium_format', 80, 80, 1.7),
  lens('fujifilm', 'GF 100-200mm F5.6 R LM OIS WR', fujiG, 'medium_format', 100, 200, 5.6),
  lens('fujifilm', 'GF 110mm F2 R LM WR', fujiG, 'medium_format', 110, 110, 2),
  lens('fujifilm', 'GF 120mm F4 R LM OIS WR Macro', fujiG, 'medium_format', 120, 120, 4),
  lens('fujifilm', 'GF 250mm F4 R LM OIS WR', fujiG, 'medium_format', 250, 250, 4),
  lens('fujifilm', 'GF 500mm F5.6 R LM OIS WR', fujiG, 'medium_format', 500, 500, 5.6),

  // Nikon Z (FX)
  lens('nikon', 'NIKKOR Z 14-24mm f/2.8 S', nikonZ, 'full_frame', 14, 24, 2.8),
  lens('nikon', 'NIKKOR Z 14-30mm f/4 S', nikonZ, 'full_frame', 14, 30, 4),
  lens('nikon', 'NIKKOR Z 17-28mm f/2.8', nikonZ, 'full_frame', 17, 28, 2.8),
  lens('nikon', 'NIKKOR Z 20mm f/1.8 S', nikonZ, 'full_frame', 20, 20, 1.8),
  lens('nikon', 'NIKKOR Z 24mm f/1.8 S', nikonZ, 'full_frame', 24, 24, 1.8),
  lens('nikon', 'NIKKOR Z 24-50mm f/4-6.3', nikonZ, 'full_frame', 24, 50, 4),
  lens('nikon', 'NIKKOR Z 24-70mm f/4 S', nikonZ, 'full_frame', 24, 70, 4),
  lens('nikon', 'NIKKOR Z 24-70mm f/2.8 S', nikonZ, 'full_frame', 24, 70, 2.8),
  lens('nikon', 'NIKKOR Z 24-120mm f/4 S', nikonZ, 'full_frame', 24, 120, 4),
  lens('nikon', 'NIKKOR Z 24-200mm f/4-6.3 VR', nikonZ, 'full_frame', 24, 200, 4),
  lens('nikon', 'NIKKOR Z 26mm f/2.8', nikonZ, 'full_frame', 26, 26, 2.8),
  lens('nikon', 'NIKKOR Z 28mm f/2.8', nikonZ, 'full_frame', 28, 28, 2.8),
  lens('nikon', 'NIKKOR Z 28-75mm f/2.8', nikonZ, 'full_frame', 28, 75, 2.8),
  lens('nikon', 'NIKKOR Z 28-135mm f/4 PZ', nikonZ, 'full_frame', 28, 135, 4),
  lens('nikon', 'NIKKOR Z 28-400mm f/4-8 VR', nikonZ, 'full_frame', 28, 400, 4),
  lens('nikon', 'NIKKOR Z 35mm f/1.8 S', nikonZ, 'full_frame', 35, 35, 1.8),
  lens('nikon', 'NIKKOR Z 35mm f/1.4', nikonZ, 'full_frame', 35, 35, 1.4),
  lens('nikon', 'NIKKOR Z 35mm f/1.2 S', nikonZ, 'full_frame', 35, 35, 1.2),
  lens('nikon', 'NIKKOR Z 40mm f/2', nikonZ, 'full_frame', 40, 40, 2),
  lens('nikon', 'NIKKOR Z 50mm f/1.8 S', nikonZ, 'full_frame', 50, 50, 1.8),
  lens('nikon', 'NIKKOR Z 50mm f/1.4', nikonZ, 'full_frame', 50, 50, 1.4),
  lens('nikon', 'NIKKOR Z 50mm f/1.2 S', nikonZ, 'full_frame', 50, 50, 1.2),
  lens('nikon', 'NIKKOR Z MC 50mm f/2.8', nikonZ, 'full_frame', 50, 50, 2.8, true),
  lens('nikon', 'NIKKOR Z 58mm f/0.95 S Noct', nikonZ, 'full_frame', 58, 58, 0.95),
  lens('nikon', 'NIKKOR Z 70-180mm f/2.8', nikonZ, 'full_frame', 70, 180, 2.8),
  lens('nikon', 'NIKKOR Z 70-200mm f/2.8 VR S', nikonZ, 'full_frame', 70, 200, 2.8),
  lens('nikon', 'NIKKOR Z 85mm f/1.8 S', nikonZ, 'full_frame', 85, 85, 1.8),
  lens('nikon', 'NIKKOR Z 85mm f/1.2 S', nikonZ, 'full_frame', 85, 85, 1.2),
  lens('nikon', 'NIKKOR Z 100-400mm f/4.5-5.6 VR S', nikonZ, 'full_frame', 100, 400, 4.5),
  lens('nikon', 'NIKKOR Z MC 105mm f/2.8 VR S', nikonZ, 'full_frame', 105, 105, 2.8, true),
  lens('nikon', 'NIKKOR Z 135mm f/1.8 S Plena', nikonZ, 'full_frame', 135, 135, 1.8),
  lens('nikon', 'NIKKOR Z 180-600mm f/5.6-6.3 VR', nikonZ, 'full_frame', 180, 600, 5.6),
  lens('nikon', 'NIKKOR Z 400mm f/4.5 VR S', nikonZ, 'full_frame', 400, 400, 4.5),
  lens('nikon', 'NIKKOR Z 400mm f/2.8 TC VR S', nikonZ, 'full_frame', 400, 400, 2.8),
  lens('nikon', 'NIKKOR Z 600mm f/6.3 VR S', nikonZ, 'full_frame', 600, 600, 6.3),
  lens('nikon', 'NIKKOR Z 600mm f/4 TC VR S', nikonZ, 'full_frame', 600, 600, 4),
  lens('nikon', 'NIKKOR Z 800mm f/6.3 VR S', nikonZ, 'full_frame', 800, 800, 6.3),
  // Nikon Z (DX)
  lens('nikon', 'NIKKOR Z DX 12-28mm f/3.5-5.6 PZ VR', nikonZ, 'aps_c', 12, 28, 3.5),
  lens('nikon', 'NIKKOR Z DX 16-50mm f/3.5-6.3 VR', nikonZ, 'aps_c', 16, 50, 3.5),
  lens('nikon', 'NIKKOR Z DX 18-140mm f/3.5-6.3 VR', nikonZ, 'aps_c', 18, 140, 3.5),
  lens('nikon', 'NIKKOR Z DX 24mm f/1.7', nikonZ, 'aps_c', 24, 24, 1.7),
  lens('nikon', 'NIKKOR Z DX 50-250mm f/4.5-6.3 VR', nikonZ, 'aps_c', 50, 250, 4.5),
  // Nikon F (FX)
  lens('nikon', 'AF-S 14-24mm f/2.8G ED', nikonF, 'full_frame', 14, 24, 2.8),
  lens('nikon', 'AF-S 16-35mm f/4G ED VR', nikonF, 'full_frame', 16, 35, 4),
  lens('nikon', 'AF-S 20mm f/1.8G ED', nikonF, 'full_frame', 20, 20, 1.8),
  lens('nikon', 'AF-S 24mm f/1.4G ED', nikonF, 'full_frame', 24, 24, 1.4),
  lens('nikon', 'AF-S 24-70mm f/2.8E ED VR', nikonF, 'full_frame', 24, 70, 2.8),
  lens('nikon', 'AF-S 24-120mm f/4G ED VR', nikonF, 'full_frame', 24, 120, 4),
  lens('nikon', 'AF-S 35mm f/1.8G ED', nikonF, 'full_frame', 35, 35, 1.8),
  lens('nikon', 'AF-S 50mm f/1.8G', nikonF, 'full_frame', 50, 50, 1.8),
  lens('nikon', 'AF-S 50mm f/1.4G', nikonF, 'full_frame', 50, 50, 1.4),
  lens('nikon', 'AF-P 70-300mm f/4.5-5.6E ED VR', nikonF, 'full_frame', 70, 300, 4.5),
  lens('nikon', 'AF-S 70-200mm f/4G ED VR', nikonF, 'full_frame', 70, 200, 4),
  lens('nikon', 'AF-S 70-200mm f/2.8E FL ED VR', nikonF, 'full_frame', 70, 200, 2.8),
  lens('nikon', 'AF-S 80-400mm f/4.5-5.6G ED VR', nikonF, 'full_frame', 80, 400, 4.5),
  lens('nikon', 'AF-S 85mm f/1.8G', nikonF, 'full_frame', 85, 85, 1.8),
  lens('nikon', 'AF-S Micro 105mm f/2.8G IF-ED VR', nikonF, 'full_frame', 105, 105, 2.8, true),
  lens('nikon', 'AF-S 200-500mm f/5.6E ED VR', nikonF, 'full_frame', 200, 500, 5.6),
  lens('nikon', 'AF-S 300mm f/4E PF ED VR', nikonF, 'full_frame', 300, 300, 4),
  lens('nikon', 'AF-S 500mm f/5.6E PF ED VR', nikonF, 'full_frame', 500, 500, 5.6),
  // Nikon F (DX)
  lens('nikon', 'AF-P DX 10-20mm f/4.5-5.6G VR', nikonF, 'aps_c', 10, 20, 4.5),
  lens('nikon', 'AF-S DX 10-24mm f/3.5-4.5G ED', nikonF, 'aps_c', 10, 24, 3.5),
  lens('nikon', 'AF-S DX 16-80mm f/2.8-4E ED VR', nikonF, 'aps_c', 16, 80, 2.8),
  lens('nikon', 'AF-P DX 18-55mm f/3.5-5.6G VR', nikonF, 'aps_c', 18, 55, 3.5),
  lens('nikon', 'AF-S DX 18-140mm f/3.5-5.6G ED VR', nikonF, 'aps_c', 18, 140, 3.5),
  lens('nikon', 'AF-S DX 18-300mm f/3.5-6.3G ED VR', nikonF, 'aps_c', 18, 300, 3.5),
  lens('nikon', 'AF-S DX 35mm f/1.8G', nikonF, 'aps_c', 35, 35, 1.8),
  lens('nikon', 'AF-P DX 70-300mm f/4.5-6.3G ED VR', nikonF, 'aps_c', 70, 300, 4.5),

  // Canon RF (full frame)
  lens('canon', 'RF 10-20mm F4 L IS STM', canonRF, 'full_frame', 10, 20, 4),
  lens('canon', 'RF 14-35mm F4 L IS USM', canonRF, 'full_frame', 14, 35, 4),
  lens('canon', 'RF 15-30mm F4.5-6.3 IS STM', canonRF, 'full_frame', 15, 30, 4.5),
  lens('canon', 'RF 15-35mm F2.8 L IS USM', canonRF, 'full_frame', 15, 35, 2.8),
  lens('canon', 'RF 16mm F2.8 STM', canonRF, 'full_frame', 16, 16, 2.8),
  lens('canon', 'RF 24mm F1.8 Macro IS STM', canonRF, 'full_frame', 24, 24, 1.8),
  lens('canon', 'RF 24-50mm F4.5-6.3 IS STM', canonRF, 'full_frame', 24, 50, 4.5),
  lens('canon', 'RF 24-70mm F2.8 L IS USM', canonRF, 'full_frame', 24, 70, 2.8),
  lens('canon', 'RF 24-105mm F4 L IS USM', canonRF, 'full_frame', 24, 105, 4),
  lens('canon', 'RF 24-105mm F4-7.1 IS STM', canonRF, 'full_frame', 24, 105, 4),
  lens('canon', 'RF 24-240mm F4-6.3 IS USM', canonRF, 'full_frame', 24, 240, 4),
  lens('canon', 'RF 28mm F2.8 STM', canonRF, 'full_frame', 28, 28, 2.8),
  lens('canon', 'RF 28-70mm F2 L USM', canonRF, 'full_frame', 28, 70, 2),
  lens('canon', 'RF 28-70mm F2.8 IS STM', canonRF, 'full_frame', 28, 70, 2.8),
  lens('canon', 'RF 35mm F1.8 Macro IS STM', canonRF, 'full_frame', 35, 35, 1.8),
  lens('canon', 'RF 45mm F1.2 STM', canonRF, 'full_frame', 45, 45, 1.2),
  lens('canon', 'RF 50mm F1.8 STM', canonRF, 'full_frame', 50, 50, 1.8),
  lens('canon', 'RF 50mm F1.2 L USM', canonRF, 'full_frame', 50, 50, 1.2),
  lens('canon', 'RF 70-200mm F4 L IS USM', canonRF, 'full_frame', 70, 200, 4),
  lens('canon', 'RF 70-200mm F2.8 L IS USM', canonRF, 'full_frame', 70, 200, 2.8),
  lens('canon', 'RF 85mm F2 Macro IS STM', canonRF, 'full_frame', 85, 85, 2),
  lens('canon', 'RF 85mm F1.2 L USM', canonRF, 'full_frame', 85, 85, 1.2),
  lens('canon', 'RF 100mm F2.8 L Macro IS USM', canonRF, 'full_frame', 100, 100, 2.8, true),
  lens('canon', 'RF 100-300mm F2.8 L IS USM', canonRF, 'full_frame', 100, 300, 2.8),
  lens('canon', 'RF 100-400mm F5.6-8 IS USM', canonRF, 'full_frame', 100, 400, 5.6),
  lens('canon', 'RF 100-500mm F4.5-7.1 L IS USM', canonRF, 'full_frame', 100, 500, 4.5),
  lens('canon', 'RF 135mm F1.8 L IS USM', canonRF, 'full_frame', 135, 135, 1.8),
  lens('canon', 'RF 200-800mm F6.3-9 IS USM', canonRF, 'full_frame', 200, 800, 6.3),
  lens('canon', 'RF 600mm F11 IS STM', canonRF, 'full_frame', 600, 600, 11),
  lens('canon', 'RF 800mm F11 IS STM', canonRF, 'full_frame', 800, 800, 11),
  // Canon RF-S (APS-C)
  lens('canon', 'RF-S 10-18mm F4.5-6.3 IS STM', canonRF, 'aps_c', 10, 18, 4.5),
  lens('canon', 'RF-S 14-30mm F4-6.3 IS STM PZ', canonRF, 'aps_c', 14, 30, 4),
  lens('canon', 'RF-S 18-45mm F4.5-6.3 IS STM', canonRF, 'aps_c', 18, 45, 4.5),
  lens('canon', 'RF-S 18-150mm F3.5-6.3 IS STM', canonRF, 'aps_c', 18, 150, 3.5),
  lens('canon', 'RF-S 55-210mm F5-7.1 IS STM', canonRF, 'aps_c', 55, 210, 5),
  // Canon EF (full frame)
  lens('canon', 'EF 11-24mm f/4L USM', canonEF, 'full_frame', 11, 24, 4),
  lens('canon', 'EF 16-35mm f/4L IS USM', canonEF, 'full_frame', 16, 35, 4),
  lens('canon', 'EF 16-35mm f/2.8L III USM', canonEF, 'full_frame', 16, 35, 2.8),
  lens('canon', 'EF 24-70mm f/4L IS USM', canonEF, 'full_frame', 24, 70, 4),
  lens('canon', 'EF 24-70mm f/2.8L II USM', canonEF, 'full_frame', 24, 70, 2.8),
  lens('canon', 'EF 24-105mm f/3.5-5.6 IS STM', canonEF, 'full_frame', 24, 105, 3.5),
  lens('canon', 'EF 24-105mm f/4L IS II USM', canonEF, 'full_frame', 24, 105, 4),
  lens('canon', 'EF 35mm f/2 IS USM', canonEF, 'full_frame', 35, 35, 2),
  lens('canon', 'EF 50mm f/1.8 STM', canonEF, 'full_frame', 50, 50, 1.8),
  lens('canon', 'EF 50mm f/1.4 USM', canonEF, 'full_frame', 50, 50, 1.4),
  lens('canon', 'EF 70-200mm f/4L IS II USM', canonEF, 'full_frame', 70, 200, 4),
  lens('canon', 'EF 70-200mm f/2.8L IS III USM', canonEF, 'full_frame', 70, 200, 2.8),
  lens('canon', 'EF 70-300mm f/4-5.6 IS II USM', canonEF, 'full_frame', 70, 300, 4),
  lens('canon', 'EF 85mm f/1.8 USM', canonEF, 'full_frame', 85, 85, 1.8),
  lens('canon', 'EF 100mm f/2.8L Macro IS USM', canonEF, 'full_frame', 100, 100, 2.8, true),
  lens('canon', 'EF 100-400mm f/4.5-5.6L IS II USM', canonEF, 'full_frame', 100, 400, 4.5),
  lens('canon', 'EF 135mm f/2L USM', canonEF, 'full_frame', 135, 135, 2),
  lens('canon', 'EF 400mm f/5.6L USM', canonEF, 'full_frame', 400, 400, 5.6),
  // Canon EF-S (APS-C DSLR)
  lens('canon', 'EF-S 10-18mm f/4.5-5.6 IS STM', canonEFS, 'aps_c', 10, 18, 4.5),
  lens('canon', 'EF-S 10-22mm f/3.5-4.5 USM', canonEFS, 'aps_c', 10, 22, 3.5),
  lens('canon', 'EF-S 15-85mm f/3.5-5.6 IS USM', canonEFS, 'aps_c', 15, 85, 3.5),
  lens('canon', 'EF-S 17-55mm f/2.8 IS USM', canonEFS, 'aps_c', 17, 55, 2.8),
  lens('canon', 'EF-S 18-55mm f/4-5.6 IS STM', canonEFS, 'aps_c', 18, 55, 4),
  lens('canon', 'EF-S 18-135mm f/3.5-5.6 IS USM', canonEFS, 'aps_c', 18, 135, 3.5),
  lens('canon', 'EF-S 24mm f/2.8 STM', canonEFS, 'aps_c', 24, 24, 2.8),
  lens('canon', 'EF-S 35mm f/2.8 Macro IS STM', canonEFS, 'aps_c', 35, 35, 2.8, true),
  lens('canon', 'EF-S 55-250mm f/4-5.6 IS STM', canonEFS, 'aps_c', 55, 250, 4),
  // Canon EF-M (APS-C mirrorless)
  lens('canon', 'EF-M 11-22mm f/4-5.6 IS STM', canonEFM, 'aps_c', 11, 22, 4),
  lens('canon', 'EF-M 15-45mm f/3.5-6.3 IS STM', canonEFM, 'aps_c', 15, 45, 3.5),
  lens('canon', 'EF-M 18-150mm f/3.5-6.3 IS STM', canonEFM, 'aps_c', 18, 150, 3.5),
  lens('canon', 'EF-M 22mm f/2 STM', canonEFM, 'aps_c', 22, 22, 2),
  lens('canon', 'EF-M 28mm f/3.5 Macro IS STM', canonEFM, 'aps_c', 28, 28, 3.5, true),
  lens('canon', 'EF-M 32mm f/1.4 STM', canonEFM, 'aps_c', 32, 32, 1.4),
  lens('canon', 'EF-M 55-200mm f/4.5-6.3 IS STM', canonEFM, 'aps_c', 55, 200, 4.5),

  // Sony FE (full frame)
  lens('sony', 'FE 12-24mm F4 G', sonyE, 'full_frame', 12, 24, 4),
  lens('sony', 'FE 12-24mm F2.8 GM', sonyE, 'full_frame', 12, 24, 2.8),
  lens('sony', 'FE 14mm F1.8 GM', sonyE, 'full_frame', 14, 14, 1.8),
  lens('sony', 'FE 16mm F1.8 G', sonyE, 'full_frame', 16, 16, 1.8),
  lens('sony', 'FE 16-25mm F2.8 G', sonyE, 'full_frame', 16, 25, 2.8),
  lens('sony', 'FE 16-35mm F4 ZA OSS', sonyE, 'full_frame', 16, 35, 4),
  lens('sony', 'FE PZ 16-35mm F4 G', sonyE, 'full_frame', 16, 35, 4),
  lens('sony', 'FE 16-35mm F2.8 GM', sonyE, 'full_frame', 16, 35, 2.8),
  lens('sony', 'FE 16-35mm F2.8 GM II', sonyE, 'full_frame', 16, 35, 2.8),
  lens('sony', 'FE 20mm F1.8 G', sonyE, 'full_frame', 20, 20, 1.8),
  lens('sony', 'FE 20-70mm F4 G', sonyE, 'full_frame', 20, 70, 4),
  lens('sony', 'FE 24mm F1.4 GM', sonyE, 'full_frame', 24, 24, 1.4),
  lens('sony', 'FE 24-50mm F2.8 G', sonyE, 'full_frame', 24, 50, 2.8),
  lens('sony', 'FE 24-70mm F4 ZA OSS', sonyE, 'full_frame', 24, 70, 4),
  lens('sony', 'FE 24-70mm F2.8 GM', sonyE, 'full_frame', 24, 70, 2.8),
  lens('sony', 'FE 24-70mm F2.8 GM II', sonyE, 'full_frame', 24, 70, 2.8),
  lens('sony', 'FE 24-105mm F4 G OSS', sonyE, 'full_frame', 24, 105, 4),
  lens('sony', 'FE 24-240mm F3.5-6.3 OSS', sonyE, 'full_frame', 24, 240, 3.5),
  lens('sony', 'FE 28-60mm F4-5.6', sonyE, 'full_frame', 28, 60, 4),
  lens('sony', 'FE 28-70mm F3.5-5.6 OSS', sonyE, 'full_frame', 28, 70, 3.5),
  lens('sony', 'FE 28-70mm F3.5-5.6 OSS II', sonyE, 'full_frame', 28, 70, 3.5),
  lens('sony', 'FE 28-70mm F2 GM', sonyE, 'full_frame', 28, 70, 2),
  lens('sony', 'FE 35mm F1.8', sonyE, 'full_frame', 35, 35, 1.8),
  lens('sony', 'FE 35mm F1.4 GM', sonyE, 'full_frame', 35, 35, 1.4),
  lens('sony', 'FE 40mm F2.5 G', sonyE, 'full_frame', 40, 40, 2.5),
  lens('sony', 'FE 50mm F1.8', sonyE, 'full_frame', 50, 50, 1.8),
  lens('sony', 'FE 50mm F1.4 GM', sonyE, 'full_frame', 50, 50, 1.4),
  lens('sony', 'FE 50mm F1.2 GM', sonyE, 'full_frame', 50, 50, 1.2),
  lens('sony', 'FE 50mm F2.5 G', sonyE, 'full_frame', 50, 50, 2.5),
  lens('sony', 'FE 50mm F2.8 Macro', sonyE, 'full_frame', 50, 50, 2.8, true),
  lens('sony', 'FE 55mm F1.8 ZA', sonyE, 'full_frame', 55, 55, 1.8),
  lens('sony', 'FE 70-200mm F4 G OSS II', sonyE, 'full_frame', 70, 200, 4),
  lens('sony', 'FE 70-200mm F2.8 GM OSS II', sonyE, 'full_frame', 70, 200, 2.8),
  lens('sony', 'FE 70-300mm F4.5-5.6 G OSS', sonyE, 'full_frame', 70, 300, 4.5),
  lens('sony', 'FE 85mm F1.8', sonyE, 'full_frame', 85, 85, 1.8),
  lens('sony', 'FE 85mm F1.4 GM II', sonyE, 'full_frame', 85, 85, 1.4),
  lens('sony', 'FE 90mm F2.8 Macro G OSS', sonyE, 'full_frame', 90, 90, 2.8, true),
  lens('sony', 'FE 100mm F2.8 STF GM OSS', sonyE, 'full_frame', 100, 100, 2.8),
  lens('sony', 'FE 100-400mm F4.5-5.6 GM OSS', sonyE, 'full_frame', 100, 400, 4.5),
  lens('sony', 'FE 135mm F1.8 GM', sonyE, 'full_frame', 135, 135, 1.8),
  lens('sony', 'FE 200-600mm F5.6-6.3 G OSS', sonyE, 'full_frame', 200, 600, 5.6),
  lens('sony', 'FE 300mm F2.8 GM OSS', sonyE, 'full_frame', 300, 300, 2.8),
  lens('sony', 'FE 400mm F2.8 GM OSS', sonyE, 'full_frame', 400, 400, 2.8),
  lens('sony', 'FE 400-800mm F6.3-8 G OSS', sonyE, 'full_frame', 400, 800, 6.3),
  lens('sony', 'FE 600mm F4 GM OSS', sonyE, 'full_frame', 600, 600, 4),
  // Sony E (APS-C)
  lens('sony', 'E 10-18mm F4 OSS', sonyE, 'aps_c', 10, 18, 4),
  lens('sony', 'E PZ 10-20mm F4 G', sonyE, 'aps_c', 10, 20, 4),
  lens('sony', 'E 11mm F1.8', sonyE, 'aps_c', 11, 11, 1.8),
  lens('sony', 'E 15mm F1.4 G', sonyE, 'aps_c', 15, 15, 1.4),
  lens('sony', 'E 16mm F2.8', sonyE, 'aps_c', 16, 16, 2.8),
  lens('sony', 'E PZ 16-50mm F3.5-5.6 OSS', sonyE, 'aps_c', 16, 50, 3.5),
  lens('sony', 'E PZ 16-50mm F3.5-5.6 OSS II', sonyE, 'aps_c', 16, 50, 3.5),
  lens('sony', 'E 16-55mm F2.8 G', sonyE, 'aps_c', 16, 55, 2.8),
  lens('sony', 'E 18-105mm F4 G OSS', sonyE, 'aps_c', 18, 105, 4),
  lens('sony', 'E 18-135mm F3.5-5.6 OSS', sonyE, 'aps_c', 18, 135, 3.5),
  lens('sony', 'E 20mm F2.8', sonyE, 'aps_c', 20, 20, 2.8),
  lens('sony', 'E 24mm F1.8 ZA', sonyE, 'aps_c', 24, 24, 1.8),
  lens('sony', 'E 30mm F3.5 Macro', sonyE, 'aps_c', 30, 30, 3.5, true),
  lens('sony', 'E 35mm F1.8 OSS', sonyE, 'aps_c', 35, 35, 1.8),
  lens('sony', 'E 50mm F1.8 OSS', sonyE, 'aps_c', 50, 50, 1.8),
  lens('sony', 'E 55-210mm F4.5-6.3 OSS', sonyE, 'aps_c', 55, 210, 4.5),
  lens('sony', 'E 70-350mm F4.5-6.3 G OSS', sonyE, 'aps_c', 70, 350, 4.5),

  // OM System / Olympus M.Zuiko (Micro Four Thirds)
  lens('om', 'M.Zuiko 7-14mm F2.8 PRO', mft, 'mft', 7, 14, 2.8),
  lens('om', 'M.Zuiko 8mm F1.8 Fisheye PRO', mft, 'mft', 8, 8, 1.8),
  lens('om', 'M.Zuiko 8-25mm F4 PRO', mft, 'mft', 8, 25, 4),
  lens('om', 'M.Zuiko 9-18mm F4-5.6', mft, 'mft', 9, 18, 4),
  lens('om', 'M.Zuiko 12mm F2', mft, 'mft', 12, 12, 2),
  lens('om', 'M.Zuiko 12-40mm F2.8 PRO II', mft, 'mft', 12, 40, 2.8),
  lens('om', 'M.Zuiko 12-45mm F4 PRO', mft, 'mft', 12, 45, 4),
  lens('om', 'M.Zuiko 12-100mm F4 IS PRO', mft, 'mft', 12, 100, 4),
  lens('om', 'M.Zuiko 12-200mm F3.5-6.3', mft, 'mft', 12, 200, 3.5),
  lens('om', 'M.Zuiko 14-42mm F3.5-5.6 EZ', mft, 'mft', 14, 42, 3.5),
  lens('om', 'M.Zuiko 14-150mm F4-5.6 II', mft, 'mft', 14, 150, 4),
  lens('om', 'M.Zuiko 17mm F1.8', mft, 'mft', 17, 17, 1.8),
  lens('om', 'M.Zuiko 17mm F1.2 PRO', mft, 'mft', 17, 17, 1.2),
  lens('om', 'M.Zuiko 20mm F1.4 PRO', mft, 'mft', 20, 20, 1.4),
  lens('om', 'M.Zuiko 25mm F1.8', mft, 'mft', 25, 25, 1.8),
  lens('om', 'M.Zuiko 25mm F1.2 PRO', mft, 'mft', 25, 25, 1.2),
  lens('om', 'M.Zuiko 30mm F3.5 Macro', mft, 'mft', 30, 30, 3.5, true),
  lens('om', 'M.Zuiko 40-150mm F4-5.6 R', mft, 'mft', 40, 150, 4),
  lens('om', 'M.Zuiko 40-150mm F4 PRO', mft, 'mft', 40, 150, 4),
  lens('om', 'M.Zuiko 40-150mm F2.8 PRO', mft, 'mft', 40, 150, 2.8),
  lens('om', 'M.Zuiko 45mm F1.8', mft, 'mft', 45, 45, 1.8),
  lens('om', 'M.Zuiko 45mm F1.2 PRO', mft, 'mft', 45, 45, 1.2),
  lens('om', 'M.Zuiko 60mm F2.8 Macro', mft, 'mft', 60, 60, 2.8, true),
  lens('om', 'M.Zuiko 75mm F1.8', mft, 'mft', 75, 75, 1.8),
  lens('om', 'M.Zuiko 75-300mm F4.8-6.7 II', mft, 'mft', 75, 300, 4.8),
  lens('om', 'M.Zuiko 90mm F3.5 Macro IS PRO', mft, 'mft', 90, 90, 3.5, true),
  lens('om', 'M.Zuiko 100-400mm F5-6.3 IS', mft, 'mft', 100, 400, 5),
  lens('om', 'M.Zuiko 150-400mm F4.5 TC1.25x IS PRO', mft, 'mft', 150, 400, 4.5),
  lens('om', 'M.Zuiko 150-600mm F5-6.3 IS', mft, 'mft', 150, 600, 5),
  lens('om', 'M.Zuiko 300mm F4 IS PRO', mft, 'mft', 300, 300, 4),

  // Sigma
  ...multi('sigma', '14mm F1.4 DG DN | Art', [sonyE], 'full_frame', 14, 14, 1.4),
  ...multi('sigma', '14-24mm F2.8 DG DN | Art', [sonyE], 'full_frame', 14, 24, 2.8),
  ...multi('sigma', '16-28mm F2.8 DG DN | Contemporary', [sonyE], 'full_frame', 16, 28, 2.8),
  ...multi('sigma', '20mm F1.4 DG DN | Art', [sonyE], 'full_frame', 20, 20, 1.4),
  ...multi('sigma', '24-70mm F2.8 DG DN | Art', [sonyE], 'full_frame', 24, 70, 2.8),
  ...multi('sigma', '24-70mm F2.8 DG DN II | Art', [sonyE], 'full_frame', 24, 70, 2.8),
  ...multi('sigma', '28-70mm F2.8 DG DN | Contemporary', [sonyE], 'full_frame', 28, 70, 2.8),
  ...multi('sigma', '35mm F1.4 DG DN | Art', [sonyE], 'full_frame', 35, 35, 1.4),
  ...multi('sigma', '60-600mm F4.5-6.3 DG DN OS | Sports', [sonyE], 'full_frame', 60, 600, 4.5),
  ...multi('sigma', '100-400mm F5-6.3 DG DN OS | Contemporary', [sonyE, fujiX], 'full_frame', 100, 400, 5),
  ...multi('sigma', '105mm F2.8 DG DN Macro | Art', [sonyE], 'full_frame', 105, 105, 2.8, true),
  ...multi('sigma', '150-600mm F5-6.3 DG DN OS | Sports', [sonyE], 'full_frame', 150, 600, 5),
  ...multi('sigma', '150-600mm F5-6.3 DG OS HSM | Contemporary', [nikonF, canonEF], 'full_frame', 150, 600, 5),
  ...multi('sigma', '10-18mm F2.8 DC DN | Contemporary', [sonyE, fujiX, canonRF], 'aps_c', 10, 18, 2.8),
  ...multi('sigma', '12mm F1.4 DC | Contemporary', [sonyE, fujiX, canonRF], 'aps_c', 12, 12, 1.4),
  ...multi('sigma', '16mm F1.4 DC DN | Contemporary', [sonyE, fujiX, mft, canonRF, nikonZ], 'aps_c', 16, 16, 1.4),
  ...multi('sigma', '17-40mm F1.8 DC | Art', [sonyE, fujiX, canonRF], 'aps_c', 17, 40, 1.8),
  ...multi('sigma', '18-35mm F1.8 DC HSM | Art', [nikonF, canonEFS], 'aps_c', 18, 35, 1.8),
  ...multi('sigma', '18-50mm F2.8 DC DN | Contemporary', [sonyE, fujiX, canonRF], 'aps_c', 18, 50, 2.8),
  ...multi('sigma', '23mm F1.4 DC DN | Contemporary', [sonyE, fujiX, canonRF], 'aps_c', 23, 23, 1.4),
  ...multi('sigma', '30mm F1.4 DC DN | Contemporary', [sonyE, fujiX, mft, canonRF, nikonZ], 'aps_c', 30, 30, 1.4),
  ...multi('sigma', '56mm F1.4 DC DN | Contemporary', [sonyE, fujiX, mft, canonRF, nikonZ], 'aps_c', 56, 56, 1.4),

  // Tamron
  ...multi('tamron', '17-28mm F/2.8 Di III RXD', [sonyE], 'full_frame', 17, 28, 2.8),
  ...multi('tamron', '20-40mm F/2.8 Di III VXD', [sonyE], 'full_frame', 20, 40, 2.8),
  ...multi('tamron', '28-75mm F/2.8 Di III VXD G2', [sonyE, nikonZ], 'full_frame', 28, 75, 2.8),
  ...multi('tamron', '28-200mm F/2.8-5.6 Di III RXD', [sonyE], 'full_frame', 28, 200, 2.8),
  ...multi('tamron', '35-150mm F/2-2.8 Di III VXD', [sonyE, nikonZ], 'full_frame', 35, 150, 2),
  ...multi('tamron', '50-400mm F/4.5-6.3 Di III VC VXD', [sonyE, nikonZ], 'full_frame', 50, 400, 4.5),
  ...multi('tamron', '70-180mm F/2.8 Di III VXD G2', [sonyE], 'full_frame', 70, 180, 2.8),
  ...multi('tamron', '150-500mm F/5-6.7 Di III VC VXD', [sonyE, fujiX, nikonZ], 'full_frame', 150, 500, 5),
  ...multi('tamron', 'SP 150-600mm F/5-6.3 Di VC USD G2', [nikonF, canonEF], 'full_frame', 150, 600, 5),
  ...multi('tamron', '11-20mm F/2.8 Di III-A RXD', [sonyE, fujiX], 'aps_c', 11, 20, 2.8),
  ...multi('tamron', '17-70mm F/2.8 Di III-A VC RXD', [sonyE, fujiX], 'aps_c', 17, 70, 2.8),
  ...multi('tamron', '18-300mm F/3.5-6.3 Di III-A VC VXD', [sonyE, fujiX], 'aps_c', 18, 300, 3.5),

  // Viltrox (autofocus primes)
  ...multi('viltrox', 'AF 13mm F1.4', [fujiX, sonyE, nikonZ], 'aps_c', 13, 13, 1.4),
  ...multi('viltrox', 'AF 23mm F1.4', [fujiX, sonyE, nikonZ], 'aps_c', 23, 23, 1.4),
  ...multi('viltrox', 'AF 27mm F1.2 Pro', [fujiX, sonyE, nikonZ], 'aps_c', 27, 27, 1.2),
  ...multi('viltrox', 'AF 33mm F1.4', [fujiX, sonyE, nikonZ], 'aps_c', 33, 33, 1.4),
  ...multi('viltrox', 'AF 56mm F1.4', [fujiX, sonyE, nikonZ], 'aps_c', 56, 56, 1.4),
  ...multi('viltrox', 'AF 75mm F1.2 Pro', [fujiX, sonyE, nikonZ], 'aps_c', 75, 75, 1.2),
  ...multi('viltrox', 'AF 56mm F1.2 Pro', [fujiX], 'aps_c', 56, 56, 1.2),
  ...multi('viltrox', 'AF 9mm F2.8 Air', [fujiX], 'aps_c', 9, 9, 2.8),
  ...multi('viltrox', 'AF 15mm F1.7 Air', [fujiX], 'aps_c', 15, 15, 1.7),
  ...multi('viltrox', 'AF 25mm F1.7 Air', [fujiX], 'aps_c', 25, 25, 1.7),
  ...multi('viltrox', 'AF 35mm F1.7 Air', [fujiX], 'aps_c', 35, 35, 1.7),
  ...multi('viltrox', 'AF 56mm F1.7 Air', [fujiX], 'aps_c', 56, 56, 1.7),
  ...multi('viltrox', 'AF 28mm F4.5', [fujiX], 'full_frame', 28, 28, 4.5),
  ...multi('viltrox', 'AF 85mm F1.8 II', [fujiX, sonyE, nikonZ], 'full_frame', 85, 85, 1.8),

  // Samyang (popular astro lenses)
  ...multi('samyang', '14mm F2.8 ED AS IF UMC', [sonyE, nikonF, canonEF, fujiX], 'full_frame', 14, 14, 2.8),
  ...multi('samyang', 'AF 14mm F2.8', [sonyE, canonRF], 'full_frame', 14, 14, 2.8),
  ...multi('samyang', '24mm F1.4 ED AS IF UMC', [sonyE, nikonF, canonEF], 'full_frame', 24, 24, 1.4),
  ...multi('samyang', '12mm F2.0 NCS CS', [sonyE, fujiX, mft, canonEFM], 'aps_c', 12, 12, 2),
  ...multi('samyang', 'AF 12mm F2', [sonyE, fujiX], 'aps_c', 12, 12, 2),

  // Laowa
  ...multi('laowa', '12mm f/2.8 Zero-D', [sonyE, nikonF, canonEF], 'full_frame', 12, 12, 2.8),
  ...multi('laowa', '15mm f/2 FE Zero-D', [sonyE, nikonZ, canonRF], 'full_frame', 15, 15, 2),
  ...multi('laowa', '100mm f/2.8 2x Ultra Macro APO', [sonyE, nikonZ, canonRF, nikonF, canonEF], 'full_frame', 100, 100, 2.8, true),
  ...multi('laowa', '9mm f/2.8 Zero-D', [fujiX, sonyE, nikonZ, canonRF, canonEFM, mft], 'aps_c', 9, 9, 2.8),
  ...multi('laowa', '65mm f/2.8 2x Ultra Macro APO', [fujiX, sonyE, nikonZ, canonEFM], 'aps_c', 65, 65, 2.8, true),
];

/** Sensor formats in the order the picker shows them. */
export const FORMAT_ORDER: SensorFormat[] = ['full_frame', 'aps_c', 'mft', 'medium_format', 'one_inch'];
