// Small line symbols (16 px) for weather, light, travel, gear and season, like the Weekendplanner's: no emojis,
// stroke = currentColor. Each symbol is decorative next to its text; the text (or title) carries the meaning.
import type { ReactNode } from 'react';
import type { Accessory, LightWindow } from '../engine/types';

export type MiniIconName =
  | 'temp'
  | 'wind'
  | 'sun'
  | 'cloud'
  | 'cloudLow'
  | 'rain'
  | 'dry'
  | 'snow'
  | 'moon'
  | 'fog'
  | 'fogTop'
  | 'sunrise'
  | 'day'
  | 'sunset'
  | 'night'
  | 'car'
  | 'train'
  | 'home'
  | 'pin'
  | 'clock'
  | 'calendar'
  | 'bed'
  | 'camera'
  | 'lens'
  | 'tripod'
  | 'remote'
  | 'polarizer'
  | 'filter'
  | 'headlamp'
  | 'spikes'
  | 'umbrella'
  | 'horns'
  | 'antlers'
  | 'bird'
  | 'paw'
  | 'leaf'
  | 'larch'
  | 'flower'
  | 'meteor'
  | 'galaxy'
  | 'market'
  | 'aurora'
  | 'rainbow'
  | 'mountain'
  | 'check'
  | 'warn'
  | 'share'
  | 'navigate'
  | 'map'
  | 'walk'
  | 'lift'
  | 'radar'
  | 'height'
  | 'star'
  | 'refresh'
  | 'dot';

