// Condition score 0–100 per spot, genre, day and light window, from weather, sun and moon. Pure functions.

import { meteorShowerNear, moonAltitude, moonFractionAt } from './astro';
import { fogSea } from './fogSea';
import { auroraNight, type KpEntry } from './aurora';
import { alignmentsOn, lineOfSight } from './alignment';
import { coreWindow } from './milkyWay';
import { rainbowChances, rainStop, type WeatherStep } from './rainbow';
import { THRESHOLDS } from './thresholds';
import type {
  ConditionFacts,
  ConditionResult,
  DayWindows,
  Genre,
  Highlight,
  HourWeather,
  IsoDate,
  LightWindow,
  PointDayWeather,
  Spot,
  SpotWeather,
  Text,
  TimeWindow,
} from './types';
import { addDays, clamp, formatTime, mean, ramp, sum, weighted } from './util';

export interface ConditionInput {
  genre: Genre;
  window: LightWindow;
  date: IsoDate;
  dw: DayWindows;
  spot: Spot;
  weather: SpotWeather;
  /** Kp forecast (aurora), if loaded. */
  kp?: readonly KpEntry[];
}

/** An hour with its position in minutes since midnight of the shoot's date (next day: +1440). */
export interface TimedHour extends HourWeather {
  at: number;
}

/** Hours of `date` (and the next day, for windows past midnight) overlapping the window [start, end). */
const DIRS = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'] as const;
/** Text key of the compass direction of a bearing. */
export const compassKey = (deg: number) => `@compass.${DIRS[Math.round((((deg % 360) + 360) % 360) / 45) % 8]}`;

/** Hourly forecast as steps for the rainbow / rain-stop check, from a while before the window. */
function stepsAround(weather: SpotWeather, date: IsoDate, w: TimeWindow): WeatherStep[] {
  return hoursOver(weather.point, date, { start: w.start - THRESHOLDS.rainbow.lookBackMinutes, end: w.end }).map((h) => ({
    start: h.at,
    length: 60,
    precipitation: h.precipitation,
    cloudCover: h.cloudCover,
    ...(h.sunshineMinutes !== undefined ? { sunshine: h.sunshineMinutes / 60 } : {}),
  }));
}

export function hoursOver(days: Record<IsoDate, PointDayWeather>, date: IsoDate, w: TimeWindow): TimedHour[] {
  const out: TimedHour[] = [];
  const add = (d: IsoDate, offset: number) => {
    for (const h of days[d]?.hours ?? []) {
      const at = h.hour * 60 + offset;
      if (at < w.end && at + 60 > w.start) out.push({ ...h, at });
    }
  };
  add(date, 0);
  if (w.end > 1440) add(addDays(date, 1), 1440);
  return out;
}

const maxOf = (v: number[]) => (v.length === 0 ? 0 : Math.max(...v));

function factsOf(hours: TimedHour[], extra: Partial<ConditionFacts> = {}): ConditionFacts {
  return {
    tempMin: Math.round(Math.min(...hours.map((h) => h.temperature))),
    tempMax: Math.round(Math.max(...hours.map((h) => h.temperature))),
    cloudMean: Math.round(mean(hours.map((h) => h.cloudCover))),
    lowCloudMean: Math.round(mean(hours.map((h) => h.cloudLow))),
    gustMax: Math.round(maxOf(hours.map((h) => h.windGusts))),
    precipSum: Math.round(sum(hours.map((h) => h.precipitation)) * 10) / 10,
    ...extra,
  };
}

function visibilityScore(hours: HourWeather[], visRamp: { bad: number; good: number }, proxy: { bad: number; good: number }): number {
  const vis = hours.map((h) => h.visibility).filter((v): v is number => v !== undefined);
  if (vis.length === hours.length && vis.length > 0) return ramp(mean(vis), visRamp);
  // No visibility from the model: total cloud as a stand-in.
  return ramp(mean(hours.map((h) => h.cloudCover)), proxy);
}

export function conditions(input: ConditionInput): ConditionResult | undefined {
  switch (input.genre) {
    case 'landscape':
      return landscape(input);
    case 'astro':
      return astro(input);
    case 'wildlife':
      return wildlife(input);
    case 'street':
      return street(input);
  }
}

// ---------------------------------------------------------------------------
// Landscape: fog sea, colour in the sky, visibility, calm water, fresh snow

