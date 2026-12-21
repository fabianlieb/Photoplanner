# Photoplanner – App Concept

**Status:** 12.12.2026 · Version 1
**Screen sketches:** https://claude.ai/artifact/9XSKuoKj7QLnJKRKsS4a3m
**Sister project:** [Weekendplanner](https://github.com/fabianlieb/Weekendplanner) – same architecture, same look.

---

## 1. Summary

> **The right spot, in the right light, with the right lens.**

A web app for the iPhone that suggests three photo shoots plus a Plan B for the coming weekend in Switzerland, for Landscape, Astro, Wildlife and Street photography. Suggestions fit your gear, the light windows you are free for, your travel limit and how much you like each genre. Each suggestion comes with a full plan: why it is worth it, sky conditions, light timeline, the kit to pack from your own gear, starting camera settings and a schedule. Everything is computed on the phone: no server, no account.

| Topic | Decision |
|---|---|
| Users | Myself first, later other hobby photographers in Switzerland |
| Region | Switzerland |
| Rhythm | Same as the Weekendplanner: suggestions on Thursday, evening check, feedback on Sunday |
| Genres (MVP) | Landscape, Astro, Wildlife, Street. Later: Architecture, Macro, Drone |
| Inventory | Camera bodies, lenses and accessories in their own **Gear** tab |
| Weekend input | **Light windows** per day (sunrise, day, sunset, night), travel limit, start point, optional genre focus, two-day trips |
| Language | English by default, German switchable in Profile |
| Platform | PWA on the home screen, all data on the device (IndexedDB) |
| Money | None – side project |

---

## 2. Weekly rhythm

**Thursday** suggestions (3 shoots + Plan B) → **Friday** decision → **evening check** («Plan stands» or «Switch to Plan B») → **Saturday/Sunday** out shooting → **Sunday evening** feedback (shot it? light vs. forecast? keepers? lens used most?).

---

## 3. Light windows

The weekend input is not «full day / half day» but the light you are free for. Each Saturday and Sunday has four windows. Their times come from the real sun position **for that date and your start point**, so they move through the year:

| Window | From | To | December (Zürich) | June (Zürich) |
|---|---|---|---|---|
| Sunrise | blue hour starts (sun −8°) | golden hour ends (sun +6°) | ~07:20–09:00 | ~04:35–06:20 |
| Day | golden hour ends | evening golden hour starts | ~09:00–15:45 | ~06:20–20:40 |
| Sunset | evening golden hour starts | blue hour ends (sun −8°) | ~15:45–17:15 | ~20:40–22:25 |
| Night | blue hour ends | «night shoots until» from the profile | ~17:15–01:00 | ~22:25–01:00 |

A shoot is only planned inside a ticked window. With an early sunrise window the earliest departure from the profile still applies.

### Two-day trips

If both days have ticked windows and «Allow an overnight stay» is on, the app also builds two-day plans: an evening or night shoot on Saturday and a sunrise or day shoot on Sunday at spots close to each other (e.g. sunset and Milky Way at a pass, sunrise above the fog the next morning). Travel may then be 1 h longer than the weekend's limit. Travel time counts from the start point to the first spot and from the second spot home.

---

## 4. Genres and conditions

| Genre | Worth it when … | Windows | Gear needed |
|---|---|---|---|
| Landscape | Fog sea (low cloud in the valley, clear above, inversion), some mid/high cloud for colour, good visibility, little wind; calm wind for lake reflections; fresh snow | Sunrise, sunset, day | Any lens; wide + tripod = ready |
| Astro | Clear sky in the dark hours, moon below the horizon or thin, dry, little wind; meteor shower peaks; dark site (Bortle class) | Night | Fast wide lens (≤ 24 mm equiv., ≤ f/2.8) + tripod |
| Wildlife | In season for the subject (e.g. ibex rut Dec–Jan, waterbirds in winter), no heavy rain or storm; animals most active at dawn and dusk | Sunrise, day, sunset | Long lens; 400 mm equiv. = ready, 200 mm = limited, spot may require more |
| Street | Works in almost any weather: wet streets give reflections, fog gives mood, city lights at blue hour; Christmas markets in December | Sunrise, day, sunset, night | 23–50 mm equiv. = ready |

**Plan B** prefers a genre that does not depend on the same weather as the first suggestion: Street or Wildlife when the first is a cloud-sensitive Landscape or Astro shoot.

**Ethics rules (like the safety rules of the Weekendplanner):** wildlife spots carry a reminder to stay on marked trails in wildlife rest zones; the app never suggests leaving trails or approaching animals. Spots far off marked trails in winter are not suggested.

---

## 5. Gear (inventory)

- **Picked from a catalogue:** brand → sensor size → model (Fujifilm from the X-T1 on, Nikon, Canon, Sony, OM System / Olympus; lenses incl. Sigma, Tamron, Viltrox, Samyang, Laowa). Manual entry for anything missing.
- **Bodies:** name, sensor format (full frame, APS-C, MFT, medium format, 1″), megapixels, mount; compacts with a fixed lens (e.g. X100VI).
- **Lenses:** name, mount, focal range, maximum aperture, macro yes/no.
- **Accessories:** tripod, remote, polariser, ND filters, headlamp, microspikes, rain cover.

The engine uses the gear to
1. **exclude** shoots your kit cannot do (no fast wide lens → no astro; no long lens → no wildlife; spot needs 500 mm → only if you have it),
2. **pick the kit** for each shoot (which body, which lenses, which accessories – the rest stays at home),
3. **compute starting settings**, e.g. the longest sharp exposure for stars with the NPF rule from sensor size, megapixels, focal length and aperture.

The Gear tab shows the focal lengths as bars on a full-frame-equivalent scale, so gaps are visible, and what the gear covers per genre.

---

## 6. Decision logic

Like the Weekendplanner, four steps, pure functions without the browser:

1. **Exclusion** – genre off, gear missing, out of season, window not ticked, travel too long, walk too long, departure before the earliest start, cable car not running.
2. **Conditions** – weather and light → score 0–100 per spot, genre, day and window.
3. **Fit** – interest per genre (love / like / sometimes), new spot bonus, focus genre, travel time, darkness of the site.
4. **Selection** – 3 different suggestions (different spots, mix of genres and days, at least one new spot if close enough) + Plan B. Two-day plans replace the weakest suggestion if they are nearly as good.

Reasons are built from text building blocks (English and German), never free text.

---

## 7. Spots

- **Start list:** curated spots in Switzerland for all four genres (coordinates approximate – check before going).
- **Own spots:** add with coordinates, a swisstopo link or a Google Maps link (e.g. from Instagram).
- **Watchlist (star):** the spot radar reports when conditions at a starred spot are very good in the next days *(R2)*.
- **Discover new (R2):** OpenStreetMap viewpoints, places with many geotagged photos on Wikimedia Commons, GBIF wildlife sightings, night-sky brightness. Licences and access to be checked per source.

---

## 8. Screens

| Screen | Content |
|---|---|
| Weekend (home) | settings line, your plan, 3 suggestion cards, Plan B |
| Weekend settings | light windows per day with times, travel, start point, focus, two-day trips |
| Shoot plan | why, sky facts, light timeline, kit from your gear, starting settings, schedule, choose plan, navigation |
| Evening check *(next)* | «Plan stands» or «Switch to Plan B» with the reason |
| Feedback & logbook *(next)* | shot it, light vs. forecast, keepers, lens used most; stats per season |
| Gear | bodies, lenses (focal bars), accessories, coverage per genre |
| Spots | my spots / discover, genre filter, add from a link, watchlist |
| Map | suggestions and spots on the swisstopo map |
| Profile | genres and interest, limits, start points, language |

---

## 9. Releases

| | Content |
|---|---|
| **MVP** (winter 26/27) | Light windows, 3 suggestions + Plan B, two-day trips, shoot plan with kit and settings, gear tab, start list + own spots, map, EN/DE |
| **R2** | ✓ Evening check, spot radar, routed travel times (OSRM, public transport), calendar entry, share link, backup · open: feedback and logbook |
| **R3** | ✓ Discover new spots from open sources, Milky Way core visibility, aurora alerts · open: learning from feedback, Architecture / Macro / Drone |

---

## 10. Technology

Same as the Weekendplanner: React + TypeScript + Vite, PWA (vite-plugin-pwa), IndexedDB via Dexie, Leaflet with swisstopo tiles, suncalc for sun and moon, Open-Meteo (MeteoSwiss ICON-CH + global model, CC BY 4.0) for weather, Vitest for tests, GitHub Pages via GitHub Actions. All thresholds in `src/engine/thresholds.ts`, all texts in `src/i18n/`.

---

## 11. Open points

1. Calibrate the scores after the first weekends (`thresholds.ts`).
2. Fog top altitude: estimate from the vertical temperature profile instead of a yes/no fog sea.
3. Data sources for «discover new» and their licences.
4. Night-sky brightness per spot: own estimate or an open data set.
