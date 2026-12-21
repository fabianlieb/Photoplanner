// Drawn picture of a shoot: flat shapes in the Swiss palette, no gradients (like the Weekendplanner's cards). Sky,
// clouds, fog sea, rain, moon and Milky Way come from the forecast, so the picture says what to expect.
// Decorative: everything it shows is also in the card's text.

import type { ReactNode } from 'react';
import type { Scene } from './scene';

const W = 360;
const H = 144;
const HORIZON = 96;

const RED = '#D52B1E';
const SNOW = '#F4F7F9';
const INK = '#111111';
const LIGHT = '#F6C667';

interface Palette {
  /** Bands from the top down to the horizon. */
  sky: string[];
  far: string;
  near: string;
  cap: string;
  water: string;
  cloud: string;
  fog: [string, string];
  dark: boolean;
}

const CLEAR: Record<Scene['window'], Palette> = {
  sunrise: { sky: ['#5C7BA6', '#93AECB', '#E9D3C3', '#F2B98A'], far: '#7E8FA8', near: '#2F3B45', cap: '#FBE3D2', water: '#C9B7B4', cloud: '#F9E4D6', fog: ['#FBEFE6', '#EBDDD6'], dark: false },
  day: { sky: ['#BCD3E5', '#CDDFEB', '#DEE9F1'], far: '#8FA4B6', near: '#35463D', cap: SNOW, water: '#9CC3DA', cloud: '#FFFFFF', fog: ['#FFFFFF', '#E7EDF1'], dark: false },
  sunset: { sky: ['#3E4F7C', '#8B7CA3', '#DD9A86', '#F3B27C'], far: '#6B6C8C', near: '#262B3A', cap: '#F6C9AE', water: '#A98A97', cloud: '#F0C3AC', fog: ['#F6DDCF', '#DFC2BC'], dark: false },
  night: { sky: ['#0E1A3A', '#14244C', '#1C3160'], far: '#27395F', near: '#080F22', cap: '#5A6D94', water: '#182A54', cloud: '#2C3F6B', fog: ['#4A5E8A', '#3A4D78'], dark: true },
};
const GREY: Record<Scene['window'], Palette> = {
  sunrise: { ...CLEAR.sunrise, sky: ['#8292A5', '#A5B0BC', '#C9C8C6', '#D9CCC1'], far: '#8794A3', cloud: '#E4E4E2', water: '#B4B9BD', cap: '#E8EAEB' },
  day: { ...CLEAR.day, sky: ['#B9C2C9', '#C8CFD4', '#D7DCDF'], far: '#92A0AB', cloud: '#EDEFF0', water: '#A9B8C1' },
  sunset: { ...CLEAR.sunset, sky: ['#5C667E', '#878AA0', '#B3A5A8', '#C9B2A5'], far: '#6F7488', cloud: '#CFC6C6', water: '#96929F', cap: '#D9D2D1' },
  night: { ...CLEAR.night, sky: ['#1A2338', '#222D47', '#2C3954'], cloud: '#3A4763' },
};