const PATHS: Record<MiniIconName, ReactNode> = {
  temp: (
    <>
      <path d="M10 14.5V5a2 2 0 0 1 4 0v9.5a4 4 0 1 1-4 0z" />
      <path d="M12 9v7" />
    </>
  ),
  wind: <path d="M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" />
    </>
  ),
  cloud: <path d="M7 18h10a4 4 0 0 0 .5-8 5.5 5.5 0 0 0-10.6 1.5A3.3 3.3 0 0 0 7 18z" />,
  cloudLow: (
    <>
      <path d="M7 13.5h10a3.5 3.5 0 0 0 .4-7 4.8 4.8 0 0 0-9.3 1.3A2.9 2.9 0 0 0 7 13.5z" />
      <path d="M3 17.5h18M6 21h12" />
    </>
  ),
  rain: <path d="M12 3.5s5.5 6.3 5.5 10a5.5 5.5 0 0 1-11 0c0-3.7 5.5-10 5.5-10z" />,
  dry: (
    <>
      <path d="M12 3.5s5.5 6.3 5.5 10a5.5 5.5 0 0 1-11 0c0-3.7 5.5-10 5.5-10z" />
      <path d="M4.5 4.5l15 15" />
    </>
  ),
  snow: <path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 6.5l2.5-2M9.5 19.5 12 17.5l2.5 2" />,
  moon: <path d="M19 14.5A7.5 7.5 0 1 1 9.5 5a6 6 0 0 0 9.5 9.5z" />,
  fog: <path d="M3 8h18M5 12h14M3 16h18M7 20h10" />,
  fogTop: (
    <>
      <path d="M3 12.5 9 4.5l3.5 4.5L15 6.5l6 6" />
      <path d="M3 16h18M5.5 19.5h13" />
    </>
  ),
  sunrise: <path d="M5 17a7 7 0 0 1 14 0M2.5 20h19M12 3v5M9 6l3-3 3 3M4.5 12.5l1.5 1M19.5 12.5l-1.5 1" />,
  day: (
    <>
      <circle cx="12" cy="10.5" r="3.5" />
      <path d="M2.5 20h19M12 3v1.5M5 10.5h1.5M17.5 10.5H19M7 5.5l1 1M17 5.5l-1 1M7 15.5l1-1M17 15.5l-1-1" />
    </>
  ),
  sunset: <path d="M5 17a7 7 0 0 1 14 0M2.5 20h19M12 3v5M9 5l3 3 3-3M4.5 12.5l1.5 1M19.5 12.5l-1.5 1" />,
  night: (
    <>
      <path d="M16.5 16A6.5 6.5 0 1 1 8.5 6.5a5 5 0 0 0 8 9.5z" />
      <path d="M18.5 3.5v4M16.5 5.5h4" />
    </>
  ),
  car: (
    <>
      <path d="M3.5 16.5v-4l2-5h13l2 5v4z" />
      <path d="M3.5 12.5h17" />
      <circle cx="7.5" cy="17.5" r="1.5" />
      <circle cx="16.5" cy="17.5" r="1.5" />
    </>
  ),
  train: (
    <>
      <rect x="6" y="3" width="12" height="14" rx="2" />
      <path d="M6 10h12M9 13.5h.01M15 13.5h.01M8.5 17l-2.5 4M15.5 17l2.5 4" />
    </>
  ),
  home: <path d="M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5M10 20v-5h4v5" />,
  pin: (
    <>
      <path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z" />
      <circle cx="12" cy="10" r="2.3" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  calendar: (
    <>
      <rect x="4" y="5" width="16" height="15" rx="1.5" />
      <path d="M4 10h16M8.5 3v4M15.5 3v4" />
    </>
  ),
  bed: (
    <>
      <path d="M3 6v13M3 15h18v4M21 15v-2.5a2.5 2.5 0 0 0-2.5-2.5H11v5" />
      <circle cx="7" cy="11.5" r="1.8" />
    </>
  ),
  camera: (
    <>
      <path d="M3 8h4l1.5-2.5h7L17 8h4v11H3z" />
      <circle cx="12" cy="13.5" r="3.5" />
    </>
  ),
  lens: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <path d="M12 3.5v4M12 16.5v4" />
    </>
  ),
  tripod: <path d="M8 4h8v4H8zM12 8v4M12 12l-6 9M12 12l6 9M12 12v9" />,
  remote: (
    <>
      <rect x="8.5" y="3" width="7" height="12" rx="3" />
      <circle cx="12" cy="7" r="1.6" />
      <path d="M12 15v2.5a3.5 3.5 0 0 0 7 0V15" />
    </>
  ),
  polarizer: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M7 6.2v11.6M10.3 4v16M13.7 4v16M17 6.2v11.6" />
    </>
  ),
  filter: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 3.5v17M12 7.5h7M12 12h8.5M12 16.5h7" />
    </>
  ),
  headlamp: (
    <>
      <path d="M3 9.5c4-3.5 14-3.5 18 0" />
      <circle cx="12" cy="12.5" r="4.5" />
      <circle cx="12" cy="12.5" r="1.6" />
      <path d="M12 19.5v2M7 18.5l-1.5 1.5M17 18.5l1.5 1.5" />
    </>
  ),
  spikes: <path d="M4 5h9l2 5 5 2.5V16H4zM5.5 16v3.5M9.5 16v3.5M13.5 16v3.5M17.5 16v3.5" />,
  umbrella: <path d="M3 12.5a9 9 0 0 1 18 0zM12 12.5v6a2.2 2.2 0 0 1-4.4 0M12 3.5V2" />,
  // Ibex / chamois: two curved horns with ridges.
  horns: (
    <>
      <path d="M9.5 21c0-4.5-1.5-9-4.5-12.5C3.8 7 4.5 4.5 6.5 4.5M14.5 21c0-4.5 1.5-9 4.5-12.5 1.2-1.5.5-4-1.5-4" />
      <path d="M7.3 11.5l-1.8.6M8.4 15l-1.8.5M16.7 11.5l1.8.6M15.6 15l1.8.5" />
    </>
  ),
  // Red deer: antlers.
  antlers: <path d="M12 21v-6.5M12 14.5c-3.5 0-6-2.5-6.5-6M5.5 8.5 3 6M5.5 8.5 5.5 4M8.5 12.5l-3 .5M12 14.5c3.5 0 6-2.5 6.5-6M18.5 8.5 21 6M18.5 8.5V4M15.5 12.5l3 .5" />,
  bird: <path d="M2.5 9c4 0 7 2.2 9.5 6 2.5-3.8 5.5-6 9.5-6" />,
  paw: (
    <>
      <circle cx="6.5" cy="10" r="1.8" />
      <circle cx="10" cy="6" r="1.8" />
      <circle cx="14" cy="6" r="1.8" />
      <circle cx="17.5" cy="10" r="1.8" />
      <path d="M12 11.5c-3 0-5.5 3.5-5.5 6 0 1.6 1.3 2.5 2.8 2.5 1.2 0 1.8-.6 2.7-.6s1.5.6 2.7.6c1.5 0 2.8-.9 2.8-2.5 0-2.5-2.5-6-5.5-6z" />
    </>
  ),
  leaf: (
    <>
      <path d="M5 19C5 10 10 5 20 4c0 9-5 15-13 15z" />
      <path d="M5 19l8-8" />
    </>
  ),
  larch: (
    <>
      <path d="M12 3 7 10.5h3L6 17h12l-4-6.5h3z" />
      <path d="M12 17v4" />
    </>
  ),
  flower: (
    <>
      <path d="M12 21v-7" />
      <path d="M12 14c-3 0-4.5-2.5-4.5-6l2 1.5L12 5l2.5 4.5 2-1.5c0 3.5-1.5 6-4.5 6z" />
      <path d="M12 18.5c-2 0-3.5-1-4-2.5M12 18.5c2 0 3.5-1 4-2.5" />
    </>
  ),
  meteor: (
    <>
      <path d="M15 4l1.2 2.6 2.8.3-2.1 1.9.6 2.8-2.5-1.4-2.5 1.4.6-2.8L11 6.9l2.8-.3z" />
      <path d="M3 21l6.5-6.5M4 16.5l3.5-3.5M7.5 20l3.5-3.5" />
    </>
  ),
  galaxy: <path d="M2.5 15.5c6-1 11.5-5 19-10M3.5 19.5c7-1.5 12-5.5 18-10M7 7h.01M17.5 18h.01M11 4h.01M20 14h.01" />,
  market: <path d="M3.5 10h17L19 5H5zM5 10v10h14V10M9.5 20v-5h5v5M7.75 10a2.1 2.1 0 0 1-4.2 0M12 10a2.1 2.1 0 0 1-4.2 0M16.2 10a2.1 2.1 0 0 1-4.2 0M20.45 10a2.1 2.1 0 0 1-4.2 0" />,
  aurora: <path d="M2.5 20h19M4 17c.5-4 1.5-8.5 3.5-12M9 17c.3-4 1.3-8 3.5-11M14 17c.2-3.5 1-7 3-10M19 17c0-2.5.4-5 1.5-7.5" />,
  rainbow: <path d="M3 18a9 9 0 0 1 18 0M6.5 18a5.5 5.5 0 0 1 11 0M10 18a2 2 0 0 1 4 0" />,
  mountain: <path d="M2.5 20 9.5 8l3.5 5 2.5-3.5 6 10.5z" />,
  check: <path d="M4.5 12.5 9.5 17.5 19.5 6.5" />,
  warn: <path d="M12 4 21 19.5H3zM12 10v4.5M12 17v.01" />,
  share: <path d="M12 15V3.5M8 7l4-3.5L16 7M6.5 11H5v9.5h14V11h-1.5" />,
  navigate: <path d="M20.5 3.5 3.5 10.5l7.5 2.5 2.5 7.5z" />,
  map: <path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20zM9 4v13.5M15 6.5V20" />,
  walk: (
    <>
      <circle cx="13" cy="4.5" r="1.8" />
      <path d="M12.5 8.5 11 14l3.5 3 1 4.5M11 14l-1.5 3.5L6.5 21M12.5 8.5 8.5 11v3M12.5 8.5l2.5 3 3 1" />
    </>
  ),
  lift: (
    <>
      <path d="M2.5 5 21.5 3M12 4v5" />
      <rect x="7" y="9" width="10" height="10" rx="1.5" />
      <path d="M7 13h10" />
    </>
  ),
  radar: (
    <>
      <path d="M12 12 18 5.5M12 3.5a8.5 8.5 0 1 0 8.5 8.5M12 7.5a4.5 4.5 0 1 0 4.5 4.5" />
      <circle cx="12" cy="12" r="1" />
    </>
  ),
  height: <path d="M2.5 20 9 9l3 5 2-3 5 9zM19.5 4v9M17 6.5 19.5 4 22 6.5" />,
  star: <path d="M12 3.5l2.6 5.7 6.2.6-4.7 4.1 1.4 6.1L12 16.8 6.5 20l1.4-6.1-4.7-4.1 6.2-.6z" />,
  refresh: <path d="M20 12a8 8 0 1 1-2.5-5.8M20 3.5V8h-4.5" />,
  dot: <circle cx="12" cy="12" r="2.5" />,
};

