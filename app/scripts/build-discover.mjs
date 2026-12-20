// Spots to discover: one curated file (public/catalog/discover.json) from open data, for the map and Spots → Discover.
//
//  - Photo popularity: number of geotagged pictures on Wikimedia Commons within 300 m (counts only; cached in
//    scripts/data/commons-counts.json so the monthly run only asks for new places).
//  - Most photographed (20): well-known subjects (Wikidata: waterfalls, gorges, castles, abbeys, bridges, …) and
//    OSM places ranked by photo count.
//  - Best viewpoints (100): OSM viewpoints ranked by photo count, +bonus inside a federal landscape (BLN) and
//    above 1000 m, at least 2 km apart.
//  - Federal water and migratory bird reserves and game reserves (BAFU, geo.admin.ch): one dot per reserve, placed
//    on a bird hide / observation tower / viewpoint inside or next to it.
//  - Protected towns of national importance (ISOS, BAK): towns and small towns, best 50 by photos.
//  - OSM bird hides (30), observation towers (20), waterfalls (30), castles (30), best by photos.
//  - Reported wildlife sightings (GBIF.org) for wildlife dots and the start list's wildlife spots.
// Everything within reach of a start-list spot is left out. Inputs from scripts/build-osm.mjs: scripts/data/osm-*.json.
// Run: node scripts/build-discover.mjs

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(root, 'scripts', 'data');
const UA = 'spot-builder/0.2 (open-source build script)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const readJson = (p, fallback) => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : fallback);

const LIMITS = { popular: 20, viewpoints: 100, towns: 50, birdHides: 30, towers: 20, waterfalls: 30, castles: 30 };

// ------------------------------------------------------------------ geometry
const R = 6371;
function km(a, b) {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function inRing(p, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > p.lat !== yj > p.lat && p.lon < ((xj - xi) * (p.lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
const polys = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []);
const inGeom = (p, g) => polys(g).some(([outer, ...holes]) => inRing(p, outer) && !holes.some((h) => inRing(p, h)));
/** Distance to the nearest vertex (the inventories are detailed, so close to the edge distance). */
function distToGeom(p, g) {
  if (inGeom(p, g)) return 0;
  let best = Infinity;
  for (const poly of polys(g)) for (const ring of poly) for (let i = 0; i < ring.length; i += 3) best = Math.min(best, km(p, { lon: ring[i][0], lat: ring[i][1] }));
  return best;
}
/** A point inside the largest part (area centroid, or the vertex nearest to it). */
function insidePoint(g) {
  let best;
  let bestA = 0;
  for (const [outer] of polys(g)) {
    let a = 0;
    let cx = 0;
    let cy = 0;
    for (let i = 0, j = outer.length - 1; i < outer.length; j = i++) {
      const f = outer[j][0] * outer[i][1] - outer[i][0] * outer[j][1];
      a += f;
      cx += (outer[j][0] + outer[i][0]) * f;
      cy += (outer[j][1] + outer[i][1]) * f;
    }
    if (Math.abs(a) > bestA) {
      bestA = Math.abs(a);
      best = { outer, c: { lon: cx / (3 * a), lat: cy / (3 * a) } };
    }
  }
  if (!best) return undefined;
  if (inRing(best.c, best.outer)) return best.c;
  let v = best.outer[0];
  for (const q of best.outer) if (km(best.c, { lon: q[0], lat: q[1] }) < km(best.c, { lon: v[0], lat: v[1] })) v = q;
  return { lon: v[0], lat: v[1] };
}
const round = (p) => ({ lat: Number(p.lat.toFixed(5)), lon: Number(p.lon.toFixed(5)) });

// ------------------------------------------------------------------ http helpers
async function getJson(url, opts = {}) {
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(url, { ...opts, headers: { 'User-Agent': UA, ...(opts.headers ?? {}) } });
      if (r.status === 429 || r.status >= 500) throw new Error(String(r.status));
      if (!r.ok) throw new Error(`${r.status} ${url.slice(0, 80)}`);
      return await r.json();
    } catch (e) {
      if (i === 3) throw e;
      await sleep(1500 * (i + 1));
    }
  }
}
async function pool(items, n, fn) {
  let k = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (k < items.length) await fn(items[k++]);
    }),
  );
}

