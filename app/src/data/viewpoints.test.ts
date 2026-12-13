import { describe, expect, it } from 'vitest';
import { HOERNLI, HOME } from '../engine/__fixtures__/scenario';
import data from '../../public/catalog/viewpoints.json';
import { newViewpoints, viewpointToSpot, type Viewpoint } from './viewpoints';

const ALL = (data as { viewpoints: Viewpoint[] }).viewpoints;

describe('OpenStreetMap viewpoints', () => {
  it('the snapshot has named viewpoints in Switzerland with heights', () => {
    expect(ALL.length).toBeGreaterThan(500);
    for (const v of ALL) {
      expect(v.lat).toBeGreaterThan(45.7);
      expect(v.lat).toBeLessThan(47.9);
      expect(v.ele).toBeGreaterThan(150);
      expect(v.name).not.toMatch(/^\d/);
    }
  });

  it('leaves out viewpoints that are already spots and sorts by distance', () => {
    const near: Viewpoint = { id: 'osm-1', name: 'At Hörnli', lat: HOERNLI.point.lat + 0.001, lon: HOERNLI.point.lon, ele: 1130 };
    const far: Viewpoint = { id: 'osm-2', name: 'Far', lat: 46.5, lon: 8.0, ele: 2000 };
    const close: Viewpoint = { id: 'osm-3', name: 'Close', lat: 47.4, lon: 8.6, ele: 600 };
    const list = newViewpoints([near, far, close], [HOERNLI], HOME);
    expect(list.map((v) => v.id)).toEqual(['osm-3', 'osm-2']);
  });

  it('becomes an own spot on the watchlist; astro only where the sky is dark', () => {
    const city = viewpointToSpot({ id: 'osm-9', name: 'Lindenhof', lat: 47.3729, lon: 8.5408, ele: 428 }, 'note');
    expect(city.own).toBe(true);
    expect(city.favorite).toBe(true);
    expect(city.genres.landscape).toBeDefined();
    expect(city.genres.astro).toBeUndefined();
    expect(city.link).toBe('https://www.openstreetmap.org/node/9');
    const pass = viewpointToSpot({ id: 'osm-10', name: 'Grimsel', lat: 46.5615, lon: 8.3377, ele: 2165 }, 'note');
    expect(pass.genres.astro).toBeDefined();
  });
});
