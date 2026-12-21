// Display helpers: dates, windows, facts, ratings. All texts go through i18n.

import type { MiniIconName } from './miniIcons';
import type { ConditionFacts, DayKey, ExclusionReason, Genre, IsoDate, LightWindow, Shoot, Spot, Suggestion, TravelMode, WeekendInput } from '../engine/types';
import { DAY_KEYS } from '../engine/types';
import type { ChangedFact, FactChange } from '../engine/check';
import { formatTime, zurichToday } from '../engine/util';
import { getLanguage, locale, t } from '../i18n';

export const fmtTime = formatTime;

function utcDate(d: IsoDate): Date {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, day ?? 1, 12));
}

/** «12 Dec» / «12. Dez.» */
export function shortDate(d: IsoDate): string {
  return new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(utcDate(d));
}

/** «Aug» / «Aug.» for a month 1–12. */
export function monthShort(m: number): string {
  return new Intl.DateTimeFormat(locale(), { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, m - 1, 15)));
}

/** A discover item's name; unnamed bird hides are called by their kind. */
export const discoverName = (v: { name: string; nameDe?: string; kind: string }) => spotName(v) || t(`kind.${v.kind}`);

/** «Viewpoint · 1,240 photos · from Hide X» – what a discover item is. */
export function discoverMeta(v: { kind: string; photos: number; ruin?: boolean; level?: string; via?: string }): string {
  const kind = t(v.ruin ? 'kind.ruin' : `kind.${v.kind}`);
  return [
    v.level ? `${kind} (${t(`discover.level.${v.level}`)})` : kind,
    v.photos > 0 ? t(v.photos >= 500 ? 'discover.photosMax' : 'discover.photos', { n: v.photos.toLocaleString(locale()) }) : undefined,
    v.via ? t('discover.via', { name: v.via }) : undefined,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** «Ibex 1,034 · Chamois 210 · most reported in May, Aug, Oct» / «288 bird species (154,225 records) · …». */
export function sightingsLine(list: readonly { taxon: string; n: number; species?: number; months?: number[] }[]): string {
  const parts = list.map((s) =>
    s.taxon === 'birds'
      ? t('sightings.birds', { species: s.species ?? 0, n: s.n.toLocaleString(locale()) })
      : t('sightings.mammal', { taxon: t(`taxon.${s.taxon}`), n: s.n.toLocaleString(locale()) }),
  );
  const months = list.find((s) => s.months?.length)?.months;
  if (months) parts.push(t('sightings.months', { months: months.map(monthShort).join(', ') }));
  return parts.join(' · ');
}

/** «12–13 Dec» for the weekend overline. */
export function weekendDates(days: Partial<Record<DayKey, IsoDate>>): string {
  const list = DAY_KEYS.map((k) => days[k]).filter((d): d is IsoDate => !!d);
  if (list.length === 0) return '';
  if (list.length === 1) return shortDate(list[0] as IsoDate);
  const [a, b] = list as [IsoDate, IsoDate];
  return a.slice(0, 7) === b.slice(0, 7) ? `${Number(a.slice(8, 10))}–${shortDate(b)}` : `${shortDate(a)} – ${shortDate(b)}`;
}

export const dayName = (d: DayKey) => t(`day.${d}`);
export const dayShort = (d: DayKey) => t(`dayShort.${d}`);

/** Window name; lower case inside English sentences (German nouns stay capitalised). */
export function windowName(w: LightWindow, inSentence = false): string {
  const s = t(`window.${w}`);
  return inSentence && getLanguage() === 'en' ? s.toLowerCase() : s;
}

export const genreName = (g: Genre) => t(`genre.${g}`);

/** «car» inside an English sentence, «Auto» in German (nouns stay capitalised). */
export function modeName(mode: TravelMode): string {
  const s = t(`mode.${mode}`);
  return getLanguage() === 'en' ? s.toLowerCase() : s;
}

/** «Sat sunrise, sunset · Sun day, night · 2 h car · Home» */
export function settingsLine(input: WeekendInput, startName: string, days: Partial<Record<DayKey, IsoDate>>): string {
  const parts = DAY_KEYS.filter((k) => days[k]).map((k) => {
    const ws = input.windows[k];
    return `${dayShort(k)} ${ws.length > 0 ? ws.map((w) => windowName(w, true)).join(', ') : t('weekend.noWindowShort')}`;
  });
  const line = t('weekend.settingsLine', {
    windows: parts.join(' · '),
    travel: t('common.hours', { n: input.maxTravelHours }),
    mode: modeName(input.travelMode),
    start: startName,
  });
  return input.allowOvernight ? `${line} · ${t('weekend.overnight')}` : line;
}

export type Rating = 'veryGood' | 'good' | 'fair';

export function rating(conditionScore: number): Rating {
  return conditionScore >= 75 ? 'veryGood' : conditionScore >= 60 ? 'good' : 'fair';
}

export const RATING_SWATCH: Record<Rating, string> = { veryGood: 'green', good: 'orange', fair: 'unknown' };

/** Weather facts as short chips, the most relevant first for the genre. */
export function factChips(f: ConditionFacts, genre: Genre): string[] {
  const out: string[] = [];
  out.push(f.tempMin === f.tempMax ? t('fact.tempOne', { t: f.tempMin }) : t('fact.temp', { min: f.tempMin, max: f.tempMax }));
  if (f.fogSea !== undefined && f.fogSea >= 30) out.push(t('fact.fogSea', { n: f.fogSea }));
  if (f.fogTop !== undefined) out.push(t('fact.fogTop', { m: f.fogTop }));
  if (genre === 'landscape') out.push(t('fact.lowCloud', { n: f.lowCloudMean }));
  out.push(t('fact.cloud', { n: f.cloudMean }));
  if (genre === 'astro' && f.moonIllumination !== undefined) out.push(t('fact.moon', { n: Math.round(f.moonIllumination * 100) }));
  out.push(t('fact.wind', { n: f.gustMax }));
  out.push(f.precipSum > 0 ? t('fact.precip', { n: f.precipSum }) : t('fact.dry'));
  if (f.newSnow72h) out.push(t('fact.snow', { n: f.newSnow72h }));
  return out;
}

export interface FactPart {
  icon: MiniIconName;
  /** Short value next to the symbol: «6 °C», «27 km/h». */
  short: string;
  /** Full words for screen readers and the tooltip. */
  text: string;
}

/** Weather facts as symbol + short value, the most relevant first for the genre (like the Weekendplanner). */
export function factParts(f: ConditionFacts, genre: Genre): FactPart[] {
  const temp = f.tempMin === f.tempMax ? `${f.tempMin} °C` : `${f.tempMin}–${f.tempMax} °C`;
  const parts: Record<string, FactPart | undefined> = {
    temp: { icon: 'temp', short: temp, text: f.tempMin === f.tempMax ? t('fact.tempOne', { t: f.tempMin }) : t('fact.temp', { min: f.tempMin, max: f.tempMax }) },
    fogSea: f.fogSea !== undefined && f.fogSea >= 30 ? { icon: 'fog', short: `${f.fogSea} %`, text: t('fact.fogSea', { n: f.fogSea }) } : undefined,
    fogTop: f.fogTop !== undefined ? { icon: 'fogTop', short: `~${f.fogTop} m`, text: t('fact.fogTop', { m: f.fogTop }) } : undefined,
    lowCloud: { icon: 'cloudLow', short: `${f.lowCloudMean} %`, text: t('fact.lowCloud', { n: f.lowCloudMean }) },
    cloud: { icon: 'cloud', short: `${f.cloudMean} %`, text: t('fact.cloud', { n: f.cloudMean }) },
    moon: f.moonIllumination !== undefined ? { icon: 'moon', short: `${Math.round(f.moonIllumination * 100)} %`, text: t('fact.moon', { n: Math.round(f.moonIllumination * 100) }) } : undefined,
    wind: { icon: 'wind', short: `${f.gustMax} km/h`, text: t('fact.wind', { n: f.gustMax }) },
    precip: f.precipSum > 0 ? { icon: 'rain', short: `${f.precipSum} mm`, text: t('fact.precip', { n: f.precipSum }) } : { icon: 'dry', short: t('fact.dry'), text: t('fact.dry') },
    snow: f.newSnow72h ? { icon: 'snow', short: `${f.newSnow72h} cm`, text: t('fact.snow', { n: f.newSnow72h }) } : undefined,
  };
  const order: Record<Genre, string[]> = {
    landscape: ['temp', 'fogSea', 'fogTop', 'lowCloud', 'cloud', 'wind', 'precip', 'snow'],
    astro: ['temp', 'cloud', 'moon', 'wind', 'precip', 'snow'],
    wildlife: ['temp', 'cloud', 'wind', 'precip', 'snow'],
    street: ['temp', 'precip', 'cloud', 'wind', 'snow'],
  };
  return order[genre].map((k) => parts[k]).filter((p): p is FactPart => !!p);
}

/** «17 min», «1 h 49» */
export function durationShort(min: number): string {
  const m = Math.round(min);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}`;
}

/** «18:05» of an instant, Zurich time; with the weekday when it was not today. */
export function clock(iso: string): string {
  const d = new Date(iso);
  const time = new Intl.DateTimeFormat('de-CH', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Zurich' }).format(d);
  return zurichToday(d) === zurichToday() ? time : `${new Intl.DateTimeFormat(locale(), { weekday: 'short', timeZone: 'Europe/Zurich' }).format(d)} ${time}`;
}

/** «Wed» / «Mi» for a date. */
export function weekdayShort(d: IsoDate): string {
  return new Intl.DateTimeFormat(locale(), { weekday: 'short', timeZone: 'UTC' }).format(utcDate(d)).replace('.', '');
}

/** «1.4 MB» */
export const fileSize = (bytes: number): string => (bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1e3))} KB` : `${(bytes / 1e6).toFixed(1)} MB`);

const CHANGE: Record<ChangedFact, { icon: MiniIconName; unit: string }> = {
  cloud: { icon: 'cloud', unit: '%' },
  lowCloud: { icon: 'cloudLow', unit: '%' },
  precip: { icon: 'rain', unit: 'mm' },
  wind: { icon: 'wind', unit: 'km/h' },
  fogSea: { icon: 'fog', unit: '%' },
};
export const changeIcon = (c: FactChange): MiniIconName => CHANGE[c.fact].icon;
export const changeLabel = (c: FactChange): string => t(`check.fact.${c.fact}`);
export const changeValues = (c: FactChange): [string, string] => [`${c.from} ${CHANGE[c.fact].unit}`, `${c.to} ${CHANGE[c.fact].unit}`];
/** «cloud 20 → 85 %» */
export const changeText = (c: FactChange): string => {
  const label = getLanguage() === 'de' ? changeLabel(c) : changeLabel(c).toLowerCase(); // German nouns keep their capital
  return `${label} ${c.from}\u00a0→\u00a0${c.to}\u00a0${CHANGE[c.fact].unit}`;
};

/** Overline of a suggestion card: «1 · Landscape · Sat · Sunrise» or «2 · Two days · Sat sunset + Sun sunrise». */
export function overline(s: Suggestion, prefix: string): string {
  const [a, b] = s.shoots as [Shoot, Shoot | undefined];
  if (s.kind === 'twoDay' && b) {
    return `${prefix} · ${t('weekend.twoDays')} · ${dayShort(a.day)} ${windowName(a.window, true)} + ${dayShort(b.day)} ${windowName(b.window, true)}`;
  }
  return `${prefix} · ${genreName(a.genre)} · ${dayShort(a.day)} · ${windowName(a.window)}`;
}

/** A spot's name in the app's language. */
export const spotName = (s: Pick<Spot, 'name' | 'nameDe'>) => (getLanguage() === 'de' && s.nameDe ? s.nameDe : s.name);
export const spotNote = (s: Pick<Spot, 'note' | 'noteDe'>) => (getLanguage() === 'de' && s.noteDe ? s.noteDe : s.note);
export const shootName = (sh: Pick<Shoot, 'spotName' | 'spotNameDe'>) => (getLanguage() === 'de' && sh.spotNameDe ? sh.spotNameDe : sh.spotName);

/** Title: the spot (or both spots of a two-day trip). */
export function suggestionTitle(s: Suggestion): string {
  const names = [...new Set(s.shoots.map(shootName))];
  return names.join(' + ');
}

/** The most common exclusion reasons, for the «nothing fits» hint. */
export function exclusionSummary(excluded: Partial<Record<ExclusionReason, number>>, max = 3): string {
  return (Object.entries(excluded) as [ExclusionReason, number][])
    .filter(([r]) => r !== 'hidden' && r !== 'focus')
    .sort((a, b) => b[1] - a[1])
    .slice(0, max)
    .map(([r]) => t(`excl.${r}`))
    .join(', ');
}

const DIRS = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'] as const;
export function compassDir(deg: number): string {
  return t(`compass.${DIRS[Math.round((((deg % 360) + 360) % 360) / 45) % 8]}`);
}

/** «updated today 07:12» */
export function updatedLabel(iso: string): string {
  const d = new Date(iso);
  const time = new Intl.DateTimeFormat(locale(), { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Zurich' }).format(d);
  const day = new Intl.DateTimeFormat(locale(), { weekday: 'short', timeZone: 'Europe/Zurich' }).format(d);
  return t('weekend.updated', { when: `${day} ${time}` });
}

/** «0:45» style hours for a time of day past midnight. */
export function minutesToInput(m: number): string {
  return formatTime(m);
}

export function inputToMinutes(s: string): number | undefined {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s);
  if (!m) return undefined;
  return Number(m[1]) * 60 + Number(m[2]);
}
