// A small test world: profile, gear and spots around Zürich.
import type { Gear, Profile, Spot, StartPoint, WeekendInput } from '../types';

export const HOME: StartPoint = { id: 'home', name: 'Home', lat: 47.3769, lon: 8.5417 };

export const PROFILE: Profile = {
  genres: {
    landscape: { enabled: true, interest: 'love' },
    astro: { enabled: true, interest: 'love' },
    wildlife: { enabled: true, interest: 'like' },
    street: { enabled: true, interest: 'sometimes' },
  },
  earliestStart: 4 * 60 + 30,
  nightUntil: 25 * 60,
  maxWalkMinutes: 90,
  startPoints: [HOME],
  travelMode: 'car',
  language: 'en',
};

export const GEAR: Gear = {
  bodies: [
    { id: 'a7iv', name: 'Sony A7 IV', sensor: 'full_frame', megapixels: 33, mount: 'Sony E' },
    { id: 'x100', name: 'Fujifilm X100VI', sensor: 'aps_c', megapixels: 40, mount: '', fixedLens: { minFocal: 23, maxFocal: 23, maxAperture: 2 } },
  ],
  lenses: [
    { id: 'sam14', name: 'Samyang 14 f/2.8', mount: 'Sony E', minFocal: 14, maxFocal: 14, maxAperture: 2.8 },
    { id: 's1635', name: 'Sony 16–35 f/4', mount: 'Sony E', minFocal: 16, maxFocal: 35, maxAperture: 4 },
    { id: 's100400', name: 'Sony 100–400', mount: 'Sony E', minFocal: 100, maxFocal: 400, maxAperture: 4.5 },
  ],
  accessories: ['tripod', 'remote', 'headlamp', 'microspikes', 'nd10'],
};

export const INPUT: WeekendInput = {
  windows: { sat: ['sunrise', 'sunset', 'night'], sun: ['sunrise', 'day', 'night'] },
  maxTravelHours: 2,
  travelMode: 'car',
  startPointId: 'home',
  allowOvernight: true,
};

export const HOERNLI: Spot = {
  id: 'hoernli',
  name: 'Hörnli',
  point: { lat: 47.3708, lon: 8.9411, elevation: 1133 },
  valley: { lat: 47.3, lon: 8.84, elevation: 560 },
  parking: { lat: 47.3466, lon: 8.9306 },
  walkMinutes: 50,
  genres: { landscape: { windows: ['sunrise', 'sunset'] } },
  highlights: ['fog_sea', 'panorama'],
};

export const IBERGEREGG: Spot = {
  id: 'ibergeregg',
  name: 'Ibergeregg',
  point: { lat: 47.0164, lon: 8.7258, elevation: 1406 },
  walkMinutes: 5,
  genres: { astro: { windows: ['night'] }, landscape: { windows: ['sunset'] } },
  bortle: 4,
};

export const OLD_TOWN: Spot = {
  id: 'zh-oldtown',
  name: 'Zürich Old Town',
  point: { lat: 47.3725, lon: 8.544, elevation: 410 },
  walkMinutes: 0,
  genres: { street: { windows: ['day', 'sunset', 'night'] } },
  highlights: ['old_town', 'christmas_market'],
  shotCount: 3,
};

export const NIEDERHORN: Spot = {
  id: 'niederhorn',
  name: 'Niederhorn',
  point: { lat: 46.7106, lon: 7.7731, elevation: 1963 },
  parking: { lat: 46.6886, lon: 7.7756 },
  walkMinutes: 15,
  lift: { first: 8 * 60 + 30, last: 16 * 60 + 30, rideMinutes: 25 },
  genres: { wildlife: { windows: ['day'], months: [11, 12, 1, 2], minFocalEq: 300 } },
  highlights: ['ibex'],
};

export const SPOTS: Spot[] = [HOERNLI, IBERGEREGG, OLD_TOWN, NIEDERHORN];