export function MiniIcon({ name, size = 16, title }: { name: MiniIconName; size?: number; title?: string }) {
  return (
    <svg
      className="mini-icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...(title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true })}
    >
      {title && <title>{title}</title>}
      {PATHS[name]}
    </svg>
  );
}

export const ACCESSORY_ICON: Record<Accessory, MiniIconName> = {
  tripod: 'tripod',
  remote: 'remote',
  polarizer: 'polarizer',
  nd6: 'filter',
  nd10: 'filter',
  headlamp: 'headlamp',
  microspikes: 'spikes',
  rain_cover: 'umbrella',
};

export const WINDOW_ICON: Record<LightWindow, MiniIconName> = { sunrise: 'sunrise', day: 'day', sunset: 'sunset', night: 'night' };

/** Symbol for a season item id (see engine/season.ts) or `meteor:<shower>`. */
export function seasonIcon(id: string): MiniIconName {
  if (id.startsWith('meteor:')) return 'meteor';
  const map: Record<string, MiniIconName> = {
    ibexRut: 'horns',
    chamoisRut: 'horns',
    redDeerRut: 'antlers',
    waterbirds: 'bird',
    birdMigration: 'bird',
    marmots: 'paw',
    larchGold: 'larch',
    autumnColours: 'leaf',
    crocus: 'flower',
    alpineFlowers: 'flower',
    fogSeaSeason: 'fog',
    christmasMarkets: 'market',
    milkyWay: 'galaxy',
  };
  return map[id] ?? 'calendar';
}