// ------------------------------------------------------------------ start list (to leave out what we have)
function seedSpots() {
  const seed = readFileSync(join(root, 'src', 'data', 'seed.ts'), 'utf8');
  const out = [];
  for (const block of seed.split(/\r?\n  \{\r?\n/).slice(1)) {
    const id = block.match(/id: '([^']+)'/)?.[1];
    const p = block.match(/point: \{ lat: ([\d.]+), lon: ([\d.]+), elevation: (\d+) \}/);
    if (!id || !p) continue;
    const genres = [...new Set([...block.matchAll(/\b(landscape|astro|wildlife|street): \{ ?windows/g)].map((m) => m[1]))];
    const highlights = (block.match(/highlights: \[([^\]]*)\]/)?.[1] ?? '').match(/[a-z_]+/g) ?? [];
    out.push({ id, lat: +p[1], lon: +p[2], ele: +p[3], genres, highlights });
  }
  return out;
}
const SEED = seedSpots();
const nearSeed = (p, kmMax, genre) => SEED.some((s) => (!genre || s.genres.includes(genre)) && km(s, p) < kmMax);

// ------------------------------------------------------------------ sources
console.log(`start list: ${SEED.length} spots`);
const osmVp = readJson(join(dataDir, 'osm-viewpoints.json'), { viewpoints: [] }).viewpoints.map((v) => ({ ...v, name: v.name.split(' / ')[0].trim() }));
const osmExtras = readJson(join(dataDir, 'osm-extras.json'), { elements: [] }).elements;
if (osmVp.length < 200 || osmExtras.length < 200) throw new Error('OSM inputs missing – run scripts/build-osm.mjs first');

const extras = osmExtras
  .map((e) => {
    const t = e.tags ?? {};
    const lat = e.lat ?? e.center?.lat;
    const lon = e.lon ?? e.center?.lon;
    const kind = t.leisure === 'bird_hide' ? 'bird_hide' : t.man_made === 'tower' ? 'tower' : t.waterway === 'waterfall' || t.natural === 'waterfall' ? 'waterfall' : 'castle';
    const name = String(t.name ?? '').split(' / ')[0].trim();
    return { id: `osm-${e.type[0]}${e.id}`, kind, name, nameDe: t['name:de'], lat, lon, wikidata: t.wikidata, link: `https://www.openstreetmap.org/${e.type}/${e.id}`, ruin: t.ruins === 'yes' || t.castle_type === 'ruins' };
  })
  .filter((x) => x.lat && x.lon && (x.name || x.kind === 'bird_hide') && !/^\d/.test(x.name));

async function inventory(layer) {
  const out = [];
  for (let offset = 0; offset < 2000; offset += 200) {
    const q = new URLSearchParams({ geometryType: 'esriGeometryEnvelope', geometry: '5.9,45.8,10.5,47.9', sr: '4326', layers: `all:${layer}`, tolerance: '0', returnGeometry: 'true', geometryFormat: 'geojson', limit: '200', offset: String(offset), lang: 'de' });
    const j = await getJson(`https://api3.geo.admin.ch/rest/services/api/MapServer/identify?${q}`);
    const r = j.results ?? [];
    out.push(...r);
    if (r.length < 200) break;
  }
  return out;
}
/** Features grouped by reserve (several parts / protection zones per reserve). */
function group(features, key, name) {
  const m = new Map();
  for (const f of features) {
    const k = f.properties?.[key] ?? f.attributes?.[key];
    if (k === undefined) continue;
    const g = m.get(k) ?? { key: k, name: f.properties?.[name] ?? f.attributes?.[name], props: f.properties ?? f.attributes, geoms: [] };
    g.geoms.push(f.geometry);
    m.set(k, g);
  }
  return [...m.values()];
}