function landscape({ window, date, dw, spot, weather }: ConditionInput): ConditionResult | undefined {
  const c = THRESHOLDS.landscape;
  const w = dw.windows[window];
  const hours = hoursOver(weather.point, date, w);
  if (hours.length === 0) return undefined;

  const colour = mean(hours.map((h) => Math.max(h.cloudMid, h.cloudHigh)));
  const cc = c.colourClouds;
  const clouds =
    colour < cc.idealMin
      ? cc.emptySkyScore + ((100 - cc.emptySkyScore) * colour) / cc.idealMin
      : colour <= cc.idealMax
        ? 100
        : clamp((100 * (cc.zeroAt - colour)) / (cc.zeroAt - cc.idealMax), 0, 100);
  const gustMax = maxOf(hours.map((h) => h.windGusts));
  const base = {
    clouds,
    visibility: visibilityScore(hours, c.visibility, c.visibilityProxyCloud),
    lowCloud: ramp(mean(hours.map((h) => h.cloudLow)), c.lowCloudAtSpot),
    wind: ramp(gustMax, c.gusts),
    precipitation: ramp(sum(hours.map((h) => h.precipitation)), c.precipitation),
  };
  let score = weighted(base, c.weightsClear);

  let fogLikelihood: number | undefined;
  let fogTop: number | undefined;
  const valleyDay = weather.valley?.[date];
  const pointDay = weather.point[date];
  if (spot.valley && valleyDay && pointDay && window !== 'night') {
    const fog = fogSea(valleyDay, pointDay, spot.valley, spot.point, w);
    fogLikelihood = fog.likelihood;
    fogTop = fog.fogTop;
    score = Math.max(score, weighted({ ...base, fogSea: fog.likelihood }, c.weightsFogSea));
  }
  if (window === 'day') score *= c.dayFactor;

  const reasons: Text[] = [];
  if (fogLikelihood !== undefined && fogLikelihood >= THRESHOLDS.fogSea.likelyAt)
    reasons.push(fogTop !== undefined ? { key: 'r.fogSeaTop', params: { top: fogTop, ele: Math.round(spot.point.elevation) } } : { key: 'r.fogSea' });
  else if (colour >= cc.idealMin && colour <= cc.idealMax && base.lowCloud >= 60) reasons.push({ key: 'r.colourClouds' });
  else if (mean(hours.map((h) => h.cloudCover)) < 20) reasons.push({ key: 'r.clearSky' });
  else if (base.lowCloud < 40) reasons.push({ key: 'r.lowCloudAtSpot' });

  if (spot.calmWater && gustMax < c.calmGustMax) {
    score += c.calmBonus;
    reasons.push({ key: 'r.calmWater' });
  }
  const newSnow = pointDay?.newSnow72h ?? 0;
  if (newSnow >= c.freshSnowMin) {
    score += c.freshSnowBonus;
    reasons.push({ key: 'r.freshSnow', params: { cm: Math.round(newSnow) } });
  }
  if (window === 'sunrise') reasons.push({ key: 'r.sunriseAt', params: { time: formatTime(dw.astro.sunrise) } });
  if (window === 'sunset') reasons.push({ key: 'r.sunsetAt', params: { time: formatTime(dw.astro.sunset) } });

  // Sun or (nearly full) moon rising / setting behind the spot's landmark in this window.
  if (spot.landmark && window !== 'night' && mean(hours.map((h) => h.cloudCover)) < THRESHOLDS.alignment.maxCloud) {
    const al = alignmentsOn(date, spot.point, lineOfSight(spot.point, spot.landmark)).find(
      (a) => a.minutes >= w.start && a.minutes <= w.end && (a.body === 'sun' || (a.fraction ?? 0) >= THRESHOLDS.alignment.minMoonFraction),
    );
    if (al) {
      score += THRESHOLDS.alignment.bonus;
      reasons.unshift({ key: `r.${al.body}${al.event === 'rise' ? 'Rise' : 'Set'}Behind`, params: { landmark: spot.landmark.name, time: formatTime(al.minutes) } });
    }
  }

  // Rainbow (rain and low sun together) or a clearing after rain: dramatic light.
  if (window !== 'night') {
    const steps = stepsAround(weather, date, w);
    const bow = rainbowChances(steps, date, spot.point, w)[0];
    const stop = bow ? undefined : rainStop(steps, w);
    if (bow) {
      score += THRESHOLDS.rainbow.landscapeBonus;
      reasons.unshift({ key: 'r.rainbow', params: { from: formatTime(bow.start), to: formatTime(bow.end), dir: compassKey(bow.direction), sun: bow.sunAlt } });
    } else if (stop?.sunAfter) {
      score += THRESHOLDS.rainbow.clearingBonus;
      reasons.unshift({ key: 'r.clearing', params: { time: formatTime(stop.at) } });
    }
  }

  return {
    score: Math.round(clamp(score, 0, 100)),
    facts: factsOf(hours, {
      ...(fogLikelihood !== undefined ? { fogSea: fogLikelihood } : {}),
      ...(fogTop !== undefined && fogLikelihood !== undefined && fogLikelihood >= 30 ? { fogTop } : {}),
      ...(newSnow > 0 ? { newSnow72h: Math.round(newSnow) } : {}),
    }),
    reasons: reasons.slice(0, 3),
  };
}

