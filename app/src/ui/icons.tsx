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

/**
 * Genre symbols, filled so they stay readable at map-marker size: mountain with sun, star, paw, clock tower.
 * Static markup (no user input), shared by React and the Leaflet markers.
 */
export const GENRE_SVG: Record<Genre, string> = {
  landscape: '<path d="M1.5 20.5l7-11 4.5 6.5 3-4 6.5 8.5z"/><circle cx="17.5" cy="5.5" r="2.6"/>',
  astro: '<path d="M12 2.2l2.7 6.3 6.8.6-5.2 4.4 1.6 6.7L12 16.6l-5.9 3.6 1.6-6.7-5.2-4.4 6.8-.6z"/>',
  wildlife: '<ellipse cx="12" cy="16.2" rx="4.8" ry="4"/><circle cx="5.6" cy="10.4" r="2.2"/><circle cx="9.5" cy="5.9" r="2.2"/><circle cx="14.5" cy="5.9" r="2.2"/><circle cx="18.4" cy="10.4" r="2.2"/>',
  // Clock tower (Big Ben) whose clock face is also a camera lens: spire, belfry, clock block with a ring, shaft, base.
  street:
    '<path fill-rule="evenodd" d="M12 1l3.5 4.5h-7zM8 5.5h8v2H8zM6.5 7.5h11v9h-11zM12 8.6a3.4 3.4 0 1 0 .001 0zM8 16.5h8V21H8zM6.5 21h11v1.5h-11z"/><circle cx="12" cy="12" r="1.5"/>',
};

/** SVG markup of a genre symbol (for Leaflet HTML markers). */
export const genreSvg = (genre: Genre, size: number) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${GENRE_SVG[genre]}</svg>`;

export const GenreIcon = ({ genre, size = 18 }: { genre: Genre; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" dangerouslySetInnerHTML={{ __html: GENRE_SVG[genre] }} />
);