console.log('federal inventories …');
const birdReserves = group(await inventory('ch.bafu.bundesinventare-vogelreservate'), 'objnummer', 'name');
const gameReserves = group(await inventory('ch.bafu.bundesinventare-jagdbanngebiete'), 'objektnummer', 'gebietsname');
const bln = await inventory('ch.bafu.bundesinventare-bln');
console.log(`  bird reserves ${birdReserves.length}, game reserves ${gameReserves.length}, BLN parts ${bln.length}`);
const inBln = (p) => bln.some((f) => inGeom(p, f.geometry));

console.log('protected towns (ISOS) …');
const towns = new Map();
for (const text of ['Stadt', 'Kleinstadt', 'ville', 'bourg', 'città', 'borgo']) {
  const q = new URLSearchParams({ layer: 'ch.bak.bundesinventar-schuetzenswerte-ortsbilder', searchText: text, searchField: 'siedlungskategorie', contains: 'true', returnGeometry: 'true', geometryFormat: 'geojson', sr: '4326' });
  const j = await getJson(`https://api3.geo.admin.ch/rest/services/api/MapServer/find?${q}`);
  for (const f of j.results ?? []) {
    const p = f.properties ?? {};
    if (f.geometry?.type !== 'Point' || p.hinweis_nummer || p.teil_nummer || towns.has(p.nummer)) continue;
    const [lon, lat] = f.geometry.coordinates;
    const city = /^(Stadt|ville|citt)/.test(p.siedlungskategorie ?? '');
    const raw = String(p.name);
    const bilingual = /^[^()/]+\/[^()/]+$/.test(raw);
    towns.set(p.nummer, { id: `isos-${p.nummer}`, kind: 'town', city, name: bilingual ? raw.split('/')[0].trim() : raw, nameDe: bilingual ? raw.split('/')[1].trim() : undefined, lat, lon, link: p.url });
  }
}
console.log(`  ${towns.size} towns and small towns`);

console.log('well-known subjects (Wikidata) …');
const SPARQL = `SELECT ?item ?en ?de ?lat ?lon ?sitelinks ?type WHERE {
  VALUES ?type { wd:Q570116 wd:Q34038 wd:Q150784 wd:Q6017969 wd:Q23413 wd:Q1825472 wd:Q44613 wd:Q1144661 wd:Q2232001 wd:Q12280 wd:Q16970 wd:Q35509 }
  ?item wdt:P31 ?type; wdt:P17 wd:Q39; p:P625/psv:P625 [ wikibase:geoLatitude ?lat; wikibase:geoLongitude ?lon ]; wikibase:sitelinks ?sitelinks.
  FILTER(?sitelinks >= 3)
  OPTIONAL { ?item rdfs:label ?en FILTER(LANG(?en) = "en") } OPTIONAL { ?item rdfs:label ?de FILTER(LANG(?de) = "de") }
}`;
/** English label unless it is only generic words («Former Monastery Buildings»); then the German one. */
function subjectName(en, de) {
  const GENERIC_WORDS = /\b(former|old|the|of|monastery|abbey|buildings?|castle|church|cistercian|ruins?)\b/gi;
  if (!en) return de;
  if (!en.replace(GENERIC_WORDS, '').trim() && de) return de;
  return en.charAt(0).toUpperCase() + en.slice(1);
}
const TYPE_KIND = { Q34038: 'waterfall', Q150784: 'gorge', Q6017969: 'viewpoint', Q23413: 'castle', Q1825472: 'bridge', Q12280: 'bridge', Q44613: 'abbey', Q16970: 'church', Q35509: 'cave', Q2232001: 'cave', Q1144661: 'sight', Q570116: 'sight' };
const wd = await getJson(`https://query.wikidata.org/sparql?${new URLSearchParams({ query: SPARQL })}`, { headers: { Accept: 'application/sparql-results+json' } });
const subjects = new Map();
for (const b of wd.results.bindings) {
  const id = `wd-${b.item.value.split('/').pop()}`;
  const name = subjectName(b.en?.value, b.de?.value);
  if (!name || /^Q\d+$/.test(name)) continue;
  const prev = subjects.get(id);
  const kind = TYPE_KIND[b.type.value.split('/').pop()] ?? 'sight';
  if (!prev || prev.kind === 'sight') subjects.set(id, { id, kind, name, nameDe: b.de?.value, lat: +b.lat.value, lon: +b.lon.value, sitelinks: +b.sitelinks.value, link: b.item.value });
}
console.log(`  ${subjects.size} subjects`);

