// Flat drawings of cameras and lenses in the style of the light scenes. They follow the data: the sensor in the camera
// has its real relative size, the lens is as long and as wide as its focal length and aperture suggest.

import type { ReactNode } from 'react';
import { bodyShape, brandOf, isRetro, isWhiteLens } from '../../data/gearLook';
import type { Body, Lens, SensorFormat } from '../../engine/types';

const DARK = '#23272E';
const DARKER = '#15181C';
const GREY = '#4A5059';
const SILVER = '#C9CDD2';
const GLASS = '#7FA6C4';
const SENSOR = '#9CC3DA';
const RED = '#D52B1E';

/** Sensor size in the drawing (0.42 px per mm). */
const SENSOR_MM: Record<SensorFormat, [number, number]> = { medium_format: [43.8, 32.9], full_frame: [36, 24], aps_c: [23.5, 15.6], mft: [17.3, 13], one_inch: [13.2, 8.8] };

/** Ring colour: what the brands put on their better lenses. */
const ACCENT: Record<string, string> = { fujifilm: '#8A9099', nikon: '#E8C547', canon: RED, sony: '#E07B39', om: '#3D6FA8', sigma: '#8A9099', tamron: '#B9BDC3', viltrox: '#8A9099', samyang: RED, laowa: '#44ACA6' };

export function CameraDrawing({ body, width = 96 }: { body: Pick<Body, 'name' | 'mount' | 'sensor' | 'fixedLens' | 'catalogId'>; width?: number }) {
  const shape = bodyShape(body);
  const retro = isRetro(body.name);
  const top = retro ? SILVER : GREY;
  const [sw, sh] = SENSOR_MM[body.sensor].map((v) => v * 0.42) as [number, number];
  const small = shape === 'compact';
  const cx = shape === 'flat' ? 42 : 48;
  const cy = small ? 40 : 41;
  const r = small ? 13 : 17;

  let outline: ReactNode;
  switch (shape) {
    case 'dslr':
      outline = (
        <>
          <path d="M34 20l5-14h18l5 14z" fill={DARK} />
          <rect x="6" y="17" width="84" height="44" rx="6" fill={DARK} />
          <path d="M6 24q0-7 7-7h11v44H13q-7 0-7-7z" fill={DARKER} />
          <rect x="70" y="12" width="13" height="6" rx="1.5" fill={GREY} />
          <circle cx="15" cy="15" r="2.8" fill={RED} />
        </>
      );
      break;
    case 'slr':
      outline = (
        <>
          <path d="M36 19l4-11h16l4 11z" fill={retro ? SILVER : DARK} />
          <rect x="7" y="17" width="82" height="43" rx="4" fill={DARK} />
          <rect x="7" y="17" width="82" height="8" rx="3" fill={top} />
          <path d="M7 27h13v33h-9q-4 0-4-4z" fill={DARKER} />
          <rect x="66" y="12.5" width="8" height="5" rx="1" fill={top} />
          <rect x="77" y="13.5" width="8" height="4" rx="1" fill={top} />
          <rect x="20" y="12.5" width="9" height="5" rx="1" fill={top} />
          <circle cx="14" cy="15.5" r="2.3" fill={RED} />
        </>
      );
      break;
    case 'flat':
      outline = (
        <>
          <rect x="7" y="18" width="82" height="42" rx="4" fill={DARK} />
          <rect x="7" y="18" width="82" height="10" rx="3" fill={top} />
          <rect x="70" y="20" width="12" height="6" rx="1" fill={DARKER} />
          <rect x="72" y="21.5" width="8" height="3" fill={GLASS} />
          <rect x="22" y="13.5" width="9" height="5" rx="1" fill={top} />
          <rect x="34" y="14.5" width="7" height="4" rx="1" fill={top} />
          <circle cx="15" cy="16" r="2.3" fill={RED} />
        </>
      );
      break;
    default:
      outline = (
        <>
          <rect x="16" y="22" width="64" height="37" rx="4" fill={DARK} />
          <rect x="16" y="22" width="64" height="7" rx="3" fill={GREY} />
          <circle cx="24" cy="20.5" r="2.2" fill={RED} />
          <rect x="64" y="24" width="10" height="3.5" fill={SENSOR} opacity="0.7" />
        </>
      );
  }
  return (
    <svg className="gear-drawing" width={width} height={(width * 64) / 96} viewBox="0 0 96 64" aria-hidden="true">
      {outline}
      <circle cx={cx} cy={cy} r={r} fill={SILVER} />
      <circle cx={cx} cy={cy} r={r - 2.5} fill={DARKER} />
      {body.fixedLens ? (
        <>
          <circle cx={cx} cy={cy} r={r - 5} fill={GREY} />
          <circle cx={cx} cy={cy} r={r - 7} fill={GLASS} />
          <path d={`M${cx - 4} ${cy - 1}a5 5 0 0 1 4-4`} fill="none" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
        </>
      ) : (
        <rect x={cx - sw / 2} y={cy - sh / 2} width={sw} height={sh} fill={SENSOR} />
      )}
    </svg>
  );
}

