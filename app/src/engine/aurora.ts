// Aurora: from the planetary Kp index forecast (NOAA SWPC). At ~47° N a camera can catch the aurora low on the
// northern horizon from about Kp 6; from about Kp 7 it can be seen. Rare in Switzerland, but it happened in
// 2024 and 2025.

import { THRESHOLDS } from './thresholds';
import type { IsoDate, Minutes, TimeWindow } from './types';
import { zurichMinutes } from './util';

export interface KpEntry {
  /** UTC instant, ISO. */
  time: string;
  kp: number;
  kind: 'observed' | 'estimated' | 'predicted';
}

/** NOAA «noaa-planetary-k-index-forecast.json» (array of objects; older versions: header row + arrays). */
export function parseKp(json: unknown): KpEntry[] {
  if (!Array.isArray(json)) return [];
  const out: KpEntry[] = [];
  for (const row of json) {
    let time: unknown;
    let kp: unknown;
    let kind: unknown;
    if (Array.isArray(row)) [time, kp, kind] = row;
    else if (row && typeof row === 'object') ({ time_tag: time, kp, observed: kind } = row as Record<string, unknown>);
    const k = Number(kp);
    if (typeof time !== 'string' || !Number.isFinite(k)) continue;
    out.push({ time: `${time.replace(' ', 'T').replace(/Z?$/, '')}Z`, kp: k, kind: kind === 'observed' || kind === 'estimated' ? kind : 'predicted' });
  }
  return out;
}

export type AuroraLevel = 'photo' | 'visible';

export interface AuroraNight {
  kp: number;
  level: AuroraLevel;
}

/** Highest Kp in the dark hours of the night starting on `date` (3-hour blocks overlapping the window). */
export function auroraNight(entries: readonly KpEntry[], date: IsoDate, dark: TimeWindow, cfg = THRESHOLDS.aurora): AuroraNight | undefined {
  let max = 0;
  for (const e of entries) {
    const start: Minutes = zurichMinutes(new Date(e.time), date);
    const end = start + 180;
    if (end > dark.start && start < dark.end) max = Math.max(max, e.kp);
  }
  if (max >= cfg.kpVisible) return { kp: max, level: 'visible' };
  if (max >= cfg.kpPhoto) return { kp: max, level: 'photo' };
  return undefined;
}
