import { describe, expect, it } from 'vitest';
import { GEAR, HOERNLI, IBERGEREGG, NIEDERHORN, OLD_TOWN } from './__fixtures__/scenario';
import { combos, coverage, focalGaps, gearExclusion, kitFor, npfSeconds, pixelPitchMicrons } from './gear';
import type { Gear } from './types';

describe('combos and coverage', () => {
  it('fits lenses by mount and adds the fixed lens of a compact', () => {
    const cs = combos(GEAR);
    expect(cs.map((c) => c.name)).toContain('Sony A7 IV + Sony 16–35 f/4');
    expect(cs.find((c) => c.body.id === 'x100')?.eqMin).toBe(35);
    expect(cs.some((c) => c.body.id === 'x100' && c.lens)).toBe(false);
  });

  it('rates the sample kit per genre', () => {
    const cov = coverage(GEAR);
    expect(cov.landscape.status).toBe('ready');
    expect(cov.astro.status).toBe('ready');
    expect(cov.wildlife.status).toBe('ready');
    expect(cov.street.status).toBe('ready');
  });

  it('no tripod → no astro; short lenses → no wildlife', () => {
    const noTripod: Gear = { ...GEAR, accessories: [] };
    expect(coverage(noTripod).astro.status).toBe('none');
    const short: Gear = { ...GEAR, lenses: GEAR.lenses.filter((l) => l.maxFocal < 100) };
    expect(coverage(short).wildlife.status).toBe('none');
    expect(gearExclusion(short, 'wildlife', NIEDERHORN)).toBe('noGear');
  });

  it('a spot can ask for a longer lens than you have', () => {
    const only200: Gear = { ...GEAR, lenses: [{ id: 't', name: '70–200', mount: 'Sony E', minFocal: 70, maxFocal: 200, maxAperture: 4 }] };
    expect(coverage(only200).wildlife.status).toBe('limited');
    expect(gearExclusion(only200, 'wildlife', NIEDERHORN)).toBe('focalTooShort');
  });

  it('finds focal gaps', () => {
    expect(focalGaps(GEAR)).toEqual([{ from: 35, to: 100 }]);
  });
});

describe('NPF rule', () => {
  it('Sony A7 IV with a 14 mm f/2.8: about 18 s', () => {
    const a7 = GEAR.bodies[0]!;
    expect(pixelPitchMicrons(a7)).toBeCloseTo(5.1, 1);
    expect(npfSeconds(a7, 14, 2.8)).toBe(18);
  });
});

describe('kit for a shoot', () => {
  it('landscape at sunrise: wide + tele, tripod, headlamp, microspikes in December', () => {
    const kit = kitFor(GEAR, { genre: 'landscape', window: 'sunrise', spot: HOERNLI, month: 12 });
    const refs = kit.items.map((i) => i.ref);
    expect(refs).toEqual(expect.arrayContaining(['a7iv', 's1635', 's100400', 'tripod', 'headlamp', 'microspikes']));
    expect(refs).not.toContain('x100');
    expect(kit.settings[0]?.aperture).toBe(8);
  });

  it('astro: the fast wide lens with the NPF exposure', () => {
    const kit = kitFor(GEAR, { genre: 'astro', window: 'night', spot: IBERGEREGG, month: 12 });
    expect(kit.items.map((i) => i.ref)).toEqual(expect.arrayContaining(['a7iv', 'sam14', 'tripod']));
    expect(kit.settings[0]?.shutter).toBe('18 s');
  });

  it('street: the compact', () => {
    const kit = kitFor(GEAR, { genre: 'street', window: 'sunset', spot: OLD_TOWN, month: 12 });
    expect(kit.items.map((i) => i.ref)).toContain('x100');
    expect(kit.items.map((i) => i.ref)).not.toContain('a7iv');
  });
});