/** Small deterministic random numbers (the picture must not change on every render). */
function random(seed: number): () => number {
  let a = seed || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const Cloud = ({ x, y, s, fill }: { x: number; y: number; s: number; fill: string }) => (
  <path transform={`translate(${x} ${y}) scale(${s})`} fill={fill} d="M0 14a9 9 0 0 1 3-17.5a14 14 0 0 1 26-5a11 11 0 0 1 17 6a8.5 8.5 0 0 1 3 16.5z" />
);

/** Photographer behind a camera on a tripod, feet at (x, y), looking left (from the Weekendplanner). */
function Photographer({ x, y, ink = INK }: { x: number; y: number; ink?: string }) {
  const line = { fill: 'none', stroke: ink, strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <g>
      <path d={`M${x - 14} ${y - 16}L${x - 19} ${y}M${x - 14} ${y - 16}V${y}M${x - 14} ${y - 16}L${x - 9} ${y}`} {...line} strokeWidth="1.6" />
      <rect x={x - 19} y={y - 22} width="10" height="7" fill={ink} />
      <path d={`M${x} ${y - 15}L${x - 3} ${y}M${x} ${y - 15}L${x + 4} ${y}`} {...line} />
      <path d={`M${x} ${y - 27}V${y - 15}`} {...line} stroke={RED} strokeWidth="5" />
      <circle cx={x - 1} cy={y - 32} r="3.4" fill={ink} />
      <path d={`M${x} ${y - 24}L${x - 9} ${y - 19}`} {...line} strokeWidth="1.6" />
    </g>
  );
}

function Animal({ x, y, fill, deer }: { x: number; y: number; fill: string; deer: boolean }) {
  const horn = { fill: 'none', stroke: fill, strokeWidth: 2.4, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <g transform={`translate(${x} ${y})`} fill={fill}>
      <path d="M-15-20q12-5 24-2l7-9 6 2 5 5-1 3-6 0-5 8-2 6v7h-2.6l-1-9q-9 2-15 0l-2 9h-2.6l0-9-3 2-1 7h-2.6z" />
      {deer ? <path d="M18-30q-6-6-4-16M14.5-39l-5-3M19-30q2-8 8-14M23.5-38l6 1" {...horn} strokeWidth="1.8" /> : <path d="M18-30q-3-14-15-15M20-30q0-16-12-20" {...horn} />}
    </g>
  );
}

function skyline(r: () => number): { x: number; w: number; h: number }[] {
  const out: { x: number; w: number; h: number }[] = [];
  let x = -6;
  while (x < W) {
    const w = 20 + r() * 26;
    out.push({ x, w, h: 22 + r() * 34 });
    x += w;
  }
  return out;
}

export function LightScene({ scene }: { scene: Scene }) {
  const p = (scene.clouds === 3 ? GREY : CLEAR)[scene.window];
  const r = random(scene.seed);
  const dx = Math.round(r() * 60 - 30);
  const lift = Math.round(r() * 14);
  const band = HORIZON / p.sky.length;
  const lit = scene.window === 'night' || scene.window === 'sunset';
  const evening = scene.window === 'sunset';

  const peaks = `M0 ${84 - lift / 2}L${54 + dx} ${56 + lift}L${92 + dx} 76L${168 + dx} ${24 + lift}L${226 + dx} 70L${272 + dx} ${46 + lift / 2}L${W} 82V${H}H0Z`;
  const cap = `M${168 + dx} ${24 + lift}l22 ${17}l-11 1l-9 7l-8-6l-15 4z`;
  const mountains = (
    <>
      <path d={peaks} fill={p.far} />
      <path d={cap} fill={p.cap} />
    </>
  );
  // Low sun in a saddle of the mountains; with a rainbow it is behind the viewer.
  const sunAt = scene.window === 'day' ? { x: 286 + dx / 2, y: 30 } : evening ? { x: 100 + dx, y: 62 + lift / 2 } : { x: 230 + dx, y: 58 + lift / 2 };
  const sun = scene.window !== 'night' && scene.clouds < 3 && !scene.rainbow && <circle cx={sunAt.x} cy={sunAt.y} r="12" fill={RED} />;

  let ground: ReactNode;
  switch (scene.motif) {
    case 'fogSea':
      ground = (
        <>
          {mountains}
          <path d={`M0 78q18-8 38-1t42-1 44 2 40-3 46 2 42-2 50 2 58-1V${H}H0Z`} fill={p.fog[0]} />
          <path d={`M0 94q26-7 54 0t60 0 62 1 58-2 64 1 62-1V${H}H0Z`} fill={p.fog[1]} />
          <path d={`M206 ${H}q20-26 58-30q46-4 96-14V${H}Z`} fill={p.near} />
          <Photographer x={298} y={111} />
        </>
      );
      break;
    case 'lake':
      ground = (
        <>
          {mountains}
          <rect y={HORIZON} width={W} height={H - HORIZON} fill={p.water} />
          <path d={`M${104 + dx} ${HORIZON}L${168 + dx} ${H - 4 - lift}L${230 + dx} ${HORIZON}Z`} fill={p.far} opacity="0.55" />
          <path d={`M${20 + dx} 112h44M${240 + dx} 120h52M${70 + dx} 130h30`} stroke={p.cap} strokeWidth="1.6" opacity="0.7" />
          <path d={`M0 ${H - 14}q80-9 170 3t190-8V${H}H0Z`} fill={p.near} />
          <Photographer x={296} y={132} ink={p.dark ? '#050A18' : INK} />
        </>
      );
      break;
    case 'waterfall':
      ground = (
        <>
          <path d={`M0 20L70 12L128 30V${H}H0Z`} fill={p.far} />
          <path d={`M176 30L238 8L${W} 26V${H}H176Z`} fill={p.far} />
          <path d={`M128 30H176V${H}H128Z`} fill={p.near} opacity="0.55" />
          <path d="M138 30h28l5 88h-38z" fill={SNOW} />
          <path d="M147 34v76M157 34v76" stroke={p.water} strokeWidth="1.6" />
          <path d={`M0 118q90-12 180-4t180-4V${H}H0Z`} fill={p.water} />
          <path d={`M206 ${H}q70-26 154-22V${H}Z`} fill={p.near} />
          <Photographer x={300} y={126} />
        </>
      );
      break;
    case 'ibex':
    case 'deer':
      ground = (
        <>
          {mountains}
          <path d={`M0 118q60-26 130-20t112-6q60-10 118 6V${H}H0Z`} fill={p.near} />
          <Animal x={230} y={94} fill={p.dark ? '#050A18' : INK} deer={scene.motif === 'deer'} />
        </>
      );
      break;
    case 'birds':
      ground = (
        <>
          <path d={`M0 ${HORIZON - 8}q80-10 170-4t190-5V${H}H0Z`} fill={p.far} />
          <rect y={HORIZON} width={W} height={H - HORIZON} fill={p.water} />
          <path d={`M30 112h60M220 118h70M120 128h50`} stroke={p.cap} strokeWidth="1.6" opacity="0.7" />
          <path d="M150 40q9-7 14 2q6-9 15-3M196 28q8-6 12 2q5-8 13-3M116 62q7-5 10 1q5-6 11-2" fill="none" stroke={p.dark ? SNOW : INK} strokeWidth="2" strokeLinecap="round" />
          {Array.from({ length: 13 }, (_, i) => {
            const x = 262 + i * 8;
            const h = 34 + ((i * 7) % 5) * 7;
            return (
              <g key={i} stroke={p.near} strokeWidth="2" strokeLinecap="round">
                <path d={`M${x} ${H}q${(i % 3) - 1}-${h / 2} ${((i * 5) % 7) - 3}-${h}`} fill="none" />
                {i % 2 === 0 && <path d={`M${x + ((i * 5) % 7) - 3} ${H - h}v-9`} strokeWidth="4" />}
              </g>
            );
          })}
        </>
      );
      break;
    case 'city':
    case 'bridge': {
      const houses = skyline(r);
      const base = scene.motif === 'bridge' ? HORIZON : 112;
      const tower = 176 + dx;
      ground = (
        <>
          {houses.map((b, i) => (
            <path key={i} d={`M${b.x} ${base}v-${b.h}l${b.w / 2}-${i % 3 === 0 ? 11 : 6}l${b.w / 2} ${i % 3 === 0 ? 11 : 6}v${b.h}z`} fill={i % 2 ? p.far : p.near} opacity={i % 2 ? 1 : 0.92} />
          ))}
          <path d={`M${tower} ${base}V34h3l9-17 9 17h3V${base}Z`} fill={p.near} />
          <circle cx={tower + 12} cy="47" r="7" fill={lit ? LIGHT : SNOW} />
          <circle cx={tower + 12} cy="47" r="2.6" fill={p.near} />
          {houses.map((b, i) =>
            [0, 1].map((k) =>
              r() > 0.35 ? <rect key={`${i}-${k}`} x={b.x + 6 + k * (b.w / 2 - 2)} y={base - b.h + 8 + ((i + k) % 2) * 12} width="4" height="6" fill={lit || scene.window === 'sunrise' ? LIGHT : SNOW} opacity={lit ? 1 : 0.6} /> : null,
            ),
          )}
          <rect y={base} width={W} height={H - base} fill={scene.motif === 'bridge' ? p.water : scene.rain || scene.snow ? '#4B5563' : '#6B737C'} />
          {(scene.rain || lit) && houses.filter((_, i) => i % 2 === 0).map((b, i) => <rect key={i} x={b.x + 7} y={base + 3} width="4" height={16 + ((i * 7) % 12)} fill={LIGHT} opacity="0.45" />)}
          {scene.motif === 'bridge' && (
            <>
              <path fillRule="evenodd" d={`M0 98q180-22 360 0v24H0ZM18 122a26 20 0 0 1 52 0zM98 122a28 23 0 0 1 56 0zM206 122a28 23 0 0 1 56 0zM290 122a26 20 0 0 1 52 0z`} fill={p.near} />
              <path d="M30 132h50M150 136h64M270 130h46" stroke={p.cap} strokeWidth="1.6" opacity="0.6" />
            </>
          )}
        </>
      );
      break;
    }
    case 'stars':
      ground = (
        <>
          <path d={`M0 104L60 88L112 100L184 76L246 98L306 84L${W} 100V${H}H0Z`} fill={p.far} />
          <path d={`M0 126q90-20 190-10t170-14V${H}H0Z`} fill={p.near} />
          <Photographer x={292} y={112} ink="#050A18" />
        </>
      );
      break;
    default:
      ground = (
        <>
          {mountains}
          <path d={`M0 112L70 ${96 + lift / 2}L150 108L236 ${92 + lift / 2}L${W} 106V${H}H0Z`} fill={p.dark ? p.near : scene.snow ? SNOW : p.near} opacity="0.95" />
          <Photographer x={250} y={98 + lift / 2} />
        </>
      );
  }

  const stars = scene.window === 'night' && scene.clouds < 3 ? (scene.motif === 'stars' ? 46 : 18) - scene.clouds * 8 : 0;
  return (
    <svg className="light-scene" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {p.sky.map((c, i) => (
        <rect key={i} y={i * band} width={W} height={H - i * band} fill={c} />
      ))}
      {scene.milkyWay && scene.clouds < 3 && (
        <>
          <path d="M84 100L196 0h54L132 100Z" fill="#33487A" />
          <path d="M104 100L212 0h20L120 100Z" fill="#5A6FA3" />
        </>
      )}
      {scene.aurora && (
        <>
          <path d="M0 74q60-14 120-4t120-8 120 4V30q-60 14-120 6T120 40 0 34Z" fill="#4FA982" opacity="0.75" />
          <path d="M0 40q60 8 120 6t120-6 120-2V18q-60 10-120 6T120 26 0 20Z" fill="#B0527E" opacity="0.6" />
        </>
      )}
      {Array.from({ length: Math.max(0, stars) }, (_, i) => (
        <circle key={i} cx={r() * W} cy={r() * 84} r={i % 9 === 0 ? 1.6 : 0.9} fill={SNOW} />
      ))}
      {scene.moon !== undefined && scene.moon > 0.03 && (
        <g transform="translate(300 28)">
          <circle r="11" fill="#F1EBDD" />
          {scene.moon < 0.97 && <circle cx={-22 * scene.moon} r="11.5" fill={p.sky[0]} />}
        </g>
      )}
      {sun}
      {Array.from({ length: scene.clouds === 3 ? 5 : scene.clouds }, (_, i) => (
        <Cloud key={i} x={18 + ((i * 97 + dx + 30) % 300)} y={18 + ((i * 17) % 30)} s={0.9 + ((i * 3) % 4) / 8} fill={p.cloud} />
      ))}
      {scene.rainbow &&
        [RED, '#E9A15B', '#F2D06B', '#6FA77B', '#5C7BA6'].map((c, i) => <circle key={c} cx={196 + dx} cy="118" r={104 - i * 5} fill="none" stroke={c} strokeWidth="5" />)}
      {ground}
      {scene.rain && Array.from({ length: 26 }, (_, i) => <path key={i} d={`M${(i * 53) % W} ${(i * 31) % 118}l-3 9`} stroke={p.dark ? '#8FA4C8' : '#FFFFFF'} strokeWidth="1.5" opacity="0.8" />)}
      {scene.snow && Array.from({ length: 34 }, (_, i) => <circle key={i} cx={(i * 53) % W} cy={(i * 37) % 132} r="1.700" fill="#FFFFFF" />)}
    </svg>
  );
}
