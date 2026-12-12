# Score calibration

How the condition scores in `src/engine/thresholds.ts` were set, and how to repeat it.

## Method

There is no feedback from real weekends yet, so the scores were calibrated on **past weather**:
`npm run calibrate` (needs internet) fetches archived forecasts from the Open-Meteo *historical forecast API*
(the same MeteoSwiss ICON-CH + global model data the app uses live) for 12 start-list spots covering all four
genres, replays every day and light window through the engine and prints how the scores are distributed.
Archived data is cached in `app/.calibrate-cache/` (not committed; the free API limits the volume per minute).

Targets:

- **«very good» (≥ 75) stays special:** roughly the best fifth of the windows; for astro no more often than
  the sky is actually clear and dark.
- **Fog sea** detected on a plausible share of winter mornings (fog and stratus cover the Swiss plateau on
  a large part of the days from November to February; spots at 900–1800 m are above it on part of those),
  and rarely in summer.
- **Weather-robust genres** (street, wildlife) mostly «good», «very good» only with something special.

## Result (12 spots, winter 2025/26 = Nov–Feb, summer 2025 = Jun–Aug)

| Genre | Winter: very good / good | Summer: very good / good | Before calibration (winter very good) |
|---|---|---|---|
| Landscape | 26 % / 25 % | 21 % / 33 % | 33 % (fog seas were only «good») |
| Astro | 16 % / 9 % | 24 % / 16 % | 16 % (unchanged) |
| Wildlife | 12 % / 60 % | 11 % / 49 % | 82 % |
| Street | 39 % / 56 % | 14 % / 72 % | 91 % |

- Fog sea likely (≥ 70 %): **23 %** of winter sunrise windows at fog-sea spots, **3 %** in summer (before: 11 % / 2 %).
- Clear dark hours (cloud < 30 %) at the astro spots: 21 % of winter nights, 39 % of summer nights – astro
  «very good» stays below that because of the moon.
- Street in winter is high because of December: Christmas markets and frequent light rain (reflections).

## What changed

- **Fog sea (v2, `fogSea.ts`):** the models' cloud cover is a column value, so at the summit's grid cell it
  also contains the stratus *below* the summit – version 1 (from the Weekendplanner) therefore missed most
  fog seas. «Clear above» now comes from mid/high cloud at the summit; the inversion (warmer than the
  standard lapse rate) is only a supporting signal, because the service downscales temperatures with a
  standard lapse rate. Above a fog sea the spot's own low cloud and visibility are left out of the score.
- **Landscape:** an empty blue sky is «good», not «very good» (colour clouds 25–55 % make the difference).
- **Wildlife:** dry and calm is the base («good»); «very good» needs dawn/dusk plus soft overcast light or
  mist; heat (≥ 24 °C) lowers the score.
- **Street:** dry evenings are «good»; light rain, fog in town or a Christmas market make them «very good».

## Next

After a few real weekends, compare the Sunday feedback («light compared to the forecast») with these
scores and adjust `thresholds.ts` again; then run `npm run calibrate` to see the effect on the distribution.
