# Photoplanner

Web app (PWA) for the iPhone: 3 photo shoots + 1 Plan B for the coming weekend in Switzerland, for **Landscape, Astro, Wildlife and Street**, matched to your **gear**, the **light windows** you are free for, your travel limit and how much you like each genre. Built like the [Weekendplanner](https://github.com/fabianlieb/Weekendplanner): same stack, same look.

- **No backend, no API keys, no trackers.** Everything is computed in the browser; data stays on the device (IndexedDB).
- Concept: [`../01_Concept_Photoplanner.md`](../01_Concept_Photoplanner.md) · Screen sketches: https://claude.ai/artifact/9XSKuoKj7QLnJKRKsS4a3m
- Language: English by default, German in *Profile → App language*.

---

## Run locally

Requires **Node.js 24**.

```powershell
cd D:\Photoplanner\app
npm ci
npm run dev
```

Open http://localhost:5173 (set the browser dev tools to phone width).

| Command | Purpose |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm test` | All tests (engine, gear, light windows, translations, storage) |
| `npm run typecheck` | TypeScript check (strict) |
| `npm run calibrate` | Replay past weather through the engine and print the score distribution (needs internet, see [CALIBRATION.md](CALIBRATION.md)) |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Look at the build, incl. service worker (offline) |
| `node scripts/make-icons.mjs` | Regenerate the app icons in `public/` |

## Deploy (GitHub Pages)

Every push to `main` runs [`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml): `npm ci` → `npm test` → `npm run build` → GitHub Pages. If a test fails, nothing is published.

Once in the repo: **Settings → Pages → Source: «GitHub Actions»**. Free accounts need a **public** repo. The base path is set from the repo name (`BASE_PATH=/<repo>/`).

## Install on the iPhone

Open the Pages URL in **Safari** → **Share** → **Add to Home Screen** → open the app from its icon. The home screen app keeps its own data, separate from Safari.

---

## How it works

### Light windows

Instead of «full day / half day», you tick the light you are free for, per day. Times come from the sun position **for the date and your start point** (suncalc, on the device):

| Window | From → to | 12 Dec, Zürich | 19 Jun, Zürich |
|---|---|---|---|
| Sunrise | blue hour starts (sun −8°) → golden hour ends (sun +6°) | 07:15–08:56 | ~04:35–06:20 |
| Day | → evening golden hour starts | 08:56–15:43 | ~06:20–20:40 |
| Sunset | → blue hour ends (sun −8°) | 15:43–17:24 | ~20:40–22:25 |
| Night | → «night shoots until» (Profile) | 17:24–00:00 | ~22:25–00:00 |

A shoot is only planned inside a ticked window, and never with a departure before the earliest departure from the profile. Sun times use the height above the Swiss plateau (~500 m) for the horizon dip: published times in towns, a few minutes earlier sunrise on summits.

### Two-day trips

With «Allow an overnight stay» and windows on both days, the app also builds two-day plans: Saturday sunset or night + Sunday sunrise or day at spots at most 25 km apart. Travel may be 1 h longer than the weekend's limit. A two-day plan replaces the weakest suggestion if it is at most 8 points behind.

### Decision logic (`src/engine/suggest.ts`)

1. **Exclusion** – genre off, other genre than the focus, gear missing, lens too short for the spot, out of season, window not ticked, travel or walk too long, departure too early, cable car not running, already over.
2. **Conditions** (`conditions.ts`) – per genre:
   - *Landscape:* fog sea (low cloud in the valley, clear spot, inversion – heuristic from the Weekendplanner), colour clouds (mid/high cloud 20–60 %), visibility, little wind; bonus for calm water and fresh snow.
   - *Astro:* clear sky in the dark hours, moon below the horizon or thin (hour by hour), dry, little wind; bonus around meteor shower peaks.
   - *Wildlife:* dry and calm; dawn and dusk bonus; season per spot.
   - *Street:* light rain is good (reflections), fog and city lights at blue hour give a bonus, Christmas markets in December.
3. **Fit** – interest (love / like / sometimes), new spot, focus genre, travel time, darkness of the site (Bortle).
4. **Selection** – 3 suggestions from different spots, mixing genres and slots, at least one new spot if close enough. **Plan B** prefers a weather-robust genre (Street, Wildlife) on the same day.

