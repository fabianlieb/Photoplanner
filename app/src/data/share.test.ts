import { describe, expect, it } from 'vitest';
import { days } from '../engine/__fixtures__/weather';
import { GEAR, HOERNLI, HOME, INPUT, PROFILE } from '../engine/__fixtures__/scenario';
import { suggest } from '../engine/suggest';
import { decodePlan, encodePlan, planFromHash, shareUrl, sharedPlanFrom, spotFromShared, type SharedPlan } from './share';

const SAT = '2026-12-12';
const NOTE = 'secret parking behind the barn';
const spot = { ...HOERNLI, note: NOTE, shots: [{ id: 's1', text: 'my idea' }] };
const plan = suggest({ input: INPUT, profile: PROFILE, gear: GEAR, spots: [spot], weather: { hoernli: { point: days(SAT, 3), valley: days(SAT, 3) } }, days: { sat: SAT, sun: '2026-12-13' }, startPoint: { ...HOME, name: 'Grandma' } }).suggestions[0]!;
const shared = sharedPlanFrom(plan, new Map([[spot.id, spot]]), '2026-12-11T18:00:00.000Z');
const raw = (x: unknown) => `j${btoa(unescape(encodeURIComponent(JSON.stringify(x)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;

describe('share link', () => {
  it('round trip, short enough for a message', async () => {
    const data = await encodePlan(shared);
    const url = shareUrl(data, 'https://example.org/Photoplanner/?view=shoot&id=x');
    expect(url.startsWith('https://example.org/Photoplanner/?view=shared#s=')).toBe(true);
    expect(url.length).toBeLessThan(1500);
    expect(await decodePlan(planFromHash(new URL(url).hash))).toEqual(shared);
  });

  it('keeps home, times of leaving, notes and shot ideas private', () => {
    const json = JSON.stringify(shared);
    for (const secret of [NOTE, 'my idea', 'Grandma', String(HOME.lat), 's.leaveHome', 's.home']) expect(json).not.toContain(secret);
    expect(shared.schedule.map((i) => i.kind)).not.toContain('leave');
    expect(shared.schedule.length).toBeGreaterThan(1);
  });

  it('refuses rubbish and never throws', async () => {
    for (const bad of [undefined, '', 'x', 'zAAAA', 'j!!!', raw(null), raw({ v: 2 }), raw({ ...shared, shoots: [] }), 'j' + 'A'.repeat(9000)]) expect(await decodePlan(bad)).toBeUndefined();
    const s0 = shared.shoots[0]!;
    expect(await decodePlan(raw({ ...shared, shoots: [{ ...s0, lat: 999 }] }))).toBeUndefined();
    expect(await decodePlan(raw({ ...shared, shoots: [{ ...s0, genre: 'macro' }] }))).toBeUndefined();
    expect(await decodePlan(raw({ ...shared, shoots: [{ ...s0, date: '<b>' }] }))).toBeUndefined();
  });

  it('drops unknown texts and fields and shortens long ones', async () => {
    const s0 = shared.shoots[0]!;
    const evil = { ...shared, extra: 1, shoots: [{ ...s0, name: 'N'.repeat(500), link: 'javascript:alert(1)', reasons: [{ key: 'Send me money' }, { key: 'r.fogSea', params: { a: { b: 1 } } }] }] };
    const p = (await decodePlan(raw(evil))) as SharedPlan;
    expect(p.shoots[0]!.name).toHaveLength(80);
    expect(p.shoots[0]!.reasons).toEqual([{ key: 'r.fogSea', params: {} }]);
    expect(JSON.stringify(p)).not.toContain('javascript');
  });

  it('a link that unpacks into something huge is refused', async () => {
    const huge = new Blob([JSON.stringify({ v: 1, pad: 'a'.repeat(3_000_000) })]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    const bytes = new Uint8Array(await new Response(huge).arrayBuffer());
    const data = `z${btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
    expect(data.length).toBeLessThan(8000);
    expect(await decodePlan(data)).toBeUndefined();
  });

  it('becomes an own spot for the recipient', () => {
    expect(spotFromShared(shared.shoots[0]!, 'own-1')).toMatchObject({ id: 'own-1', own: true, name: 'Hörnli', walkMinutes: 50 });
  });
});
