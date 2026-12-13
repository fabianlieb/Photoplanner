// Landmark search: names from swissNAMES3D (geo.admin.ch SearchServer), height from swissALTI3D. Only the
// search text and the picked point are sent. Peaks and single objects (towers, buildings) are ranked first.

import type { LatLon } from '../engine/types';
import { haversineKm } from '../engine/util';

const SEARCH = 'https://api3.geo.admin.ch/rest/services/api/SearchServer';
const HEIGHT = 'https://api3.geo.admin.ch/rest/services/height';
export const LANDMARK_ATTRIBUTION = 'swisstopo';

export interface LandmarkHit {
  /** «Säntis» */
  name: string;
  /** «Alpiner Gipfel · AI · Schwende-Rüte» */
  detail: string;
  lat: number;
  lon: number;
  /** LV95 */
  e: number;
  n: number;
  km: number;
}

const RANK = ['TLM_NAME_PKT', 'TLM_EINZELOBJEKT', 'TLM_GEBAEUDE', 'tlm_gebaeude', 'TLM_UEBRIGE_BAHN', 'TLM_HALTESTELLE', 'TLM_SIEDLUNGSNAME'];
const rank = (c: string) => (RANK.includes(c) ? RANK.indexOf(c) : RANK.length);
const plain = (s: string) => s.replace(/<[^>]+>/g, '').trim();

type Result = { attrs?: { label?: string; objectclass?: string; lat?: number; lon?: number; y?: number; x?: number } };

export function parseSearch(json: unknown, near: LatLon, max = 8): LandmarkHit[] {
  const results = ((json as { results?: Result[] })?.results ?? []).map((r) => r.attrs).filter((a): a is NonNullable<Result['attrs']> => !!a);
  return results
    .filter((a) => a.label && a.lat !== undefined && a.lon !== undefined && a.y !== undefined && a.x !== undefined)
    .map((a) => {
      const label = a.label as string;
      const name = plain(label.match(/<b>(.*?)<\/b>/)?.[1] ?? label);
      const kind = plain(label.match(/<i>(.*?)<\/i>/)?.[1] ?? '');
      const rest = plain(label.replace(/<i>.*?<\/i>/, '').replace(/<b>.*?<\/b>/, '')).replace(/^[\s-]+/, '');
      return {
        hit: { name, detail: [kind, rest].filter(Boolean).join(' · '), lat: a.lat!, lon: a.lon!, e: a.y!, n: a.x!, km: haversineKm(near, { lat: a.lat!, lon: a.lon! }) },
        rank: rank(a.objectclass ?? ''),
      };
    })
    .filter((x) => x.hit.km <= 250)
    .sort((a, b) => a.rank - b.rank || a.hit.km - b.hit.km)
    // swisstopo lists some objects in two layers: same name within ~100 m → once.
    .filter((x, i, all) => all.findIndex((y) => y.hit.name === x.hit.name && Math.abs(y.hit.e - x.hit.e) < 100 && Math.abs(y.hit.n - x.hit.n) < 100) === i)
    .slice(0, max)
    .map((x) => x.hit);
}

export async function searchLandmarks(text: string, near: LatLon, fetchFn: typeof fetch = fetch): Promise<LandmarkHit[]> {
  const q = new URLSearchParams({ searchText: text, type: 'locations', origins: 'gazetteer', limit: '30', sr: '2056' });
  const r = await fetchFn(`${SEARCH}?${q.toString()}`, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(String(r.status));
  return parseSearch(await r.json(), near);
}

export async function heightAt(e: number, n: number, fetchFn: typeof fetch = fetch): Promise<number> {
  const r = await fetchFn(`${HEIGHT}?easting=${e.toFixed(1)}&northing=${n.toFixed(1)}&sr=2056`, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(String(r.status));
  const h = Number(((await r.json()) as { height?: string }).height);
  if (!Number.isFinite(h)) throw new Error('height');
  return Math.round(h);
}
