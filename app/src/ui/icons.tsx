// Stroke icons (24 × 24), drawn like the screen sketches. Decorative: aria-hidden.
import type { Genre } from '../engine/types';

const P = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, 'aria-hidden': true } as const;

export const WeekendIcon = () => (
  <svg {...P}>
    <rect x="3.5" y="5" width="17" height="15.5" />
    <path d="M3.5 9.5h17M8 3v4M16 3v4" />
  </svg>
);

export const MapIcon = () => (
  <svg {...P}>
    <path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14" />
  </svg>
);

export const SpotIcon = () => (
  <svg {...P}>
    <path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z" />
    <circle cx="12" cy="10" r="2.3" />
  </svg>
);

export const GearIcon = () => (
  <svg {...P}>
    <rect x="3" y="7" width="18" height="13" />
    <path d="M8.5 7l1.5-2.5h4L15.5 7" />
    <circle cx="12" cy="13.5" r="3.5" />
  </svg>
);

export const ProfileIcon = () => (
  <svg {...P}>
    <circle cx="12" cy="8.5" r="3.8" />
    <path d="M4.5 20.5c1.2-4 4-5.8 7.5-5.8s6.3 1.8 7.5 5.8" />
  </svg>
);

export const CheckIcon = ({ color = 'currentColor' }: { color?: string }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" aria-hidden="true">
    <path d="M4 12.5l5 5L20 6.5" />
  </svg>
);

const GENRE_PATHS: Record<Genre, string> = {
  landscape: 'M2 19l6-9 4 5 3-4 7 8z',
  astro: 'M12 3l2.2 5.6 6 .4-4.6 3.8 1.5 5.9L12 15.4l-5.1 3.3 1.5-5.9L3.8 9l6-.4z',
  wildlife: 'M5 14c0-3 3-5 7-5s7 2 7 5-3 5-7 5-7-2-7-5zM7 9l-1-4 3 2M17 9l1-4-3 2',
  street: 'M4 21V8l5-3v16M9 21V10h6v11M15 21V6l5 3v12M2 21h20',
};

export const GenreIcon = ({ genre, size = 18 }: { genre: Genre; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
    <path d={GENRE_PATHS[genre]} />
  </svg>
);
