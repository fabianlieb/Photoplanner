// All tunable limits of the decision engine live in this one file.
// Adjust after the test weekends; every value is plain data.
//
// Score ramps: a value at `bad` scores 0, at `good` scores 100, linear in between.
// `bad` may be larger than `good` (e.g. wind: 60 km/h bad, 20 km/h good).

export interface Ramp {
  bad: number;
  good: number;
}

export const THRESHOLDS = {
  // -------------------------------------------------------------------------
  // Sun altitude angles (degrees) that bound the light windows
  sun: {
    blueHourLower: -8,
    blueHourUpper: -4,
    goldenHourUpper: 6,
    /** Astronomical twilight: below this the sky is fully dark. */
    darkSky: -18,
  },

  // -------------------------------------------------------------------------
  // Fog sea heuristic v2 (see fogSea.ts, calibrated in CALIBRATION.md). Evaluated in the shoot's window.
  fogSea: {
    window: { start: 6 * 60, end: 10 * 60 },
    /** Low cloud at the valley point: from this % on it counts, full at valleyLowFull. */
    valleyLowFrom: 50,
    valleyLowFull: 80,
    /** Mid/high cloud above the spot: clear up to aloftGood %, closed from aloftBad %. */
    aloftGood: 20,
    aloftBad: 70,
    /** Standard lapse rate, °C per metre (inversion = warmer than this would give). */
    lapseRatePerMetre: 0.0065,
    /** °C beyond the lapse rate for a full inversion signal (0 °C = half). */
    inversionScale: 4,
    /** Share of the likelihood that depends on the inversion signal. */
    inversionWeight: 0.4,
    /** Spot must be this much higher than the valley point, metres. */
    minHeightDifference: 300,
    /** Likelihood at or above which a fog sea is mentioned. */
    likelyAt: 70,
  },

  // -------------------------------------------------------------------------
  // Time
  time: {
    /** Minimum length of the night window, minutes (if «night until» is early). */
    minNightMinutes: 60,
    /** At the spot this long before the window starts (setting up), minutes. */
    setupMinutes: 15,
    /** Buffer between leaving and arriving (parking, getting ready), minutes. */
    bufferMinutes: 10,
    /** Day window: time spent at the spot, minutes. */
    dayShootMinutes: 150,
    /** Night window: time spent at the spot, at most, minutes. */
    nightShootMinutes: 180,
    /** Planning on the day itself: leave at the earliest this long after now, minutes. */
    readyMinutes: 20,
    /** Two days are worth a longer journey: the travel limit is this much higher, minutes. */
    overnightExtraTravelMinutes: 60,
    /** Two-day trips: the two spots at most this far apart, km. */
    overnightMaxDistanceKm: 25,
    /** Within the day-trip limit, staying overnight is only suggested from this travel time on, minutes. */
    overnightWorthTravelMinutes: 90,
  },

  // -------------------------------------------------------------------------
  // Travel estimate when no own travel time is stored
  travelEstimate: {
    /** Road distance ≈ air distance × factor. */
    roadFactor: 1.3,
    averageSpeedKmh: 70,
    fixedMinutes: 10,
    transit: { roadFactor: 1.4, averageSpeedKmh: 40, fixedMinutes: 30 },
  },

  // -------------------------------------------------------------------------
  // Routed travel times (OSRM for the car, transport.opendata.ch for public transport; from the Weekendplanner)
  routing: {
    /** OSRM ignores traffic and winter roads: minutes × factor + extra. */
    carFactor: 1.1,
    carExtraMinutes: 10,
    /** Start point sent to the services rounded to this many decimals (~1 km). */
    startDecimals: 2,
    /** Walking speed to and from stops, km/h (path ≈ air distance × 1.3). */
    walkKmh: 4,
    /** A stop farther than this (walking minutes) from the parking / start: not reachable by public transport. */
    maxWalkMinutes: 45,
    /** Timetable query: departures from this time on the Saturday. */
    transitQueryTime: '06:00',
    /** New public transport lookups per computation (the rest is estimated and looked up next time). */
    transitLookupsPerRun: 120,
    transitConcurrency: 4,
    /** By public transport no departure before this time (first trains), minutes since midnight. */
    transitFirstDeparture: 5 * 60 + 30,
    /** Time to reach the stop after the shoot, minutes. */
    transitReturnBufferMinutes: 10,
    /** Cache lifetime, days. */
    carCacheDays: 90,
    transitCacheDays: 30,
    stationCacheDays: 180,
    /** Before routing, spots up to this factor × the travel limit (estimate) are considered. */
    prefilterFactor: 1.4,
  },

  // -------------------------------------------------------------------------
  // Conditions per genre
  landscape: {
    /** Low cloud at the spot itself blocks the view. */
    lowCloudAtSpot: { bad: 70, good: 15 } as Ramp,
    /** Mid + high clouds: some are good for colour. Score 100 between idealMin and idealMax. */
    colourClouds: { zeroAt: 95, idealMin: 25, idealMax: 55, emptySkyScore: 30 },
    visibility: { bad: 2000, good: 30000 } as Ramp,
    visibilityProxyCloud: { bad: 95, good: 30 } as Ramp,
    gusts: { bad: 60, good: 20 } as Ramp,
    precipitation: { bad: 2, good: 0 } as Ramp,
    weightsClear: { clouds: 0.4, visibility: 0.2, lowCloud: 0.25, wind: 0.1, precipitation: 0.05 },
    // Above a fog sea the spot's own low cloud and visibility come from the fog layer below: left out.
    weightsFogSea: { fogSea: 0.7, clouds: 0.2, wind: 0.1 },
    /** Day window: harsh light, so the score is scaled down. */
    dayFactor: 0.85,
    /** Reflections: gusts below this at a lake. */
    calmGustMax: 15,
    calmBonus: 6,
    /** Fresh snow (cm in 72 h) worth a bonus. */
    freshSnowMin: 5,
    freshSnowBonus: 5,
  },

  astro: {
    cloud: { bad: 60, good: 10 } as Ramp,
    precipitation: { bad: 1, good: 0 } as Ramp,
    gusts: { bad: 50, good: 15 } as Ramp,
    /** Moon below this illumination does not disturb. */
    moonHarmless: 0.25,
    weights: { cloud: 0.5, moon: 0.3, precipitation: 0.1, wind: 0.1 },
    /** Days around a meteor shower peak with a bonus. */
    meteorDays: 1,
    meteorBonus: 8,
  },

  wildlife: {
    precipitation: { bad: 3, good: 0 } as Ramp,
    gusts: { bad: 50, good: 20 } as Ramp,
    visibility: { bad: 500, good: 10000 } as Ramp,
    weights: { precipitation: 0.5, wind: 0.3, visibility: 0.2 },
    /** Animals are most active at dawn and dusk. */
    activeWindowBonus: 12,
    base: 0.6,
    /** Even light without harsh shadows: overcast (cloud % range) and dry. */
    softLight: { cloudFrom: 60, cloudTo: 95, bonus: 6 },
    /** Mist: poor visibility (m) or a low cloud deck, dry. */
    mist: { visibilityBelow: 3000, lowCloudFrom: 90, bonus: 8 },
    /** Heat: animals hide (summer middays). */
    heatFrom: 24,
    heatMalus: 12,
  },

  street: {
    /** Precipitation in the window, mm: dry, light rain (reflections), heavy rain. */
    dryScore: 60,
    lightRainScore: 80,
    lightRainMax: 3,
    heavyRainScore: 45,
    gusts: { bad: 60, good: 20 } as Ramp,
    /** City lights: bonus in the sunset and night windows. */
    lightsBonus: 5,
    /** Fog in town: low cloud and poor visibility. */
    fogLowCloud: 90,
    fogBonus: 12,
    christmasBonus: 8,
    /** Day window under a blue sky: hard light. */
    daySunnyFactor: 0.85,
  },

  // -------------------------------------------------------------------------
  // Sun / moon behind a landmark (alignment.ts)
  alignment: {
    /** Terrestrial refraction coefficient (light bends ~1/8 of the earth's curvature). */
    refractionK: 0.13,
    /** Body centre within this angle of the landmark's bearing, degrees (the sun is 0.53° wide). */
    toleranceDeg: 0.6,
    stepMinutes: 10,
    /** The sunrise / sunset point moves by less than this per day (at most ~0.7° in Switzerland). */
    sunDriftDegPerDay: 1,
    /** Moon alignments listed from this illuminated fraction. */
    minMoonFraction: 0.85,
    /** Landscape bonus when an alignment falls in the window and the sky is not overcast. */
    bonus: 10,
    maxCloud: 80,
  },

  // -------------------------------------------------------------------------
  // Fog top from the pressure-level profile (fogTop.ts)
  fogTop: {
    /** A level is «in cloud» from this cloud cover (%) or relative humidity (%). */
    cloudyCloud: 50,
    cloudyRh: 95,
    /** The top is placed where the humidity falls below this, %. */
    topRh: 90,
    /** The cloudy layer must start within this height above the valley floor, m. */
    maxBaseAboveGround: 1000,
    /** Round to, m. */
    roundTo: 50,
    /** Spot this far above (below) the top counts as fully above (inside), m. */
    margin: 100,
  },

  // -------------------------------------------------------------------------
  // Rainbow and rain stop (rainbow.ts)
  rainbow: {
    /** Sun altitude band: above the horizon, below the 42° of the bow. */
    sunMin: 1,
    sunMax: 40,
    /** A step counts as wet from this much rain per hour, mm. */
    wetPerHour: 0.2,
    /** … and as dry below this, mm per hour. */
    dryPerHour: 0.05,
    /** Sunshine share of a step for «sun out». */
    sunShare: 0.3,
    /** Without sunshine data: sun out below this cloud cover, %. */
    sunCloudMax: 60,
    /** Look this long before the window for rain that stops, minutes. */
    lookBackMinutes: 120,
    /** Stays dry at least this long after the stop, minutes. */
    dryForMinutes: 90,
    landscapeBonus: 8,
    clearingBonus: 5,
    streetBonus: 6,
  },

  // -------------------------------------------------------------------------
  // Aurora (aurora.ts): Kp from which it can be photographed / seen at ~47° N
  aurora: {
    kpPhoto: 6,
    kpVisible: 7,
    /** Astro bonus on a clear night with aurora chance. */
    bonus: 10,
  },

  // -------------------------------------------------------------------------
  // Milky Way core (milkyWay.ts)
  milkyWay: {
    /** Core counts as visible above this altitude, degrees (it culminates at only ~14° in Switzerland). */
    minAltitude: 5,
    /** At least this long in the dark hours, minutes. */
    minMinutes: 30,
    stepMinutes: 10,
    /** Astro bonus when the core is up for at least an hour in the dark. */
    bonus: 6,
    bonusMinMinutes: 60,
  },

  // -------------------------------------------------------------------------
  // Night-sky darkness from towns (Walker's law, see skyGlow.ts and CALIBRATION.md)
  skyGlow: {
    /**
     * Glow factor: ratio to the natural sky = k × Σ population × (d² + s²)^-1.25 (d, s in km). Walker's 0.01 is
     * for 45° above the horizon towards the city; at the zenith 0.003 matches published SQM values (CALIBRATION.md).
     */
    k: 0.003,
    /** Softening close to a town, km (Walker's law only holds at a distance). */
    softeningKm: 5,
    /** Towns farther than this are ignored, km. */
    maxKm: 200,
    /** Natural sky brightness at the zenith, mag/arcsec². */
    naturalSqm: 22.0,
  },

  // -------------------------------------------------------------------------
  // Scoring and selection
  scoring: {
    conditionWeight: 0.7,
    fitWeight: 0.3,
    /** Options below this condition score are not suggested. */
    minConditionScore: 40,
    interest: { love: 100, like: 80, sometimes: 55 },
    /** Fit bonus for a spot never shot before. */
    newSpotBonus: 10,
    /** Fit bonus when the genre is the weekend's focus. */
    focusBonus: 15,
    /** Fit malus at the travel limit (linear from 0). */
    travelMalus: 15,
    /** Astro fit by darkness: Bortle class → points. */
    bortle: { 1: 15, 2: 15, 3: 10, 4: 5, 5: 0, 6: -10, 7: -20, 8: -30, 9: -40 } as Record<number, number>,
  },

  selection: {
    count: 3,
    /** Score malus for a genre already among the suggestions (variety). */
    sameGenreMalus: 8,
    /** Score malus for the same day and window as an earlier suggestion. */
    sameSlotMalus: 4,
    /** A new spot gets a place if it is at most this many points behind the weakest suggestion. */
    newSpotTolerance: 12,
    /** The best two-day trip replaces the weakest suggestion if at most this many points behind. */
    twoDayTolerance: 8,
    /** Two-day trips get this bonus (one journey, two shoots). */
    twoDayBonus: 5,
  },

  // -------------------------------------------------------------------------
  // Evening / morning check of the chosen plan (check.ts)
  check: {
    /** The plan still holds if the condition score fell by at most this many points … */
    maxDrop: 15,
    /** … or if it is still this good anyway. */
    stillGood: 75,
    /** An alternative must reach this condition score and beat the plan's current one by the margin. */
    minAlternative: 55,
    alternativeMargin: 8,
    /** The Plan B you already know is kept if at most this many points behind the best alternative. */
    keepPlanBTolerance: 10,
    /** Changes worth mentioning. */
    change: { cloud: 20, lowCloud: 20, precip: 0.5, wind: 15, fogSea: 20 },
    /** On the eve the check runs from this hour; it is repeated after this many hours. */
    eveFromHour: 16,
    repeatHours: 2,
    /** Weather older than this is loaded again for the check, minutes. */
    weatherMaxAgeMinutes: 30,
    /** Cable-car times older than this are read again for the check, hours. */
    liftMaxAgeHours: 12,
  },

  // -------------------------------------------------------------------------
  // Spot radar (radar.ts): what counts as exceptional at a watchlist spot
  radar: {
    days: 7,
    maxHits: 5,
    /** Light worth a trip even without a special event. */
    outstandingScore: 90,
    /** A special event (fog sea, rainbow, aurora …) needs at least these conditions. */
    minScore: 60,
  },

  // -------------------------------------------------------------------------
  // Gear
  gear: {
    cropFactor: { full_frame: 1, aps_c: 1.5, mft: 2, medium_format: 0.79, one_inch: 2.7 },
    /** Sensor width in mm (for the pixel pitch of the NPF rule). */
    sensorWidthMm: { full_frame: 36, aps_c: 23.5, mft: 17.3, medium_format: 43.8, one_inch: 13.2 },
    /** Width : height of the sensor. */
    aspect: { full_frame: 1.5, aps_c: 1.5, mft: 4 / 3, medium_format: 4 / 3, one_inch: 1.5 },
    landscape: { wideEq: 24, anyEq: 35, teleEq: 100 },
    astro: { wideEq: 24, aperture: 2.8, limitedWideEq: 35, limitedAperture: 4 },
    wildlife: { readyEq: 400, limitedEq: 200 },
    street: { minEq: 23, maxEq: 50 },
    /** Microspikes: months, minimum walk (minutes) and elevation (m). */
    microspikes: { months: [11, 12, 1, 2, 3, 4], minWalk: 20, minElevation: 800 },
  },
} as const;
