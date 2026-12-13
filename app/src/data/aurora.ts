// Kp index forecast from NOAA SWPC (public, no key, CORS open). Cached for a few hours in the settings table.

import { parseKp, type KpEntry } from '../engine/aurora';
import type { PhotoDB } from './db';

export const KP_URL = 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json';
export const KP_ATTRIBUTION = 'Kp forecast: NOAA SWPC';
const MAX_AGE_HOURS = 3;

interface KpCache {
  fetchedAt: string;
  entries: KpEntry[];
}

export async function loadKp(db: PhotoDB, now: Date = new Date(), fetchFn: typeof fetch = fetch): Promise<KpEntry[]> {
  const row = (await db.settings.get('kp'))?.value as KpCache | undefined;
  if (row && now.getTime() - Date.parse(row.fetchedAt) < MAX_AGE_HOURS * 3600000) return row.entries;
  try {
    const r = await fetchFn(KP_URL, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(String(r.status));
    const entries = parseKp(await r.json());
    if (entries.length) await db.settings.put({ key: 'kp', value: { fetchedAt: now.toISOString(), entries } satisfies KpCache });
    return entries;
  } catch {
    return row?.entries ?? []; // offline: last known forecast
  }
}
