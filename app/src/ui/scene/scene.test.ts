import { describe, expect, it } from 'vitest';
import { sceneFor, seedOf, type SceneInput } from './scene';

const base: SceneInput = {
  spotId: 'hoernli',
  genre: 'landscape',
  window: 'sunrise',
  facts: { tempMin: 2, tempMax: 5, cloudMean: 10, lowCloudMean: 0, gustMax: 10, precipSum: 0 },
  reasons: [],
};

describe('picture of a shoot', () => {
  it('shows what the forecast says', () => {
    expect(sceneFor(base)).toMatchObject({ motif: 'mountain', clouds: 0, rain: false });
    expect(sceneFor({ ...base, facts: { ...base.facts, fogSea: 80 } }).motif).toBe('fogSea');
    expect(sceneFor({ ...base, facts: { ...base.facts, cloudMean: 95, precipSum: 2 } })).toMatchObject({ clouds: 3, rain: true, snow: false });
    expect(sceneFor({ ...base, facts: { ...base.facts, tempMax: -2, precipSum: 2 } })).toMatchObject({ rain: false, snow: true });
    expect(sceneFor({ ...base, reasons: [{ key: 'r.rainbow' }] }).rainbow).toBe(true);
  });
  it('picks the motif from the genre and what the spot is known for', () => {
    expect(sceneFor({ ...base, calmWater: true }).motif).toBe('lake');
    expect(sceneFor({ ...base, genre: 'wildlife', highlights: ['waterbirds'] }).motif).toBe('birds');
    expect(sceneFor({ ...base, genre: 'street', highlights: ['old_town', 'bridge'] }).motif).toBe('bridge');
    expect(sceneFor({ ...base, genre: 'astro', window: 'night', facts: { ...base.facts, moonIllumination: 0.3 }, reasons: [{ key: 'r.milkyWayCore' }] })).toMatchObject({ motif: 'stars', moon: 0.3, milkyWay: true });
  });
  it('looks the same every time for a place', () => {
    expect(seedOf('rigi')).toBe(seedOf('rigi'));
    expect(seedOf('rigi')).not.toBe(seedOf('zug'));
  });
});
