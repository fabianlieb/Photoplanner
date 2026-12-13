import { describe, expect, it } from 'vitest';
import { SEED_SPOTS } from '../data/seed';
import { clear } from './__fixtures__/weather';
import { GEAR, HOME, INPUT, PROFILE } from './__fixtures__/scenario';
import { comingUp, inSeason, isActive, SEASON_ITEMS, seasonFor } from './season';
import { suggest } from './suggest';
import type { Spot } from './types';

const item = (id: string) => SEASON_ITEMS.find((i) => i.id === id)!;
const spot = (id: string) => SEED_SPOTS.find((s) => s.id === id) as Spot;

describe('what is in season', () => {
  it('handles ranges over the new year', () => {
    expect(isActive(item('ibexRut'), '2026-12-05')).toBe(true);
    expect(isActive(item('ibexRut'), '2027-01-20')).toBe(true);
    expect(isActive(item('ibexRut'), '2027-02-10')).toBe(false);
    expect(isActive(item('redDeerRut'), '2026-09-30')).toBe(true);
  });

  it('lists the season now, incl. meteor showers, and what comes soon', () => {
    const ids = inSeason('2026-12-13').map((i) => i.id);
    expect(ids).toEqual(expect.arrayContaining(['ibexRut', 'chamoisRut', 'waterbirds', 'fogSeaSeason', 'christmasMarkets', 'meteor:geminids']));
    expect(comingUp('2026-10-01').map((i) => i.id)).toEqual(expect.arrayContaining(['larchGold', 'autumnColours']));
  });

  it('matches spots by highlight or by elevation', () => {
    expect(seasonFor(spot('niederhorn'), 'wildlife', '2026-12-13')[0]?.id).toBe('ibexRut');
    expect(seasonFor(spot('niederhorn'), 'wildlife', '2026-08-13')).toHaveLength(0);
    const larches: Spot = { ...spot('hoernli'), point: { ...spot('hoernli').point, elevation: 1900 } };
    expect(seasonFor(larches, 'landscape', '2026-10-20')[0]?.id).toBe('larchGold');
    expect(seasonFor(spot('hoernli'), 'landscape', '2026-10-20')[0]?.id).toBe('autumnColours');
  });

  it('adds the season as the first reason in a suggestion', () => {
    const niederhorn = spot('niederhorn');
    const r = suggest({
      input: { ...INPUT, maxTravelHours: 3, focus: 'wildlife', windows: { sat: ['day'], sun: ['day'] } },
      profile: PROFILE,
      gear: GEAR,
      spots: [niederhorn],
      weather: { niederhorn: clear('2026-12-19') },
      days: { sat: '2026-12-19', sun: '2026-12-20' },
      startPoint: HOME,
    });
    const wild = r.suggestions.flatMap((s) => s.shoots).find((sh) => sh.genre === 'wildlife');
    expect(wild?.conditions.reasons[0]).toEqual({ key: 'r.season', params: { item: '@season.ibexRut' } });
  });
});
