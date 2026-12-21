import { describe, expect, it } from 'vitest';
import { days } from './__fixtures__/weather';
import { HOERNLI, IBERGEREGG, PROFILE } from './__fixtures__/scenario';
import { spotRadar } from './radar';
import type { SpotWeather } from './types';

const D = '2026-12-14';
const dates = [D, '2026-12-15', '2026-12-16'];
const star = { ...HOERNLI, favorite: true };
const fogSea: SpotWeather = { point: days(D, 3, { temperature: 6 }), valley: days(D, 3, { cloudLow: 100, cloudCover: 100, temperature: -2, fogTop: 850 }) };
const dull: SpotWeather = { point: days(D, 3, { cloudCover: 95, cloudLow: 90, cloudMid: 90, cloudHigh: 90 }), valley: days(D, 3) };

describe('spot radar', () => {
  it('reports a fog sea at a watchlist spot, once, with the fog top', () => {
    const hits = spotRadar({ spots: [star], weather: { hoernli: fogSea }, dates, profile: PROFILE });
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({ spotId: 'hoernli', special: true, headline: { key: 'r.fogSeaTop', params: { top: 850 } } });
  });

  it('stays silent for ordinary weather, spots without a star, hidden spots and genres that are off', () => {
    expect(spotRadar({ spots: [star], weather: { hoernli: dull }, dates, profile: PROFILE })).toEqual([]);
    expect(spotRadar({ spots: [HOERNLI], weather: { hoernli: fogSea }, dates, profile: PROFILE })).toEqual([]);
    expect(spotRadar({ spots: [{ ...star, hidden: true }], weather: { hoernli: fogSea }, dates, profile: PROFILE })).toEqual([]);
    const off = { ...PROFILE, genres: { ...PROFILE.genres, landscape: { enabled: false, interest: 'like' as const } } };
    expect(spotRadar({ spots: [star], weather: { hoernli: fogSea }, dates, profile: off })).toEqual([]);
  });

  it('leaves out light that has already started today and is sorted by date', () => {
    const late = spotRadar({ spots: [star], weather: { hoernli: fogSea }, dates: [D], profile: PROFILE, now: { date: D, minutes: 23 * 60 } });
    expect(late).toEqual([]);
    const two = spotRadar({ spots: [star, { ...IBERGEREGG, favorite: true, valley: HOERNLI.valley! }], weather: { hoernli: fogSea, ibergeregg: fogSea }, dates, profile: PROFILE });
    expect(two.length).toBe(2);
    expect(two[0]!.date <= two[1]!.date).toBe(true);
  });
});
