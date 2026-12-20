// OpenStreetMap data for the app (© OpenStreetMap contributors, ODbL), via the Overpass API:
//  1. scripts/data/osm-viewpoints.json – named viewpoints (tourism=viewpoint) in Switzerland, with the terrain
//     height from swisstopo (swissALTI3D height service) where OSM has no `ele`; and scripts/data/osm-extras.json –
//     bird hides, observation towers, waterfalls and castles. Both are inputs of scripts/build-discover.mjs,
//     which picks the best ones for the app (public/catalog/discover.json).
//  2. src/data/towns.json – places with a population in and around Switzerland (also Milan, Lyon side, …)
//     for the night-sky darkness estimate (Walker's law, src/engine/skyGlow.ts).
// Run: node scripts/build-osm.mjs   (the monthly CI run refreshes it; on failure the committed snapshot stays)
//      node scripts/build-osm.mjs --viewpoints-from saved.json   (a saved Overpass answer, when the servers are busy)
// Endpoint: OVERPASS_URL, else the public instances below in turn.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const UA = 'spot-builder/0.2 (open-source build script)';
const ENDPOINTS = [
  process.env.OVERPASS_URL,
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
].filter(Boolean);

/** Elements of an Overpass query; tries each endpoint twice. Empty answers or error remarks count as failures. */
async function overpass(query) {
  for (let round = 0; round < 2; round++) {
    for (const ep of ENDPOINTS) {
      try {
        const r = await fetch(ep, { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ data: query }) });
        const text = await r.text();
        if (!r.ok || !text.startsWith('{')) throw new Error(`${r.status} ${text.slice(0, 60).replace(/\s+/g, ' ')}`);
        const json = JSON.parse(text);
        if (json.remark && /error|timeout/i.test(json.remark)) throw new Error(json.remark.slice(0, 80));
        if (!json.elements?.length) throw new Error('empty answer');
        return json.elements;
      } catch (e) {
        console.warn(`  ${ep}: ${e.message}`);
      }
    }
    await new Promise((res) => setTimeout(res, 20_000));
  }
  throw new Error('no Overpass endpoint answered');
}

function lv95(p) {
  const phi = (p.lat * 3600 - 169028.66) / 10000;
  const lam = (p.lon * 3600 - 26782.5) / 10000;
  const e = 2600072.37 + 211455.93 * lam - 10938.51 * lam * phi - 0.36 * lam * phi * phi - 44.54 * lam ** 3;
  const n = 1200147.07 + 308807.95 * phi + 3745.25 * lam * lam + 76.63 * phi * phi - 194.56 * lam * lam * phi + 119.79 * phi ** 3;
  return { e: Math.round(e), n: Math.round(n) };
}

async function height(p) {
  const { e, n } = lv95(p);
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await fetch(`https://api3.geo.admin.ch/rest/services/height?easting=${e}&northing=${n}&sr=2056`, { headers: { 'User-Agent': UA } });
      if (r.ok) return Math.round(Number((await r.json()).height));
    } catch {
      // retry
    }
    await new Promise((res) => setTimeout(res, 500));
  }
  return undefined;
}

const num = (s) => {
  const m = String(s ?? '').replace(',', '.').match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : undefined;
};

// 1. Viewpoints
console.log('viewpoints …');
const fromArg = process.argv.indexOf('--viewpoints-from');
const vp =
  fromArg > 0
    ? JSON.parse(readFileSync(process.argv[fromArg + 1], 'utf8')).elements
    : await overpass('[out:json][timeout:180];area["ISO3166-1"="CH"][admin_level=2]->.ch;node["tourism"="viewpoint"]["name"](area.ch);out body;');
const viewpoints = [];
let looked = 0;
for (const el of vp) {
  const name = String(el.tags.name).trim();
  // Skip names that are only a height or a number («1056m», «1586 fountain …»).
  if (!name || name.length > 60 || /^\d/.test(name)) continue;
  let ele = num(el.tags.ele);
  if (ele === undefined || ele < 150 || ele > 4800) {
    ele = await height({ lat: el.lat, lon: el.lon });
    looked++;
  }
  if (ele === undefined) continue;
  viewpoints.push({ id: `osm-${el.id}`, name, lat: Number(el.lat.toFixed(5)), lon: Number(el.lon.toFixed(5)), ele: Math.round(ele) });
}
viewpoints.sort((a, b) => a.name.localeCompare(b.name));
if (viewpoints.length < 200) throw new Error(`only ${viewpoints.length} viewpoints – keeping the old file`);
mkdirSync(join(root, 'scripts', 'data'), { recursive: true });
writeFileSync(join(root, 'scripts', 'data', 'osm-viewpoints.json'), JSON.stringify({ source: 'OpenStreetMap contributors (ODbL)', builtAt: new Date().toISOString().slice(0, 10), viewpoints }));
console.log(`  ${viewpoints.length} viewpoints (${looked} heights from swisstopo)`);

// 1b. Bird hides, observation towers, waterfalls, castles
console.log('bird hides, towers, waterfalls, castles …');
try {
  const extras = await overpass(
    '[out:json][timeout:180];area["ISO3166-1"="CH"][admin_level=2]->.ch;(nwr["leisure"="bird_hide"](area.ch);nwr["man_made"="tower"]["tower:type"="observation"]["name"](area.ch);node["waterway"="waterfall"]["name"](area.ch);node["natural"="waterfall"]["name"](area.ch);nwr["historic"="castle"]["name"](area.ch););out center tags;',
  );
  if (extras.length < 500) throw new Error(`only ${extras.length} elements`);
  writeFileSync(join(root, 'scripts', 'data', 'osm-extras.json'), JSON.stringify({ source: 'OpenStreetMap contributors (ODbL)', builtAt: new Date().toISOString().slice(0, 10), elements: extras }));
  console.log(`  ${extras.length} elements`);
} catch (e) {
  console.warn(`  extras: ${e.message} – keeping scripts/data/osm-extras.json`);
}

// 2. Towns with population around Switzerland (for sky glow)
console.log('towns …');
let places = [];
try {
  places = await overpass('[out:json][timeout:180];node["place"~"^(city|town|village)$"]["population"](45.2,5.0,48.6,11.4);out body;');
} catch (e) {
  console.warn(`  towns: ${e.message} – keeping src/data/towns.json`);
  process.exit(0);
}
const towns = [];
for (const el of places) {
  const pop = num(String(el.tags.population).replace(/['’\s]/g, ''));
  if (!pop || pop < 1500) continue;
  towns.push([Number(el.lat.toFixed(3)), Number(el.lon.toFixed(3)), Math.round(pop)]);
}
towns.sort((a, b) => b[2] - a[2]);
if (towns.length < 500) throw new Error(`only ${towns.length} towns – keeping the old file`);
writeFileSync(join(root, 'src', 'data', 'towns.json'), JSON.stringify({ source: 'OpenStreetMap contributors (ODbL)', builtAt: new Date().toISOString().slice(0, 10), towns }));
console.log(`  ${towns.length} towns with ≥ 1500 inhabitants`);