// ---------------------------------------------------------------------------
// Astro: clear and dark, moon down, dry, calm; meteor showers

function astro({ date, dw, spot, weather, kp }: ConditionInput): ConditionResult | undefined {
  const c = THRESHOLDS.astro;
  const w = dw.windows.night;
  const dark = { start: Math.max(w.start, dw.astro.darkStart ?? w.start), end: Math.min(w.end, dw.astro.darkEnd ?? w.end) };
  const span = dark.end - dark.start >= 60 ? dark : w;
  const hours = hoursOver(weather.point, date, span);
  if (hours.length === 0) return undefined;

  // Moon: disturbs when above the horizon and more than a thin crescent.
  const moonPerHour = hours.map((h) => {
    const t = Math.min(Math.max(h.at + 30, span.start), span.end);
    const up = moonAltitude(date, t, spot.point) > 0;
    const frac = moonFractionAt(date, t);
    return up && frac > c.moonHarmless ? frac : 0;
  });
  const moon = mean(moonPerHour.map((d) => 100 * (1 - d)));
  const cloudMean = mean(hours.map((h) => h.cloudCover));
  const sub = {
    cloud: ramp(cloudMean, c.cloud),
    moon,
    precipitation: ramp(sum(hours.map((h) => h.precipitation)), c.precipitation),
    wind: ramp(maxOf(hours.map((h) => h.windGusts)), c.gusts),
  };
  let score = weighted(sub, c.weights);
  const reasons: Text[] = [];
  const shower = meteorShowerNear(date);
  if (shower && sub.cloud >= 50) {
    score += c.meteorBonus;
    reasons.push({ key: 'r.meteor', params: { shower: `@meteor.${shower}` } });
  }
  if (sub.cloud >= 70) reasons.push({ key: 'r.clearNight', params: { cloud: Math.round(cloudMean) } });
  const moonDown = moonDownFrom(date, span, spot);
  if (moon >= 90) reasons.push(moonDown !== undefined ? { key: 'r.moonDownFrom', params: { time: formatTime(moonDown) } } : { key: 'r.moonDark' });
  else if (moon < 50) reasons.push({ key: 'r.moonBright' });
  if (spot.bortle !== undefined && spot.bortle <= 4) reasons.push({ key: 'r.darkSite', params: { bortle: spot.bortle } });
  // Aurora chance (Kp forecast) on a clear night: bonus and the first reason.
  const aurora = kp ? auroraNight(kp, date, span) : undefined;
  if (aurora && sub.cloud >= 60) {
    score += THRESHOLDS.aurora.bonus;
    reasons.unshift({ key: aurora.level === 'visible' ? 'r.auroraVisible' : 'r.auroraPhoto', params: { kp: Math.round(aurora.kp * 10) / 10 } });
  }
  // Milky Way core up in the dark (April–September): bonus and the times as the first reason.
  const core = dark.end - dark.start >= 60 ? coreWindow(date, spot.point, dark) : undefined;
  if (core && core.end - core.start >= THRESHOLDS.milkyWay.bonusMinMinutes && sub.cloud >= 50) {
    score += THRESHOLDS.milkyWay.bonus;
    reasons.unshift({ key: 'r.milkyWayCore', params: { from: formatTime(core.start), to: formatTime(core.end), alt: core.maxAlt } });
  }

  return {
    score: Math.round(clamp(score, 0, 100)),
    facts: factsOf(hours, { moonIllumination: Math.round(dw.astro.moonIllumination * 100) / 100 }),
    reasons: reasons.slice(0, 3),
  };
}

