// Domain model of the Photoplanner. The engine only depends on these types, never on a data source
// (Open-Meteo, IndexedDB, …), so it stays testable without a browser. Texts are not part of the engine:
// it returns text keys with parameters, the UI translates them (src/i18n).

/** Local calendar date in Europe/Zurich, `YYYY-MM-DD`. */
export type IsoDate = string;

/** Minutes since local midnight (Europe/Zurich). 390 = 06:30. May exceed 1440 for the night after. */
export type Minutes = number;

export type DayKey = 'sat' | 'sun';
export const DAY_KEYS: DayKey[] = ['sat', 'sun'];

export type Genre = 'landscape' | 'astro' | 'wildlife' | 'street';
export const GENRES: Genre[] = ['landscape', 'astro', 'wildlife', 'street'];

/** The four light windows of a day. Their times depend on the date and place. */
export type LightWindow = 'sunrise' | 'day' | 'sunset' | 'night';
export const LIGHT_WINDOWS: LightWindow[] = ['sunrise', 'day', 'sunset', 'night'];

export type Interest = 'love' | 'like' | 'sometimes';
export type TravelMode = 'car' | 'transit';
export type Language = 'en' | 'de';

export interface GeoPoint {
  lat: number;
  lon: number;
  /** Metres above sea level. */
  elevation: number;
}

export interface LatLon {
  lat: number;
  lon: number;
}

export interface TimeWindow {
  start: Minutes;
  end: Minutes;
}

// ---------------------------------------------------------------------------
// Profile

export interface StationRef {
  id: string;
  name: string;
}

/** Public transport legs behind a routed travel time. */
export interface TransitInfo {
  from: StationRef;
  to: StationRef;
  /** Walk from the start point to the first stop, minutes. */
  walkToMinutes: number;
  /** Walk from the last stop to the parking / start of the walk, minutes. */
  walkFromMinutes: number;
}

/** Travel time from a routing service for one start point and mode (attached by the planner, not stored). */
export interface RoutedTravel {
  startKey: string;
  mode: TravelMode;
  /** Infinity: not reachable (no stop within walking distance, no connection). */
  minutes: number;
  transit?: TransitInfo;
}

export interface StartPoint {
  id: string;
  name: string;
  lat: number;
  lon: number;
}

export interface GenreSetting {
  /** Disabled genres are never suggested. */
  enabled: boolean;
  interest: Interest;
}

export interface Profile {
  genres: Record<Genre, GenreSetting>;
  /** Earliest departure from the start point, minutes since midnight. */
  earliestStart: Minutes;
  /** Night shoots end at the latest at this time, minutes since midnight of the evening (1500 = 01:00). */
  nightUntil: Minutes;
  /** Longest walk from the parking (or top station) to a spot, one way, minutes. */
  maxWalkMinutes: number;
  startPoints: StartPoint[];
  /** Usual way of travelling; the weekend settings can change it for one weekend. */
  travelMode: TravelMode;
  language: Language;
}

// ---------------------------------------------------------------------------
// Gear

export type SensorFormat = 'full_frame' | 'aps_c' | 'mft' | 'medium_format' | 'one_inch';
export const SENSOR_FORMATS: SensorFormat[] = ['full_frame', 'aps_c', 'mft', 'medium_format', 'one_inch'];

export interface FixedLens {
  minFocal: number;
  maxFocal: number;
  maxAperture: number;
}

export interface Body {
  id: string;
  name: string;
  sensor: SensorFormat;
  megapixels: number;
  /** Lens mount, e.g. «Sony E». Ignored for compacts with a fixed lens. */
  mount: string;
  /** Compacts such as the X100VI: built-in lens (real focal length, not equivalent). */
  fixedLens?: FixedLens;
  /** Crop factor if it differs from the sensor format's default (Canon APS-C: 1.6). */
  crop?: number;
  /** Picked from the gear catalogue (src/data/gearCatalog.ts). */
  catalogId?: string;
}

export interface Lens {
  id: string;
  name: string;
  mount: string;
  /** Real focal length in mm (not equivalent). */
  minFocal: number;
  maxFocal: number;
  /** Widest aperture (smallest f-number). */
  maxAperture: number;
  macro?: boolean;
  /** Picked from the gear catalogue (src/data/gearCatalog.ts). */
  catalogId?: string;
}

export type Accessory = 'tripod' | 'remote' | 'polarizer' | 'nd6' | 'nd10' | 'headlamp' | 'microspikes' | 'rain_cover';
export const ACCESSORIES: Accessory[] = ['tripod', 'remote', 'polarizer', 'nd6', 'nd10', 'headlamp', 'microspikes', 'rain_cover'];

export interface Gear {
  bodies: Body[];
  lenses: Lens[];
  accessories: Accessory[];
}

// ---------------------------------------------------------------------------
// Spots

/** What a spot offers for one genre. */
export interface GenreAtSpot {
  /** Light windows in which this genre works here. */
  windows: LightWindow[];
  /** Months (1–12) in which it is worth it; undefined = all year. */
  months?: number[];
  /** Wildlife: minimum full-frame-equivalent focal length. */
  minFocalEq?: number;
}