export function LensDrawing({ lens, width = 96 }: { lens: Pick<Lens, 'name' | 'mount' | 'minFocal' | 'maxFocal' | 'maxAperture' | 'catalogId'>; width?: number }) {
  const brand = brandOf(lens);
  const zoom = lens.maxFocal > lens.minFocal;
  // Length grows with the focal length, width with the size of the opening (focal length / f-number).
  const long = Math.log(Math.max(10, lens.maxFocal) / 10) / Math.log(80);
  const L = 24 + 52 * Math.min(1, long) + (zoom ? 4 : 0);
  const opening = Math.min(1, lens.maxFocal / (zoom && lens.maxFocal > 2 * lens.minFocal ? lens.maxAperture * 1.3 : lens.maxAperture) / 90);
  const D = 20 + 18 * Math.sqrt(opening);
  const white = isWhiteLens(lens);
  const barrel = white ? '#E4E2DB' : DARK;
  const rib = white ? '#B9B6AC' : GREY;
  const x = (96 - L) / 2;
  const mid = 24;
  const neck = Math.min(D, 22);
  const ribs = (from: number, to: number, d: number) =>
    Array.from({ length: Math.max(2, Math.floor((to - from) / 2.2)) }, (_, i) => <path key={`${from}-${i}`} d={`M${from + i * 2.2} ${mid - d / 2 + 1.5}v${d - 3}`} stroke={rib} strokeWidth="1" />);
  const front = x + L * 0.62;
  return (
    <svg className="gear-drawing" width={width} height={width / 2} viewBox="0 0 96 48" aria-hidden="true">
      <rect x={x - 3} y={mid - 9} width="4" height="18" fill={SILVER} />
      <path d={`M${x} ${mid - neck / 2}H${x + L * 0.34}L${front} ${mid - D / 2}H${x + L}V${mid + D / 2}H${front}L${x + L * 0.34} ${mid + neck / 2}H${x}Z`} fill={barrel} />
      {ribs(x + 4, x + L * 0.3, neck)}
      {zoom && ribs(front + 2, x + L - 8, D)}
      <rect x={x + L - 5} y={mid - D / 2} width="2" height={D} fill={ACCENT[brand ?? ''] ?? rib} />
      <path d={`M${x + L} ${mid - D / 2 + 2}q4 ${D / 2 - 2} 0 ${D - 4}z`} fill={GLASS} />
    </svg>
  );
}

/** Sensor sizes to scale, for the filter. */
export function SensorGlyph({ format }: { format: SensorFormat }) {
  const [w, h] = SENSOR_MM[format].map((v) => v * 0.45) as [number, number];
  return (
    <svg width="20" height="15" viewBox="0 0 20 15" aria-hidden="true">
      <rect x={(20 - w) / 2} y={(15 - h) / 2} width={w} height={h} fill="currentColor" />
    </svg>
  );
}
