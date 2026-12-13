import { describe, expect, it } from 'vitest';
import { SEED_SPOTS } from '../data/seed';
import { days } from './__fixtures__/weather';
import { conditions } from './conditions';
import { rainbowChances, rainStop, type WeatherStep } from './rainbow';
import type { Spot } from './types';
import { computeDayWindows } from './windows';

const ZH = { lat: 47.37, lon: 8.54 };
const hour = (h: number, precipitation: number, sunshine: number): WeatherStep => ({ start: h * 60, length: 60, precipitation, sunshine });

describe('rainbow and rain stop', () => {
  it('finds a rainbow opposite a low evening sun when showers and sun meet', () => {
    const steps = [hour(12, 0.6, 0.5), hour(13, 0, 1), hour(18, 0.6, 0.5), hour(19, 0.1, 0.6)];
    const r = rainbowChances(steps, '2027-06-19', ZH, { start: 11 * 60, end: 21 * 60 });
    // Noon: sun ~66° high, no bow. 18–20 h: sun 10–25° in the WNW, bow in the ESE.
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ start: 18 * 60, end: 20 * 60 });
    expect(r[0]!.direction).toBeGreaterThan(90);
    expect(r[0]!.direction).toBeLessThan(125);
    expect(r[0]!.sunAlt).toBeGreaterThan(15);
    expect(r[0]!.sunAlt).toBeLessThan(30);
  });

  it('no rainbow without sun, or with the sun down', () => {
    expect(rainbowChances([hour(18, 1, 0)], '2027-06-19', ZH, { start: 0, end: 1440 })).toHaveLength(0);
    expect(rainbowChances([hour(22, 1, 1)], '2027-06-19', ZH, { start: 0, end: 1440 })).toHaveLength(0);
  });

  it('rain stops before or in the window and stays dry', () => {
    const steps = [hour(13, 1.2, 0), hour(14, 0.8, 0), hour(15, 0, 0.5), hour(16, 0, 0.8), hour(17, 0, 0.8)];
    expect(rainStop(steps, { start: 16 * 60, end: 19 * 60 })).toEqual({ at: 15 * 60, sunAfter: true });
    // A short break that turns wet again does not count.
    const breakOnly = [hour(14, 0.8, 0), hour(15, 0, 0), hour(16, 0.9, 0), hour(17, 0.9, 0)];
    expect(rainStop(breakOnly, { start: 15 * 60, end: 18 * 60 })).toBeUndefined();
  });

  it('landscape at sunset: rainbow first, with a bonus', () => {
    const spot = SEED_SPOTS.find((s) => s.id === 'hoernli') as Spot;
    const date = '2027-06-19';
    const dw = computeDayWindows(date, spot.point, 27 * 60);
    // Afternoon showers with sun breaks until about 20:00.
    const showers = { point: days(date, 2, {}, (h) => (h >= 16 && h <= 20 ? { precipitation: 0.6, sunshineMinutes: 30, cloudCover: 50 } : { sunshineMinutes: 60 })) };
    const dry = { point: days(date, 2, {}, () => ({ sunshineMinutes: 60 })) };
    const withBow = conditions({ genre: 'landscape', window: 'sunset', date, dw, spot, weather: showers })!;
    const without = conditions({ genre: 'landscape', window: 'sunset', date, dw, spot, weather: dry })!;
    expect(withBow.reasons[0]?.key).toBe('r.rainbow');
    expect(withBow.reasons[0]?.params?.dir).toMatch(/^@compass\.(e|se)$/); // sun in the WNW at sunset in June
    expect(without.reasons.some((r) => r.key === 'r.rainbow')).toBe(false);
  });

  it('street: rain stopping gives wet streets as a reason', () => {
    const spot = SEED_SPOTS.find((s) => s.genres.street) as Spot;
    const date = '2026-12-19';
    const dw = computeDayWindows(date, spot.point, 27 * 60);
    const stops = { point: days(date, 2, {}, (h) => (h >= 12 && h <= 15 ? { precipitation: 1 } : {})) };
    const r = conditions({ genre: 'street', window: 'sunset', date, dw, spot, weather: stops })!;
    expect(r.reasons.map((x) => x.key)).toContain('r.rainStops');
  });
});

describe('15-minute forecast', () => {
  it('parses Open-Meteo minutely_15 into steps per date and skips missing values', async () => {
    const { parseNowcast } = await import('../data/nowcast');
    const json = {
      minutely_15: {
        time: ['2026-12-19T15:45', '2026-12-19T16:00', '2026-12-21T07:15'],
        precipitation: [0.3, 0, null],
        sunshine_duration: [0, 450, null],
      },
    };
    expect(parseNowcast(json)).toEqual({
      '2026-12-19': [
        { start: 945, length: 15, precipitation: 0.3, sunshine: 0 },
        { start: 960, length: 15, precipitation: 0, sunshine: 0.5 },
      ],
    });
  });

  it('rain stop to the quarter hour', () => {
    const q = (m: number, precipitation: number, sunshine: number): WeatherStep => ({ start: m, length: 15, precipitation, sunshine });
    const steps = [q(960, 0.2, 0), q(975, 0.1, 0), q(990, 0, 0.6), q(1005, 0, 1), q(1020, 0, 1), q(1035, 0, 1), q(1050, 0, 1), q(1065, 0, 1), q(1080, 0, 1)];
    expect(rainStop(steps, { start: 1000, end: 1100 })).toEqual({ at: 990, sunAfter: true });
  });
});
