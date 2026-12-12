// Checks the start list against swisstopo: for every spot (and its parking) the place name is searched in
// swissNAMES3D (geo.admin.ch SearchServer), the nearest matches are printed with their distance to the stored
// coordinates and the terrain height (swissALTI3D height service). Run: node scripts/verify-spots.mjs [id …]
// Output is for a human to compare; nothing is changed automatically.

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const seed = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'seed.ts'), 'utf8');

/** Search texts: the spot itself and (optionally) the parking / valley station. */
const QUERIES = {
  hoernli: ['Hörnli', 'Steg'],
  laegern: ['Hochwacht', 'Regensberg'],
  raten: ['Raten'],
  uetliberg: ['Uto Kulm', 'Ringlikon'],
  pfannenstiel: ['Hochwacht', 'Pfannenstiel'],
  rigi: ['Rigi Kulm', 'Arth-Goldau'],
  seealpsee: ['Seealpsee', 'Wasserauen'],
  rheinfall: ['Schloss Laufen', 'Neuhausen am Rheinfall'],
  lauterbrunnen: ['Staubbachfall', 'Lauterbrunnen'],
  lavaux: ['Epesses'],
  chasseral: ['Chasseral'],
  susten: ['Sustenpass'],
  grimsel: ['Grimselpass'],
  ibergeregg: ['Ibergeregg'],
  gurnigel: ['Gurnigelpass'],
  glaubenberg: ['Glaubenbergpass'],
  niederhorn: ['Niederhorn', 'Beatenberg'],
  klingnau: ['Klingnauer Stausee', 'Klingnau'],
  neeracherried: ['Neeracherried', 'Neerach'],
  langenberg: ['Wildpark Langenberg', 'Langnau'],
  trupchun: ['Val Trupchun', 'Prasüras'],
  'hoher-kasten': ['Hoher Kasten', 'Brülisau'],
  'zh-oldtown': ['Niederdorf'],
  'zh-west': ['Prime Tower'],
  luzern: ['Kapellbrücke'],
  'bern-oldtown': ['Zytglogge'],
  'bern-rosengarten': ['Rosengarten'],
  'basel-rhine': ['Mittlere Brücke'],
  winterthur: ['Winterthur'],
  stgallen: ['Stiftsbezirk'],
};

function spotsFromSeed() {
  const out = [];
  for (const block of seed.split(/\r?\n  \{\r?\n/).slice(1)) {
    const id = block.match(/id: '([^']+)'/)?.[1];
    const p = block.match(/point: \{ lat: ([\d.]+), lon: ([\d.]+), elevation: (\d+) \}/);
    const k = block.match(/parking: \{ lat: ([\d.]+), lon: ([\d.]+) \}/);
    if (id && p) out.push({ id, point: { lat: +p[1], lon: +p[2], ele: +p[3] }, parking: k ? { lat: +k[1], lon: +k[2] } : undefined });
  }
  return out;
}

const km = (a, b) => {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

/** WGS84 → LV95 (swisstopo approximation, ~1 m). */
function lv95(p) {
  const phi = (p.lat * 3600 - 169028.66) / 10000;
  const lam = (p.lon * 3600 - 26782.5) / 10000;
  const e = 2600072.37 + 211455.93 * lam - 10938.51 * lam * phi - 0.36 * lam * phi * phi - 44.54 * lam ** 3;
  const n = 1200147.07 + 308807.95 * phi + 3745.25 * lam * lam + 76.63 * phi * phi - 194.56 * lam * lam * phi + 119.79 * phi ** 3;
  return { e: Math.round(e), n: Math.round(n) };
}

async function height(p) {
  const { e, n } = lv95(p);
  const r = await fetch(`https://api3.geo.admin.ch/rest/services/height?easting=${e}&northing=${n}&sr=2056`);
  return r.ok ? Math.round(Number((await r.json()).height)) : undefined;
}

async function search(text, near) {
  const q = new URLSearchParams({ searchText: text, type: 'locations', sr: '4326', limit: '30' });
  const r = await fetch(`https://api3.geo.admin.ch/rest/services/api/SearchServer?${q}`);
  const j = await r.json();
  return (j.results ?? [])
    .map((x) => ({ label: x.attrs.label.replace(/<[^>]+>/g, ''), lat: x.attrs.lat, lon: x.attrs.lon }))
    .map((x) => ({ ...x, km: km(near, x) }))
    .filter((x) => x.km < 12)
    .sort((a, b) => a.km - b.km)
    .slice(0, 3);
}

const only = process.argv.slice(2);
for (const s of spotsFromSeed()) {
  if (only.length && !only.includes(s.id)) continue;
  const [spotQ, parkQ] = QUERIES[s.id] ?? [];
  const h = await height(s.point);
  console.log(`\n${s.id}  stored ${s.point.lat}, ${s.point.lon}  ${s.point.ele} m (terrain there: ${h} m)`);
  if (spotQ) for (const m of await search(spotQ, s.point)) console.log(`  spot?    ${m.label.padEnd(50)} ${m.lat.toFixed(5)}, ${m.lon.toFixed(5)}  ${m.km.toFixed(2)} km  ${await height(m)} m`);
  if (parkQ && s.parking) for (const m of await search(parkQ, s.parking)) console.log(`  parking? ${m.label.padEnd(50)} ${m.lat.toFixed(5)}, ${m.lon.toFixed(5)}  ${m.km.toFixed(2)} km`);
}
