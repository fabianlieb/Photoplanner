import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HOERNLI, HOME } from '../engine/__fixtures__/scenario';
import { discoverToSpot, matchesGenre, newDiscover, sightingsFor, type DiscoverData, type DiscoverItem } from './discover';
import { SEED_SPOTS } from './seed';
import { haversineKm } from '../engine/util';

const DATA = JSON.parse(readFileSync(new URL('../../public/catalog/discover.json', import.meta.url), 'utf8')) as DiscoverData;
const item = (o: Partial<DiscoverItem>): DiscoverItem => ({ id: 'x', name: 'X', lat: 47, lon: 8, ele: 800, genre: 'landscape', kind: 'viewpoint', photos: 0, ...o });

describe('spots to discover (snapshot)', () => {
  it('keeps only the best: 100 viewpoints, 20 most photographed, the rest capped', () => {
    const count = (f: (i: DiscoverItem) => boolean) => DATA.items.filter(f).length;
    expect(count((i) => i.kind === 'viewpoint' && !i.popular)).toBeLessThanOrEqual(100);
    expect(count((i) => !!i.popular)).toBe(20);
    expect(count((i) => i.kind === 'town')).toBeLessThanOrEqual(50);
    expect(count((i) => i.kind === 'castle' && !i.popular)).toBeLessThanOrEqual(30);
    expect(count((i) => i.kind === 'waterfall' && !i.popular)).toBeLessThanOrEqual(30);
    expect(count((i) => i.kind === 'tower' && !i.popular)).toBeLessThanOrEqual(20);
    expect(count((i) => i.kind === 'bird_hide')).toBeLessThanOrEqual(30);
    expect(count((i) => i.kind === 'bird_reserve')).toBeGreaterThan(5);
    expect(count((i) => i.kind === 'game_reserve')).toBeGreaterThan(5);
    for (const g of ['landscape', 'wildlife', 'street'] as const) expect(count((i) => i.genre === g), g).toBeGreaterThan(10);
  });

  it('items are in Switzerland, unique, with heights, and not on top of a start-list spot', () => {
    const ids = new Set<string>();
    for (const i of DATA.items) {
      expect(ids.has(i.id), i.id).toBe(false);
      ids.add(i.id);
      expect(i.lat > 45.8 && i.lat < 47.85 && i.lon > 5.9 && i.lon < 10.55, i.id).toBe(true);
      expect(i.ele, i.id).toBeGreaterThan(150);
      expect(SEED_SPOTS.some((s) => haversineKm(s.point, i) < 0.4), `${i.id} ${i.name}`).toBe(false);
    }
  });

  it('the most photographed are the ones with the most pictures', () => {
    const popular = DATA.items.filter((i) => i.popular).map((i) => i.photos);
    expect(Math.min(...popular)).toBeGreaterThan(50);
  });

  it('wildlife sightings for start-list spots', () => {
    expect(Object.keys(DATA.spotSightings).length).toBeGreaterThan(8);
    const klingnau = DATA.spotSightings.klingnau?.find((s) => s.taxon === 'birds');
    expect(klingnau?.species).toBeGreaterThan(100);
  });
});

describe('spots to discover (logic)', () => {
  it('leaves out what is already a spot or was added, nearest first', () => {
    const near = item({ id: 'a', lat: HOERNLI.point.lat + 0.001, lon: HOERNLI.point.lon });
    const added = item({ id: 'b', lat: 46.9, lon: 8.1 });
    const far = item({ id: 'c', lat: 46.5, lon: 8.0 });
    const close = item({ id: 'd', lat: 47.4, lon: 8.6 });
    const own = { ...HOERNLI, id: 'own-1', point: { lat: 40, lon: 0, elevation: 0 }, discoverId: 'b' };
    expect(newDiscover([near, added, far, close], [HOERNLI, own], HOME).map((v) => v.id)).toEqual(['d', 'c']);
  });

  it('genre filter: astro shows dark viewpoints', () => {
    const pass = item({ lat: 46.5615, lon: 8.3377, ele: 2165 });
    const city = item({ lat: 47.3729, lon: 8.5408, ele: 428 });
    expect(matchesGenre(pass, 'astro')).toBe(true);
    expect(matchesGenre(city, 'astro')).toBe(false);
    expect(matchesGenre(item({ genre: 'wildlife', kind: 'bird_reserve' }), 'wildlife')).toBe(true);
  });

  it('becomes an own spot with windows for its kind and keeps where it came from', () => {
    const reserve = discoverToSpot(item({ id: 'wzvv-3', genre: 'wildlife', kind: 'bird_reserve', link: 'https://example.org/sheet.pdf' }), 'note');
    expect(reserve.own).toBe(true);
    expect(reserve.favorite).toBe(true);
    expect(reserve.discoverId).toBe('wzvv-3');
    expect(reserve.genres.wildlife?.minFocalEq).toBe(400);
    expect(reserve.highlights).toContain('waterbirds');
    const town = discoverToSpot(item({ genre: 'street', kind: 'town' }), 'note');
    expect(town.genres.street?.windows).toContain('night');
    const fall = discoverToSpot(item({ kind: 'waterfall' }), 'note');
    expect(fall.genres.landscape?.windows).toEqual(['day']);
  });

  it('sightings: start-list table first, else the item it came from', () => {
    const data: DiscoverData = { items: [item({ id: 'jbg-1', sightings: [{ taxon: 'ibex', n: 12 }] })], spotSightings: { klingnau: [{ taxon: 'birds', n: 9, species: 3 }] } };
    expect(sightingsFor({ id: 'klingnau' }, data)[0]?.taxon).toBe('birds');
    expect(sightingsFor({ id: 'own-2', discoverId: 'jbg-1' }, data)[0]?.taxon).toBe('ibex');
    expect(sightingsFor({ id: 'own-3' }, data)).toEqual([]);
  });
});
