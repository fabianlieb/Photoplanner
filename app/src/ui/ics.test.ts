import { describe, expect, it } from 'vitest';
import { clear } from '../engine/__fixtures__/weather';
import { GEAR, HOERNLI, HOME, INPUT, PROFILE } from '../engine/__fixtures__/scenario';
import { suggest } from '../engine/suggest';
import { buildIcs, foldLine, zurichToUtc } from './ics';

describe('calendar file', () => {
  it('converts Zurich time to UTC (winter +1 h, summer +2 h)', () => {
    expect(zurichToUtc('2026-12-12', 6 * 60).toISOString()).toBe('2026-12-12T05:00:00.000Z');
    expect(zurichToUtc('2027-07-10', 6 * 60).toISOString()).toBe('2027-07-10T04:00:00.000Z');
    expect(zurichToUtc('2026-12-12', 25 * 60).toISOString()).toBe('2026-12-13T00:00:00.000Z');
  });

  it('folds long lines at 75 bytes', () => {
    const line = `DESCRIPTION:${'ä'.repeat(100)}`;
    for (const part of foldLine(line).split('\r\n')) expect(new TextEncoder().encode(part).length).toBeLessThanOrEqual(75);
  });

  it('builds an event from leaving to back home with two reminders', () => {
    const r = suggest({
      input: { ...INPUT, windows: { sat: ['sunrise'], sun: [] }, allowOvernight: false },
      profile: PROFILE,
      gear: GEAR,
      spots: [HOERNLI],
      weather: { hoernli: clear('2026-12-12') },
      days: { sat: '2026-12-12', sun: '2026-12-13' },
      startPoint: HOME,
    });
    const s = r.suggestions[0];
    expect(s).toBeDefined();
    const ics = buildIcs({ s: s!, place: { name: 'Hörnli', lat: 47.35, lon: 8.93 }, navigationUrl: 'https://maps.example', appUrl: 'https://app.example', now: new Date('2026-12-10T12:00:00Z') });
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain('SUMMARY:Landscape: Hörnli (sunrise)');
    expect(ics.match(/BEGIN:VALARM/g)).toHaveLength(2);
    expect(ics).toContain('TRIGGER;VALUE=DATE-TIME:20261211T170000Z'); // 18:00 the evening before
    const start = ics.match(/DTSTART:(\d{8}T\d{4})/)?.[1];
    expect(start?.startsWith('20261212T0')).toBe(true);
    // Train: leave and back home from the connections.
    const byTrain = buildIcs({ s: s!, place: { name: 'Hörnli', lat: 47.35, lon: 8.93 }, navigationUrl: 'x', appUrl: 'y', leave: 5 * 60 + 30, home: 11 * 60 });
    expect(byTrain).toContain('DTSTART:20261212T043000Z');
    expect(byTrain).toContain('DTEND:20261212T100000Z');
  });
});
