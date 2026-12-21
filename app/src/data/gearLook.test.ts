import { describe, expect, it } from 'vitest';
import { CATALOG_BODIES, CATALOG_LENSES, LENS_BRANDS } from './gearCatalog';
import { bodyShape, brandOf, isRetro, isWhiteLens } from './gearLook';

const shape = (name: string) => bodyShape(CATALOG_BODIES.find((b) => b.name === name)!);

describe('how gear looks', () => {
  it('camera shapes', () => {
    for (const n of ['X-T5', 'α7 IV', 'EOS R5', 'Z 6III', 'OM System OM-1', 'GFX 100S', 'X-H2']) expect(shape(n), n).toBe('slr');
    for (const n of ['X-Pro3', 'X-E5', 'X-M5', 'X100VI', 'α6700', 'α7C II', 'Olympus PEN-F', 'GFX 50R', 'EOS M6 Mark II', 'ZV-E10']) expect(shape(n), n).toBe('flat');
    for (const n of ['D850', 'EOS 5D Mark IV', 'EOS 90D']) expect(shape(n), n).toBe('dslr');
    for (const n of ['RX100 VII', 'PowerShot G7 X Mark III', 'X70']) expect(shape(n), n).toBe('compact');
    expect(shape('RX10 IV')).toBe('slr');
  });

  it('silver tops and white teles', () => {
    for (const n of ['X-T5', 'Z fc', 'Z f', 'X100VI']) expect(isRetro(n), n).toBe(true);
    for (const n of ['α7 IV', 'EOS R5', 'Z 6III', 'X-H2', 'X-S20']) expect(isRetro(n), n).toBe(false);
    expect(isWhiteLens({ name: 'RF 100-500mm F4.5-7.1 L IS USM', maxFocal: 500 })).toBe(true);
    expect(isWhiteLens({ name: 'RF 50mm F1.2 L USM', maxFocal: 50 })).toBe(false);
  });

  it('finds the brand from the catalogue, else from the name or mount', () => {
    for (const i of [...CATALOG_BODIES, ...CATALOG_LENSES]) expect(brandOf({ name: 'x', mount: '', catalogId: i.id })).toBe(i.brand);
    expect(LENS_BRANDS).toHaveLength(10);
    const byName: [string, string, string][] = [
      ['Fujifilm X-T5', 'Fujifilm X', 'fujifilm'],
      ['XF 16-55mm F2.8', 'Fujifilm X', 'fujifilm'],
      ['Sigma 18-50mm F2.8', 'Fujifilm X', 'sigma'],
      ['Sony A7 IV', 'Sony E', 'sony'],
      ['Canon EOS R5', 'Canon RF', 'canon'],
      ['Samyang 14 f/2.8', 'Sony E', 'samyang'],
      ['My old lens', 'Nikon F', 'nikon'],
    ];
    for (const [name, mount, brand] of byName) expect(brandOf({ name, mount }), name).toBe(brand);
    expect(brandOf({ name: 'Pinhole', mount: 'M42' })).toBeUndefined();
  });
});