/** Rides of one day, minutes since midnight. */
export interface LiftDay {
  first: Minutes;
  /** Last ride up; undefined if not known. */
  lastUp?: Minutes;
  /** Last ride down. */
  last: Minutes;
  rideMinutes: number;
}

/** Cable car or railway to the spot. `first`, `last`, `closed` and `knownUntil` are the fallback without live times. */
export interface Lift {
  /** First ride up, last ride down (minutes since midnight). */
  first: Minutes;
  /** Last ride up, if known. */
  lastUp?: Minutes;
  last: Minutes;
  rideMinutes: number;
  /** Not running in these periods (revision, closed season), inclusive. */
  closed?: { from: IsoDate; to: IsoDate }[];
  /** Timetable only known until this date; later the spot is not suggested (fail closed). */
  knownUntil?: IsoDate;
  /** Station numbers in the Swiss timetable: with them the times are read live (src/data/lifts.ts). */
  stations?: { valley: string; top: string };
  /** Live times per date (attached by the planner, not stored). null: no rides that day. */
  times?: Record<IsoDate, LiftDay | null>;
}

/** Things a spot is known for; text keys `highlight.<key>`. */
export type Highlight =
  | 'fog_sea'
  | 'panorama'
  | 'lake_reflection'
  | 'waterfall'
  | 'alpine_lake'
  | 'vineyards'
  | 'old_town'
  | 'bridge'
  | 'skyline'
  | 'christmas_market'
  | 'night_sky'
  | 'ibex'
  | 'chamois'
  | 'red_deer'
  | 'deer'
  | 'marmots'
  | 'waterbirds'
  | 'birds';

/** A peak or tower seen from a spot, for sun / moon alignments. */
export interface Landmark {
  name: string;
  lat: number;
  lon: number;
  /** Top, m a.s.l. (terrain height; add a tower if it is the target). */
  elevation: number;
}

/** A planned picture at a spot (composition note), ticked off when done. */
export interface ShotNote {
  id: string;
  text: string;
  done?: boolean;
}

export interface Spot {
  id: string;
  name: string;
  /** German name where it differs. */
  nameDe?: string;
  region?: string;
  /** Where you stand to shoot. */
  point: GeoPoint;
  /** A low point in front of the spot, for the fog sea check (landscape). */
  valley?: GeoPoint;
  /** Where the car stays, or the top station / stop the walk starts from. */
  parking?: LatLon;
  /** Walk from the parking to the spot, one way, minutes. */
  walkMinutes: number;
  lift?: Lift;
  genres: Partial<Record<Genre, GenreAtSpot>>;
  /** The genre the spot is best known for (map symbol). Undefined: the first one in `genres`. */
  primary?: Genre;
  highlights?: Highlight[];
  /** Night sky class 1 (darkest) … 9 (city). */
  bortle?: number;
  /** Lake or river: reflections need calm wind. */
  calmWater?: boolean;
  /** Own entries; undefined = start list. */
  own?: boolean;
  /** On the watchlist. */
  favorite?: boolean;
  /** Never suggest. */
  hidden?: boolean;
  /** Times shot here (from the logbook / «shot it»). 0 or undefined = new for you. */
  shotCount?: number;
  /** Own travel times per start point id, minutes one way. */
  travelMinutes?: Record<string, number>;
  /** Routed travel time for the current start point (attached by the planner, not stored). */
  routedTravel?: RoutedTravel;
  note?: string;
  noteDe?: string;
  link?: string;
  /** Your shot list for this spot. */
  shots?: ShotNote[];
  /** Added from «Spots to discover»: the item's id (for its sightings). */
  discoverId?: string;
  /** Peak or tower to line the sun / moon up with. */
  landmark?: Landmark;
}

// ---------------------------------------------------------------------------
// Weather (same shape as the Weekendplanner, filled by src/data/openMeteo.ts)

export interface HourWeather {
  /** Local hour 0–23. */
  hour: number;
  temperature: number;
  /** Total cloud cover, %. */
  cloudCover: number;
  cloudLow: number;
  cloudMid: number;
  cloudHigh: number;
  /** km/h */
  windSpeed: number;
  /** km/h */
  windGusts: number;
  /** Metres; undefined when the model does not provide it. */
  visibility?: number;
  /** Sunshine during this hour, minutes (0–60); undefined if not provided. */
  sunshineMinutes?: number;
  /** mm */
  precipitation: number;
  /** cm */
  snowfall: number;
  /** Top of the fog / stratus layer, m a.s.l., from the pressure-level profile (valley points only). */
  fogTop?: number;
}

export interface PointDayWeather {
  date: IsoDate;
  hours: HourWeather[];
  /** Snowfall in the 72 h before this day's 08:00, cm. */
  newSnow72h: number;
  /** Model that delivered the data, for display. */
  model: string;
}