// Castles: OSM has ~850 (nearly all linked to Wikidata). Only the better known ones (Wikipedia articles in
// several languages) are counted; waterfalls only those linked to Wikidata (the rest are small falls).
const castleQids = [...new Set(extras.filter((x) => x.kind === 'castle' && x.wikidata).map((x) => x.wikidata))];
const sitelinks = {};
for (let i = 0; i < castleQids.length; i += 300) {
  const q = `SELECT ?item ?n WHERE { VALUES ?item { ${castleQids.slice(i, i + 300).map((x) => `wd:${x}`).join(' ')} } ?item wikibase:sitelinks ?n }`;
  const j = await getJson('https://query.wikidata.org/sparql', { method: 'POST', headers: { Accept: 'application/sparql-results+json', 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ query: q }) });
  for (const b of j.results.bindings) sitelinks[b.item.value.split('/').pop()] = Number(b.n.value);
}
const castles = extras
  .filter((x) => x.kind === 'castle')
  .map((x) => ({ ...x, sitelinks: sitelinks[x.wikidata] ?? 0 }))
  .sort((a, b) => b.sitelinks - a.sitelinks)
  .slice(0, 80);
// Wikimedia Commons allows about one request every few seconds, so photos are counted only for the most promising
// 400 viewpoints (inside a BLN landscape, higher up, a real name) and for well-known subjects (Wikipedia in 5+ languages).
const GENERIC_NAME = /^(aussichtspunkt|aussicht|viewpoint|belvédère|belvedere|point de vue|punto panoramico|panorama|rastplatz|vista|bänkli|sitzbank)$/i;
const vpPrior = (v) => (inBln(v) ? 2 : 0) + (v.ele >= 1000 ? 1 : 0) + (GENERIC_NAME.test(v.name.trim()) ? -3 : 0) + v.ele / 10000;
const promising = osmVp
  .map((v) => ({ ...v, kind: 'viewpoint' }))
  .sort((a, b) => vpPrior(b) - vpPrior(a))
  .slice(0, 400);
const counted = [
  ...promising,
  ...[...subjects.values()].filter((x) => x.sitelinks >= 5),
  ...towns.values(),
  ...extras.filter((x) => x.kind === 'tower' || (x.kind === 'waterfall' && x.wikidata)),
  ...castles,
];

// ------------------------------------------------------------------ photo counts (Wikimedia Commons)
// One request per place, one at a time; on HTTP 429 the «retry-after» wait is honoured.
const countsPath = join(dataDir, 'commons-counts.json');
const counts = readJson(countsPath, {});
const ckey = (p) => `${p.lat.toFixed(4)},${p.lon.toFixed(4)}`;
const todo = [...new Set(counted.map(ckey))].filter((k) => counts[k] === undefined);
console.log(`photo counts: ${Object.keys(counts).length} cached, ${todo.length} to ask …`);
async function commonsCount(lat, lon) {
  const url = `https://commons.wikimedia.org/w/api.php?${new URLSearchParams({ action: 'query', list: 'geosearch', gscoord: `${lat}|${lon}`, gsradius: '300', gsnamespace: '6', gslimit: '500', format: 'json', maxlag: '5' })}`;
  for (let i = 0; i < 6; i++) {
    const r = await fetch(url, { headers: { 'User-Agent': UA } }).catch(() => undefined);
    if (r?.ok) {
      const j = await r.json();
      if (!j.error) return j.query?.geosearch?.length ?? 0;
    }
    const wait = Number(r?.headers.get('retry-after')) || 10 * (i + 1);
    await sleep(Math.min(120, wait) * 1000);
  }
  return undefined;
}
let asked = 0;
for (const k of todo) {
  const [lat, lon] = k.split(',');
  const n = await commonsCount(lat, lon);
  if (n !== undefined) counts[k] = n;
  if (++asked % 50 === 0) {
    writeFileSync(countsPath, JSON.stringify(counts));
    console.log(`  ${asked}/${todo.length}`);
  }
  await sleep(700);
}
writeFileSync(countsPath, JSON.stringify(counts));
const photos = (p) => counts[ckey(p)] ?? 0;