Score = 0.7 × conditions + 0.3 × fit. All limits are in [`src/engine/thresholds.ts`](src/engine/thresholds.ts).

### Gear (`src/engine/gear.ts`, catalogue `src/data/gearCatalog.ts`)

**Add a camera / lens** opens the catalogue: choose the **brand**, then the **sensor size**, then the model (with search). Cameras: Fujifilm from the X-T1 on (X, X100 compacts, GFX), Nikon (Z, F DSLRs), Canon (RF, EF, EF-S, EF-M, PowerShot), Sony (E full frame and APS-C, RX compacts) and OM System / Olympus, from 2014 on (status end of 2026). Lenses: the makers' own plus popular Sigma, Tamron, Viltrox, Samyang and Laowa lenses, one entry per mount; «Only lenses that fit my cameras» hides the rest. Models missing from the catalogue (status mid-2026) can be entered by hand.

Bodies have sensor, megapixels, mount or a fixed lens (Canon APS-C with its 1.6 crop factor); lenses have mount, focal range, widest aperture. Lenses fit bodies with the same mount (Canon APS-C DSLRs also take EF lenses). The engine:

- rates each genre **ready / limited / not suggested** (e.g. astro needs a tripod and a lens ≤ 24 mm equivalent at f/2.8 or faster for «ready»; wildlife 400 mm equivalent for «ready», 200 mm «limited»),
- picks the **kit** for each shoot (which body and lenses, tripod, ND filter at water, headlamp for walks in the dark, microspikes in winter) and lists what stays home,
- computes **starting settings**, e.g. the longest sharp star exposure with the NPF rule: t = (35 × N + 30 × pixel pitch µm) / focal length.

### Loading the weather (`src/data/openMeteo.ts`, `src/data/weatherService.ts`)

Up to ~115 places are asked in parts of 25. A part that is cut off on the way (weak reception, the app updating itself) is asked for up to three times; what has arrived is kept even if another part fails, and older forecasts fill the gaps. A plan made that way is not treated as fresh: the app tries again after a minute, when it is back online or when it is opened. Open-Meteo allows 600 calls a minute; a full load counts as roughly 280.

### Cable-car times (`src/data/lifts.ts`, `src/engine/lift.ts`)

First ride up, last ride up and last ride down are read live from the Swiss timetable (transport.opendata.ch) for the days being planned, for the evening check and for the spot page, and cached for two days (12 hours for the check and for days without rides). Only two public station numbers and the date are sent. A day without rides means «not running»; a date the service does not know yet, or no connection, falls back to an older answer or to the stored winter times (known until 17.03.2027). Ways round by bus are not counted: on the Rigi the timetable offers a «last» ride at 20:00 that goes down to Vitznau on the other side; the last direct train to Arth-Goldau leaves at 17:48. The shoot plan shows the last ride down in its schedule.

### Spots to discover and night-sky darkness

A curated set from open data, built by `node scripts/build-discover.mjs` into `public/catalog/discover.json`: grey pins with the genre symbol on the map (layer switch top right) and a list under Spots → Discover new (all four genres). Tap one and «Add as my spot».

| What | How many | Source | Picked by |
|---|---|---|---|
| Most photographed places | 20 | Wikidata subjects (waterfalls, gorges, castles, abbeys, bridges …) and OSM places | geotagged pictures on Wikimedia Commons within 300 m |
| Best viewpoints | 100 | OSM viewpoints (1,070) | photos, +inside a BLN landscape, +above 1000 m; at least 2 km apart |
| Water and migratory bird reserves | all without a start-list spot | BAFU (geo.admin.ch) | dot on a bird hide, tower or viewpoint inside or next to the reserve |
| Game reserves (no hunting) | those with a viewpoint inside or next to them | BAFU | the viewpoint is the dot |
| Protected towns of national importance | 50 | ISOS (BAK): towns and small towns | photos |
| Bird hides / observation towers / waterfalls / castles | 30 / 20 / 30 / 30 | OSM | photos |