export interface SpotWeather {
  point: Record<IsoDate, PointDayWeather>;
  valley?: Record<IsoDate, PointDayWeather>;
}

// ---------------------------------------------------------------------------
// Sun and moon

export interface AstroDay {
  sunrise: Minutes;
  sunset: Minutes;
  blueMorning: TimeWindow;
  goldenMorning: TimeWindow;
  goldenEvening: TimeWindow;
  blueEvening: TimeWindow;
  /** Astronomical dusk (sun −18°) in the evening; undefined if the sky never gets fully dark (June). */
  darkStart?: Minutes;
  /** Astronomical dawn of the next morning, minutes since midnight of this date (so > 1440). */
  darkEnd?: Minutes;
  /** Sun azimuth at sunrise and sunset, degrees from north. */
  sunriseAzimuth: number;
  sunsetAzimuth: number;
  /** Illuminated fraction 0–1 in the evening. */
  moonIllumination: number;
  moonrise?: Minutes;
  moonset?: Minutes;
}

export interface DayWindows {
  date: IsoDate;
  astro: AstroDay;
  windows: Record<LightWindow, TimeWindow>;
}

// ---------------------------------------------------------------------------
// Weekend input

export interface WeekendInput {
  /** Ticked light windows per day. */
  windows: Record<DayKey, LightWindow[]>;
  /** Maximum travel time one way, hours. */
  maxTravelHours: 1 | 2 | 3;
  travelMode: TravelMode;
  /** Id of a stored start point, or «here» for the current location. */
  startPointId: string;
  /** Only this genre; undefined = any. */
  focus?: Genre;
  allowOvernight: boolean;
}

// ---------------------------------------------------------------------------
// Engine output

/** A translatable text: key in src/i18n plus parameters. */
export interface Text {
  key: string;
  params?: Record<string, string | number>;
}

export interface ConditionFacts {
  tempMin: number;
  tempMax: number;
  cloudMean: number;
  lowCloudMean: number;
  gustMax: number;
  precipSum: number;
  fogSea?: number;
  /** Estimated fog top, m a.s.l. */
  fogTop?: number;
  moonIllumination?: number;
  newSnow72h?: number;
}

export interface ConditionResult {
  /** 0–100 */
  score: number;
  facts: ConditionFacts;
  /** One or two short reasons, most important first. */
  reasons: Text[];
}

export type ScheduleKind = 'leave' | 'parking' | 'lift' | 'spot' | 'event' | 'end' | 'home' | 'overnight';

export interface ScheduleItem {
  /** Minutes since midnight of the shoot's date (may be > 1440 after midnight). */
  time: Minutes;
  kind: ScheduleKind;
  text: Text;
  /** For two-day plans: which day. */
  day?: DayKey;
}

export interface KitItem {
  kind: 'body' | 'lens' | 'accessory';
  /** Body or lens id, or the accessory. */
  ref: string;
  name: string;
  /** Why this item is packed. */
  why?: Text;
}

export interface SettingLine {
  /** Real focal length on the chosen lens, mm. */
  focal: number;
  aperture: number;
  iso: string;
  shutter: string;
  extra?: Text;
}

export interface TravelTime {
  minutes: number;
  estimated: boolean;
  mode: TravelMode;
  /** own: your own value · routed: OSRM / timetable · estimate: from the air distance */
  source: 'own' | 'routed' | 'estimate';
  transit?: TransitInfo;
}

/** One shoot at one spot in one light window. */
export interface Shoot {
  spotId: string;
  spotName: string;
  spotNameDe?: string;
  genre: Genre;
  day: DayKey;
  date: IsoDate;
  window: LightWindow;
  /** Time at the spot. */
  onSpot: TimeWindow;
  conditions: ConditionResult;
  kit: KitItem[];
  settings: SettingLine[];
  /** Sun direction at the light event (sunrise/sunset windows). */
  sunAzimuth?: number;
}

export interface Suggestion {
  id: string;
  kind: 'single' | 'twoDay';
  /** One shoot, or two for a two-day trip (Saturday evening/night + Sunday). */
  shoots: Shoot[];
  /** 0–100 */
  score: number;
  conditionScore: number;
  /** At least one spot never shot before. */
  isNew: boolean;
  travel: TravelTime;
  departure: Minutes;
  /** Back at the start point (minutes since midnight of the last shoot's date). */
  returnHome: Minutes;
  schedule: ScheduleItem[];
}

export type ExclusionReason =
  | 'genreOff'
  | 'focus'
  | 'noGear'
  | 'focalTooShort'
  | 'season'
  | 'windowNotTicked'
  | 'travel'
  | 'walk'
  | 'tooEarly'
  | 'liftClosed'
  | 'past'
  | 'noWeather'
  | 'weakConditions'
  | 'hidden';

export interface PlanResult {
  suggestions: Suggestion[];
  planB?: Suggestion;
  /** How many spot/genre combinations were dropped per reason. */
  excluded: Partial<Record<ExclusionReason, number>>;
  days: Partial<Record<DayKey, DayWindows>>;
}