// ------------------------------------------------------------------ selection
const chosen = [];
const taken = (p, kmMin) => chosen.some((c) => km(c, p) < kmMin);
const GENERIC = /^(aussichtspunkt|aussicht|viewpoint|belvédère|belvedere|point de vue|punto panoramico|panorama|rastplatz|vista|bänkli|sitzbank|fernglas|photo ?spot( #?\d+)?|foto-?spot|fotopunkt)$/i;
const JUNK = /webcam|skiline|parkplatz|parking/i;
function pick(list, n, { genre, kind, minApart, seedKm = 0.5, seedGenre, extra = {} }) {
  let k = 0;
  for (const x of list) {
    if (k >= n) break;
    if ((!x.name && x.kind !== 'bird_hide') || GENERIC.test(x.name.trim()) || JUNK.test(x.name)) continue;
    if (nearSeed(x, seedKm, seedGenre) || taken(x, minApart)) continue;
    chosen.push({ ...x, genre, kind: kind ?? x.kind, photos: photos(x), ...extra });
    k++;
  }
  return k;
}
const byPhotos = (a, b) => photos(b) - photos(a) || (b.sitelinks ?? 0) - (a.sitelinks ?? 0);
const GENRE_OF = { waterfall: 'landscape', gorge: 'landscape', viewpoint: 'landscape', tower: 'landscape', castle: 'landscape', cave: 'landscape', sight: 'landscape', bridge: 'street', abbey: 'street', church: 'street' };

// 1. Most photographed: subjects and OSM places (not towns: cities would win on numbers alone).
const popularPool = counted.filter((x) => x.kind !== 'town').sort(byPhotos);
let n = 0;
for (const x of popularPool) {
  if (n >= LIMITS.popular) break;
  if (!x.name || GENERIC.test(x.name) || JUNK.test(x.name) || nearSeed(x, 1) || taken(x, 2)) continue;
  chosen.push({ ...x, genre: GENRE_OF[x.kind] ?? 'landscape', photos: photos(x), popular: true });
  n++;
}
console.log(`most photographed: ${n}`);

// 2. Best viewpoints.
const vpScore = (v) => Math.log2(1 + photos(v)) + (inBln(v) ? 2 : 0) + (v.ele >= 1000 ? 1 : 0);
const vps = promising.map((v) => ({ ...v, score: vpScore(v) })).sort((a, b) => b.score - a.score);
console.log(`best viewpoints: ${pick(vps, LIMITS.viewpoints, { genre: 'landscape', minApart: 2 })}`);

// 3. Reserves: a dot on a hide / tower / viewpoint inside or next to the reserve.
const hides = extras.filter((x) => x.kind === 'bird_hide' || x.kind === 'tower');
function reservePoint(geoms, candidates, nearKm) {
  const scored = candidates
    .map((c) => ({ c, d: Math.min(...geoms.map((g) => distToGeom(c, g))) }))
    .filter((x) => x.d <= nearKm)
    .sort((a, b) => a.d - b.d || photos(b.c) - photos(a.c));
  return scored[0]?.c;
}
const TOWNS = readJson(join(root, 'src', 'data', 'towns.json'), { towns: [] }).towns.map(([lat, lon]) => ({ lat, lon }));
/** The reserve's boundary point closest to the nearest town – usually the shore with a path. */
function shorePoint(geoms, base) {
  if (!base) return undefined;
  const town = TOWNS.reduce((a, b) => (km(base, b) < km(base, a) ? b : a), TOWNS[0]);
  let best;
  for (const g of geoms) for (const poly of polys(g)) for (const q of poly[0]) {
    const v = { lon: q[0], lat: q[1] };
    if (!best || km(v, town) < km(best, town)) best = v;
  }
  return best ?? base;
}
let nb = 0;
for (const r of birdReserves) {
  const base = insidePoint(r.geoms.find((g) => g) ?? {});
  const via = reservePoint(r.geoms, hides, 2) ?? reservePoint(r.geoms, osmVp, 2.5);
  const p = via ?? shorePoint(r.geoms, base);
  if (!p || nearSeed(p, 2, 'wildlife') || taken(p, 1)) continue;
  const level = r.props.schutzebene_de === 'International' ? 'international' : 'national';
  chosen.push({ id: `wzvv-${r.key}`, kind: 'bird_reserve', genre: 'wildlife', name: String(r.name).replace(/\s*\((?:[A-Z]{2}[,/ ]*)+\)\s*$/, ''), ...round(p), level, via: via?.name, link: r.props.refobjblatt, photos: photos(p) });
  nb++;
}
console.log(`bird reserves: ${nb} of ${birdReserves.length}`);
let ng = 0;
for (const r of gameReserves) {
  const via = reservePoint(r.geoms, osmVp, 1.5);
  if (!via || nearSeed(via, 2, 'wildlife') || taken(via, 1)) continue; // no viewpoint to stand on: leave out
  chosen.push({ id: `jbg-${r.key}`, kind: 'game_reserve', genre: 'wildlife', name: String(r.name), ...round(via), ele: via.ele, via: via.name, link: r.props.refobjblatt, photos: photos(via) });
  ng++;
}
console.log(`game reserves: ${ng} of ${gameReserves.length}`);

// 4. Protected towns, bird hides, towers, waterfalls, castles.
const townList = [...towns.values()].sort(byPhotos);
console.log(`towns: ${pick(townList, LIMITS.towns, { genre: 'street', minApart: 3, seedKm: 1.5, seedGenre: 'street' })}`);
const of = (kind) => extras.filter((x) => x.kind === kind).sort(byPhotos);
console.log(`bird hides: ${pick(of('bird_hide').sort((a, b) => Number(!!b.name) - Number(!!a.name)), LIMITS.birdHides, { genre: 'wildlife', minApart: 1.5, seedKm: 1 })}`);
console.log(`towers: ${pick(of('tower'), LIMITS.towers, { genre: 'landscape', minApart: 1.5 })}`);
console.log(`waterfalls: ${pick(of('waterfall').filter((x) => x.wikidata), LIMITS.waterfalls, { genre: 'landscape', minApart: 1.5 })}`);
console.log(`castles: ${pick([...castles].sort(byPhotos), LIMITS.castles, { genre: 'landscape', minApart: 1.5 })}`);

// ------------------------------------------------------------------ heights
const heightsPath = join(dataDir, 'heights.json');
const heights = readJson(heightsPath, {});
function lv95(p) {
  const phi = (p.lat * 3600 - 169028.66) / 10000;
  const lam = (p.lon * 3600 - 26782.5) / 10000;
  const e = 2600072.37 + 211455.93 * lam - 10938.51 * lam * phi - 0.36 * lam * phi * phi - 44.54 * lam ** 3;
  const nn = 1200147.07 + 308807.95 * phi + 3745.25 * lam * lam + 76.63 * phi * phi - 194.56 * lam * lam * phi + 119.79 * phi ** 3;
  return { e: Math.round(e), n: Math.round(nn) };
}
await pool(
  chosen.filter((c) => !c.ele && heights[ckey(c)] === undefined),
  3,
  async (c) => {
    const { e, n: nn } = lv95(c);
    try {
      heights[ckey(c)] = Math.round(Number((await getJson(`https://api3.geo.admin.ch/rest/services/height?easting=${e}&northing=${nn}&sr=2056`)).height));
    } catch {
      // unknown
    }
  },
);
writeFileSync(heightsPath, JSON.stringify(heights));
for (const c of chosen) c.ele ??= heights[ckey(c)];

// ------------------------------------------------------------------ wildlife sightings (GBIF)
const MAMMALS = { 2441055: 'ibex', 5220170: 'chamois', 2440958: 'red_deer', 2437377: 'marmot' };
function topMonths(facet) {
  const m = (facet?.counts ?? []).map((c) => [Number(c.name), c.count]);
  const max = Math.max(0, ...m.map((x) => x[1]));
  return m.filter((x) => x[1] >= 0.6 * max && max > 0).map((x) => x[0]).sort((a, b) => a - b);
}
async function sightings(p, birds) {
  const q = new URLSearchParams({ country: 'CH', hasCoordinate: 'true', geoDistance: `${p.lat},${p.lon},${birds ? 3 : 5}km`, limit: '0', facetLimit: '1000' });
  q.append('facet', 'month');
  q.append('facet', 'speciesKey');
  if (birds) q.append('taxonKey', '212');
  else for (const k of Object.keys(MAMMALS)) q.append('taxonKey', k);
  const j = await getJson(`https://api.gbif.org/v1/occurrence/search?${q}`);
  const facet = (name) => j.facets?.find((f) => f.field === name);
  if (!j.count) return [];
  if (birds) return [{ taxon: 'birds', n: j.count, species: facet('SPECIES_KEY')?.counts.length ?? 0, months: topMonths(facet('MONTH')) }];
  return (facet('SPECIES_KEY')?.counts ?? [])
    .filter((c) => MAMMALS[c.name] && c.count >= 5)
    .map((c) => ({ taxon: MAMMALS[c.name], n: c.count }))
    .sort((a, b) => b.n - a.n)
    .map((s, i) => (i === 0 ? { ...s, months: topMonths(facet('MONTH')) } : s));
}
console.log('wildlife sightings (GBIF) …');
const isBirdy = (hl) => hl.some((h) => h === 'birds' || h === 'waterbirds');
await pool(
  chosen.filter((c) => c.genre === 'wildlife'),
  3,
  async (c) => {
    try {
      c.sightings = await sightings(c, c.kind !== 'game_reserve');
    } catch {
      // none
    }
  },
);
const spotSightings = {};
await pool(
  SEED.filter((s) => s.genres.includes('wildlife')),
  3,
  async (s) => {
    try {
      const birds = isBirdy(s.highlights);
      const list = [...(await sightings(s, birds)), ...(birds && s.highlights.some((h) => ['ibex', 'chamois', 'red_deer', 'marmots'].includes(h)) ? await sightings(s, false) : [])];
      if (list.length) spotSightings[s.id] = list;
    } catch {
      // none
    }
  },
);

// ------------------------------------------------------------------ write
const items = chosen.map((c) => ({
  id: c.id,
  name: c.name,
  ...(c.nameDe && c.nameDe !== c.name ? { nameDe: c.nameDe } : {}),
  lat: Number(c.lat.toFixed(5)),
  lon: Number(c.lon.toFixed(5)),
  ele: Math.round(c.ele ?? 0),
  genre: c.genre,
  kind: c.kind,
  photos: c.photos ?? 0,
  ...(c.popular ? { popular: true } : {}),
  ...(c.level ? { level: c.level } : {}),
  ...(c.via ? { via: c.via } : {}),
  ...(c.ruin ? { ruin: true } : {}),
  ...(c.sightings?.length ? { sightings: c.sightings } : {}),
  ...(c.link ? { link: c.link } : {}),
}));
if (items.length < 200) throw new Error(`only ${items.length} items – keeping the old file`);
const kinds = items.reduce((m, i) => ((m[i.kind] = (m[i.kind] ?? 0) + 1), m), {});
writeFileSync(
  join(root, 'public', 'catalog', 'discover.json'),
  JSON.stringify({
    builtAt: new Date().toISOString().slice(0, 10),
    sources: 'OpenStreetMap contributors (ODbL); BAFU, BAK ISOS (geo.admin.ch); Wikidata (CC0); photo counts: Wikimedia Commons; sightings: GBIF.org',
    items,
    spotSightings,
  }),
);
console.log(`discover.json: ${items.length} items`, kinds, `· sightings for ${Object.keys(spotSightings).length} start-list spots`);
