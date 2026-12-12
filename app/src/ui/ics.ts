// iCalendar (.ics) for a chosen plan: leaving → back home, reminders on the eve and before leaving.
// Times are written in UTC, so no VTIMEZONE block is needed. (From the Weekendplanner.)

import type { IsoDate, Minutes, Suggestion } from '../engine/types';
import { addDays, formatTime, zurichMinutes } from '../engine/util';
import { t, tx } from '../i18n';
import { dayShort, factChips, genreName, suggestionTitle, windowName } from './format';

/** Eve reminder: 18:00 the day before. */
export const EVE_REMINDER = 18 * 60;
/** Reminder before leaving, minutes. */
export const DEPARTURE_REMINDER = 30;

/** Zurich local date + minutes (may be ≥ 1440) → UTC instant. */
export function zurichToUtc(date: IsoDate, minutes: Minutes): Date {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const guess = new Date(Date.UTC(y, m - 1, d, 0, minutes));
  const diff = zurichMinutes(guess, date) - minutes;
  return new Date(guess.getTime() - diff * 60000);
}

function utcStamp(d: Date): string {
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

function escapeText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Folds lines longer than 75 octets (RFC 5545), without splitting UTF-8 characters. */
export function foldLine(line: string): string {
  const enc = new TextEncoder();
  const out: string[] = [];
  let current = '';
  let bytes = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    const limit = out.length === 0 ? 75 : 74; // continuation lines start with a space
    if (bytes + n > limit) {
      out.push(current);
      current = '';
      bytes = 0;
    }
    current += ch;
    bytes += n;
  }
  out.push(current);
  return out.join('\r\n ');
}

export interface IcsInput {
  s: Suggestion;
  /** Where to drive to (parking or spot). */
  place: { name: string; lat: number; lon: number };
  navigationUrl: string;
  appUrl: string;
  /** By train: leave and back home from the actual connections. */
  leave?: Minutes;
  home?: Minutes;
  now?: Date;
}

export function buildIcs({ s, place, navigationUrl, appUrl, leave, home, now = new Date() }: IcsInput): string {
  const first = s.shoots[0];
  const last = s.shoots.at(-1) ?? first;
  if (!first || !last) throw new Error('empty suggestion');
  const title = suggestionTitle(s);
  const summary =
    s.kind === 'twoDay'
      ? `${t('weekend.twoDays')}: ${title}`
      : `${genreName(first.genre)}: ${title} (${windowName(first.window, true)})`;
  const dtStart = zurichToUtc(first.date, leave ?? s.departure);
  const endMinutes = home ?? s.returnHome;
  const dtEnd = zurichToUtc(last.date, endMinutes);
  const eve = zurichToUtc(addDays(first.date, -1), EVE_REMINDER);

  const desc: string[] = [];
  for (const sh of s.shoots) {
    if (s.kind === 'twoDay') desc.push(`${dayShort(sh.day)} · ${genreName(sh.genre)} · ${sh.spotName}`);
    desc.push(sh.conditions.reasons.map(tx).join(' '));
    desc.push(factChips(sh.conditions.facts, sh.genre).join(' · '));
  }
  desc.push('', t('cal.schedule'));
  for (const item of s.schedule) {
    const time = item.kind === 'leave' && leave !== undefined ? leave : item.kind === 'home' && home !== undefined ? home : item.time;
    desc.push(`${s.kind === 'twoDay' && item.day ? `${dayShort(item.day)} ` : ''}${formatTime(time)} ${tx(item.text)}`);
  }
  const kit = [...new Set(s.shoots.flatMap((sh) => sh.kit.map((k) => (k.kind === 'accessory' ? t(`acc.${k.ref}`) : k.name))))];
  if (kit.length) desc.push('', t('cal.kit'), ...kit.map((k) => `- ${k}`));
  desc.push('', t('cal.navigation', { url: navigationUrl }), t('cal.app', { url: appUrl }));

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Photoplanner//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${s.id.replace(/[^A-Za-z0-9:-]/g, '-')}@photoplanner`,
    `DTSTAMP:${utcStamp(now)}`,
    `DTSTART:${utcStamp(dtStart)}`,
    `DTEND:${utcStamp(dtEnd.getTime() > dtStart.getTime() ? dtEnd : new Date(dtStart.getTime() + 3600000))}`,
    `SUMMARY:${escapeText(summary)}`,
    `LOCATION:${escapeText(`${place.name} (${place.lat.toFixed(5)}, ${place.lon.toFixed(5)})`)}`,
    `GEO:${place.lat.toFixed(5)};${place.lon.toFixed(5)}`,
    `URL:${appUrl}`,
    `DESCRIPTION:${escapeText(desc.join('\n'))}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeText(t('cal.eve', { spot: title }))}`,
    `TRIGGER;VALUE=DATE-TIME:${utcStamp(eve)}`,
    'END:VALARM',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeText(t('cal.depart', { min: DEPARTURE_REMINDER, spot: title }))}`,
    `TRIGGER:-PT${DEPARTURE_REMINDER}M`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.map(foldLine).join('\r\n') + '\r\n';
}