- Places within reach of a start-list spot are left out. Photo counts are cached in `scripts/data/commons-counts.json`.
- **Reported sightings** (GBIF.org) for wildlife dots and the start list's wildlife spots: ibex, chamois, red deer and marmot records within 5 km, bird species within 3 km, and the months with the most reports – they follow where and when people report, not how many animals live there.
- Map overlays: wildlife rest zones, game reserves, bird reserves and BLN landscapes (BAFU).
- **Night-sky darkness** for every spot is estimated from towns (Walker's law, see [CALIBRATION.md](CALIBRATION.md)).
- Inputs: `node scripts/build-osm.mjs` (Overpass API) writes `scripts/data/osm-*.json` and `src/data/towns.json`. The monthly CI run refreshes both steps; on failure the committed files stay. © OpenStreetMap contributors (ODbL).
- `node scripts/verify-spots.mjs` compares the start list with swisstopo place names and heights.

### Evening check, spot radar, sharing, backup

- **Evening check** (`src/engine/check.ts`, `src/data/check.ts`): from 16:00 on the eve until the light starts, opening the app scores the chosen plan again with weather at most 30 min old. «The plan holds» or «Better switch», with what changed (cloud 3 → 95 %) and the best alternative that day, if one is clearly better. Offline it says so instead of guessing. The calendar entry has a reminder at 18:00 the evening before. Plans are stored under the weekend's Saturday, so a Sunday plan is still there on Sunday.
- **Spot radar** (`src/engine/radar.ts`): fog sea, rainbow, aurora, clearing after rain, sun or moon on the landmark or outstanding light (≥ 90 points) at watchlist spots in the next 7 days, on the weekend screen and under Spots → My spots. It looks when the app is opened – a web app without a server cannot send messages.
- **Share link** (`src/data/share.ts`): the plan travels compressed in the URL fragment (`#s=…`, about 500 characters), which browsers do not send to the server. The start point, the times of leaving and coming home, notes, shot list and gear are left out. Recipients read it in their own language and can save the spot; pasted under Spots → My spots it opens inside the app. Links are validated strictly (size, types, ranges, known texts only).
- **Backup** (`src/data/backup.ts`, Profile → Backup): profile, gear, weekend settings, own spots, marks on start-list spots and optionally the reference photos as one JSON file; restore by adding or replacing. A broken file changes nothing.
- **Pictures** (`src/ui/scene`): each card shows your own reference photo of the spot, or a drawn scene made from the forecast (light window, fog sea, clouds, rain, snow, rainbow, aurora, moon, Milky Way) and what the spot is known for.

### Planning helpers

- **What's in season** (`src/engine/season.ts`): ibex, chamois and red deer ruts, wintering waterbirds, bird migration, marmots, larch gold and autumn colours by elevation, crocus meadows, alpine flowers, fog-sea season, Christmas markets, Milky Way season, meteor showers. Shown on the weekend screen («In season», «Soon»); matching spots get a bonus and the season as first reason. Dates are approximate Swiss timing.
- **Milky Way** (`milkyWay.ts`): galactic core position from its sky coordinates and the sidereal time; up above 5° in the dark (it culminates at ~14° in Switzerland, so a free southern horizon matters). Astro bonus and times in the reason; shoot plan with times, highest point and a compass.
- **Aurora** (`aurora.ts`): NOAA SWPC Kp forecast (cached 3 h). From Kp 6 the aurora can be photographed low in the north, from Kp 7 it may be visible. Alert card on the weekend screen; astro bonus on a clear night. No push notifications (a PWA cannot run in the background on iOS).
- **Rainbow and rain stop** (`rainbow.ts`): rain and sunshine in the same hour with the sun 1–40° high → rainbow opposite the sun; rain that stops in or before the window and stays dry for 90 min → clearing (landscape) or wet streets (street). The shoot plan refines it with Open-Meteo's real 15-minute forecast (ICON-D2, ~48 h ahead).
- **Fog top** (`fogTop.ts`): humidity and cloud cover on the 1000–800 hPa levels (Open-Meteo best match, one extra request for the valley points) give the top of the fog / stratus layer, ±100 m. A summit inside the layer gets no fog sea; weekend line «Sunday morning: fog top ~950 m · above: Hörnli · inside: Uetliberg» (a range when the valleys differ).
- **Sun and moon behind a landmark** (`alignment.ts`): per spot a peak or tower from swisstopo; dates of the next 12 months when the sun or a full moon rises or sets on it (earth curvature and refraction included), and a bonus when it happens in a planned window.
- **Shot list and reference photos** per spot: composition notes to tick off and pictures from the camera roll (shrunk to 1600 px, stored only on the phone).

### Spots

99 spots in the start list ([`src/data/seed.ts`](src/data/seed.ts)) cover all four genres and all regions (landscape 66, street 32, astro 18, wildlife 16 – a spot can have several): fog-sea viewpoints, lakes and gorges, dark passes open in winter, bird reserves and ibex ridges with season and minimum focal length, old towns and lake fronts. Batch 2 (December 2026) was checked against swisstopo (name search and height); batch 3 adds eight cable-car spots (Gornergrat, Bachalpsee, Pilatus, Weissenstein, Männlichen, Fronalpstock, Moléson, Ebenalp) with their station numbers in the Swiss timetable. `src/data/seed.test.ts` guards the list (unique ids, inside Switzerland, parking near the spot, valley below the summit, dark sky for astro). **Coordinates are approximate – check before going.** Own spots: paste coordinates, a Google Maps or a swisstopo link under *Spots*; the star puts a spot on the watchlist.

---

## Project structure

```
app/
├─ src/
│  ├─ engine/        Pure functions, testable without a browser
│  │  ├─ types.ts        data model
│  │  ├─ thresholds.ts   all limits
│  │  ├─ astro.ts        sun, moon, darkness, meteor showers
│  │  ├─ windows.ts      light windows per date and place
│  │  ├─ conditions.ts   condition score per genre
│  │  ├─ fogSea.ts       fog sea heuristic (from the Weekendplanner) + weekend fog outlook
│  │  ├─ fogTop.ts       fog top from the pressure-level profile
│  │  ├─ check.ts        evening / morning check of the chosen plan
│  │  ├─ radar.ts        spot radar for the watchlist
│  │  ├─ season.ts       what's in season
│  │  ├─ milkyWay.ts     galactic core position
│  │  ├─ aurora.ts       Kp forecast → aurora chance
│  │  ├─ rainbow.ts      rainbow and rain stop
│  │  ├─ alignment.ts    sun / moon behind a landmark
│  │  ├─ gear.ts         gear coverage, kit, NPF rule
│  │  ├─ schedule.ts     departure, walk, cable car, back home
│  │  ├─ travel.ts       travel estimate
│  │  └─ suggest.ts      exclusion → conditions → fit → selection + Plan B + two-day trips
│  ├─ data/          IndexedDB (Dexie), Open-Meteo, weather cache, start list, planner
│  ├─ i18n/          English and German texts (same keys, checked by a test)
│  └─ ui/            React screens: weekend, settings, shoot plan, map, spots, gear, profile
├─ public/           app icons
└─ scripts/          icon generator
```

## Data sources and licences

- **Weather:** [Open-Meteo](https://open-meteo.com/) – MeteoSwiss ICON-CH (+ global model for visibility and beyond 5 days), CC BY 4.0, non-commercial. Attribution on every screen.
- **Sun and moon:** computed locally with [suncalc](https://github.com/mourner/suncalc).
- **Kp forecast:** [NOAA SWPC](https://www.swpc.noaa.gov/) (public domain).
- **Landmarks:** swisstopo SearchServer (swissNAMES3D) and height service (swissALTI3D).
- **Spots to discover:** OpenStreetMap (ODbL); BAFU federal inventories (game reserves, water and migratory bird reserves, BLN) and BAK ISOS via geo.admin.ch; Wikidata (CC0); photo counts from the Wikimedia Commons API; occurrence counts from GBIF.org.
- **Cable-car times:** Swiss public transport timetable via transport.opendata.ch.
- **Map:** swisstopo tiles (© swisstopo), wildlife rest zones (BAFU).

## Known limits (next steps)

- **Feedback after a shoot, logbook and learning from it** are not built yet.
- **Travel times:** real times from OSRM (car, × 1.1 + 10 min for traffic and parking) and the Swiss timetable (transport.opendata.ch: walk to the stop, fastest Saturday connection, walk on); cached on the device, estimate from the air distance when offline. Only the start point rounded to ~1 km is sent.
- **Scores** are calibrated on past weather ([CALIBRATION.md](CALIBRATION.md)); refine with real weekend feedback. The fog top, rainbow and alignment bonuses are not calibrated yet.
- **Spots to discover:** photos are counted only for the 400 most promising of the 1,070 OSM viewpoints (Wikimedia Commons allows about one request every few seconds); the cache in `scripts/data` lets later runs count more.
- **Cable-car times:** the Säntis cable car is not in the public timetable. Closures at short notice (storm, avalanche danger) are not in it either – look at the operator's page before you leave.
