import { describe, expect, it } from 'vitest';
import { meteorShowerNear } from './astro';
import { formatTime } from './util';
import { computeDayWindows } from './windows';

const ZURICH = { lat: 47.3769, lon: 8.5417, elevation: 410 };

describe('light windows follow the date', () => {
  it('December: sunrise window around 07:20–09:00, sunset around 15:45–17:15', () => {
    const dw = computeDayWindows('2026-12-12', ZURICH, 25 * 60);
    expect(dw.windows.sunrise.start).toBeGreaterThan(7 * 60);
    expect(dw.windows.sunrise.start).toBeLessThan(7 * 60 + 40);
    expect(dw.windows.sunrise.end).toBeGreaterThan(8 * 60 + 40);
    expect(dw.windows.sunrise.end).toBeLessThan(9 * 60 + 20);
    expect(dw.windows.sunset.start).toBeGreaterThan(15 * 60 + 20);
    expect(dw.windows.sunset.end).toBeLessThan(17 * 60 + 30);
    // Published sunrise in Zürich on 12 Dec: about 08:05 (valley: no dip correction; sources differ by a few minutes).
    expect(formatTime(dw.astro.sunrise)).toMatch(/^08:0\d$/);
    expect(formatTime(dw.astro.sunset)).toMatch(/^16:3\d$/);
  });

  it('June: sunrise window starts before 05:00 and the day window is long', () => {
    const dw = computeDayWindows('2027-06-19', ZURICH, 25 * 60);
    expect(dw.windows.sunrise.start).toBeLessThan(5 * 60);
    expect(dw.windows.day.end - dw.windows.day.start).toBeGreaterThan(13 * 60);
    expect(dw.windows.sunset.end).toBeGreaterThan(22 * 60);
  });

  it('windows are contiguous: sunrise → day → sunset → night', () => {
    const dw = computeDayWindows('2026-12-12', ZURICH, 25 * 60);
    expect(dw.windows.day.start).toBe(dw.windows.sunrise.end);
    expect(dw.windows.sunset.start).toBe(dw.windows.day.end);
    expect(dw.windows.night.start).toBe(dw.windows.sunset.end);
    expect(dw.windows.night.end).toBe(25 * 60);
  });

  it('night lasts at least an hour even with an early «night until»', () => {
    const dw = computeDayWindows('2027-06-19', ZURICH, 22 * 60);
    expect(dw.windows.night.end - dw.windows.night.start).toBeGreaterThanOrEqual(60);
  });

  it('dark sky in winter, sun rises in the south-east', () => {
    const dw = computeDayWindows('2026-12-12', ZURICH, 25 * 60);
    expect(dw.astro.darkStart).toBeDefined();
    expect(dw.astro.darkEnd).toBeGreaterThan(1440);
    expect(dw.astro.sunriseAzimuth).toBeGreaterThan(115);
    expect(dw.astro.sunriseAzimuth).toBeLessThan(135);
  });
});

describe('meteor showers', () => {
  it('finds the Geminids around 13 December', () => {
    expect(meteorShowerNear('2026-12-13')).toBe('geminids');
    expect(meteorShowerNear('2026-12-12')).toBe('geminids');
    expect(meteorShowerNear('2026-12-20')).toBeUndefined();
  });
});