/** If the moon is up at the start of the dark window and sets during it: the time it sets. */
function moonDownFrom(date: IsoDate, span: TimeWindow, spot: Spot): number | undefined {
  if (moonAltitude(date, span.start, spot.point) <= 0) return undefined;
  for (let t = span.start + 10; t <= span.end; t += 10) {
    if (moonAltitude(date, t, spot.point) <= 0) return t;
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Wildlife: in season, dry, little wind; active at dawn and dusk

const ANIMALS: Highlight[] = ['ibex', 'chamois', 'red_deer', 'deer', 'marmots', 'waterbirds', 'birds'];

function wildlife({ window, date, dw, spot, weather }: ConditionInput): ConditionResult | undefined {
  const c = THRESHOLDS.wildlife;
  const hours = hoursOver(weather.point, date, dw.windows[window]);
  if (hours.length === 0) return undefined;
  const sub = {
    precipitation: ramp(sum(hours.map((h) => h.precipitation)), c.precipitation),
    wind: ramp(maxOf(hours.map((h) => h.windGusts)), c.gusts),
    visibility: visibilityScore(hours, c.visibility, { bad: 100, good: 60 }),
  };
  const active = window === 'sunrise' || window === 'sunset';
  const hot = Math.max(...hours.map((h) => h.temperature)) >= c.heatFrom;
  const dry = sum(hours.map((h) => h.precipitation)) < 0.2;
  const cloud = mean(hours.map((h) => h.cloudCover));
  const vis = hours.map((h) => h.visibility).filter((v): v is number => v !== undefined);
  const misty = dry && ((vis.length > 0 && mean(vis) < c.mist.visibilityBelow) || mean(hours.map((h) => h.cloudLow)) >= c.mist.lowCloudFrom);
  const soft = dry && !misty && cloud >= c.softLight.cloudFrom && cloud <= c.softLight.cloudTo;
  const score =
    weighted(sub, c.weights) * c.base + (active ? c.activeWindowBonus : 0) - (hot ? c.heatMalus : 0) + (misty ? c.mist.bonus : 0) + (soft ? c.softLight.bonus : 0);
  const reasons: Text[] = [];
  const subject = spot.highlights?.find((h) => ANIMALS.includes(h));
  if (subject && spot.genres.wildlife?.months) reasons.push({ key: 'r.wildlifeSeason', params: { subject: `@highlight.${subject}` } });
  else if (subject) reasons.push({ key: 'r.wildlifeSubject', params: { subject: `@highlight.${subject}` } });
  if (active) reasons.push({ key: 'r.wildlifeActive' });
  if (misty) reasons.push({ key: 'r.wildlifeMist' });
  else if (soft) reasons.push({ key: 'r.wildlifeSoftLight' });
  else if (sub.precipitation >= 90 && sub.wind >= 70) reasons.push({ key: 'r.dryCalm' });
  return { score: Math.round(clamp(score, 0, 100)), facts: factsOf(hours), reasons: reasons.slice(0, 3) };
}

// ---------------------------------------------------------------------------
// Street: works in almost any weather; wet streets, fog, city lights, Christmas markets

function street({ window, date, dw, spot, weather }: ConditionInput): ConditionResult | undefined {
  const c = THRESHOLDS.street;
  const hours = hoursOver(weather.point, date, dw.windows[window]);
  if (hours.length === 0) return undefined;
  const precip = sum(hours.map((h) => h.precipitation));
  const rain = precip < 0.1 ? c.dryScore : precip <= c.lightRainMax ? c.lightRainScore : c.heavyRainScore;
  const wind = ramp(maxOf(hours.map((h) => h.windGusts)), c.gusts);
  let score = 0.8 * rain + 0.2 * wind;
  const reasons: Text[] = [];
  const vis = hours.map((h) => h.visibility).filter((v): v is number => v !== undefined);
  const foggy = mean(hours.map((h) => h.cloudLow)) >= c.fogLowCloud && (vis.length === 0 || mean(vis) < 2000);
  // Rain that stops in (or shortly before) the window: wet streets without the rain.
  const stop = rainStop(stepsAround(weather, date, dw.windows[window]), dw.windows[window]);
  if (stop) {
    score += THRESHOLDS.rainbow.streetBonus;
    reasons.push({ key: 'r.rainStops', params: { time: formatTime(stop.at) } });
  } else if (precip >= 0.1 && precip <= c.lightRainMax) reasons.push({ key: 'r.wetStreets' });
  if (foggy) {
    score += c.fogBonus;
    reasons.push({ key: 'r.cityFog' });
  }
  if (window === 'sunset' || window === 'night') {
    score += c.lightsBonus;
    reasons.push({ key: 'r.cityLights' });
  }
  const month = Number(date.slice(5, 7));
  if (spot.highlights?.includes('christmas_market') && month === 12 && Number(date.slice(8, 10)) <= 24) {
    score += c.christmasBonus;
    reasons.unshift({ key: 'r.christmas' });
  }
  if (window === 'day' && mean(hours.map((h) => h.cloudCover)) < 30) score *= c.daySunnyFactor;
  if (reasons.length === 0) reasons.push({ key: precip < 0.1 ? 'r.dryStreets' : 'r.rainStreets' });
  return { score: Math.round(clamp(score, 0, 100)), facts: factsOf(hours), reasons: reasons.slice(0, 3) };
}
