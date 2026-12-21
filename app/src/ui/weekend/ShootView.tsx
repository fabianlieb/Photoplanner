// Shoot plan: why, conditions, light timeline with sun direction, kit from your gear, starting settings,
// schedule, choose plan and navigation.

import { useEffect, useState } from 'react';
import type { WeekendPlan } from '../../data/db';
import { getDb } from '../../data/db';
import { choose, findSuggestion, getCurrentPlan, setPacked } from '../../data/planner';
import { getGear, getProfile, listSpots } from '../../data/repositories';
import { staysHome } from '../../engine/gear';
import type { Accessory, DayWindows, Gear, KitItem, Profile, Shoot, Spot, Suggestion } from '../../engine/types';
import { coreWindow } from '../../engine/milkyWay';
import { rainbowChances, rainStop, type RainbowChance, type RainStop } from '../../engine/rainbow';
import { loadNowcast } from '../../data/nowcast';
import { computeDayWindows } from '../../engine/windows';
import { t, tx, useLanguage } from '../../i18n';
import { Notice, PageHead, RatingBadge, Section, showToast } from '../components';
import { compassDir, dayName, dayShort, fmtTime, genreName, modeName, rating, shootName, shortDate, spotNote, suggestionTitle, windowName } from '../format';
import { googleMapsUrl, swisstopoUrl } from '../geo';
import { goBack, navigate } from '../router';
import { CameraDrawing, LensDrawing } from '../gear/GearDrawing';
import { ACCESSORY_ICON, MiniIcon } from '../miniIcons';
import { SpotPicture } from '../scene/SpotPicture';
import { ShareButton } from './ShareButton';
import { cardReasons, pictureShoots } from './SuggestionCard';
import { CalendarButton } from './CalendarButton';
import { TransitSection, transitTimes, useTransitConnections } from './TransitSection';
import { SpotShots } from '../spots/SpotShots';
import { FactChips } from '../FactChips';

/** Placeholder while loading (the transit hook must always run). */
const EMPTY_SUGGESTION: Suggestion = {
  id: '',
  kind: 'single',
  shoots: [],
  score: 0,
  conditionScore: 0,
  isNew: false,
  travel: { minutes: 0, estimated: true, mode: 'car', source: 'estimate' },
  departure: 0,
  returnHome: 0,
  schedule: [],
};

interface Data {
  plan?: WeekendPlan;
  s?: Suggestion;
  spots: Map<string, Spot>;
  gear: Gear;
  profile: Profile;
}

export function ShootView({ id }: { id: string }) {
  useLanguage();
  const [d, setD] = useState<Data>();
  const transit = useTransitConnections(d?.s ?? EMPTY_SUGGESTION);

  useEffect(() => {
    const db = getDb();
    void Promise.all([getCurrentPlan(db), listSpots(db), getGear(db), getProfile(db)]).then(([plan, spots, gear, profile]) => {
      setD({ plan, s: findSuggestion(plan, id), spots: new Map(spots.map((sp) => [sp.id, sp])), gear, profile });
    });
  }, [id]);

  if (!d) return null;
  const { plan, s } = d;
  const back = (
    <button type="button" className="back-link" onClick={() => goBack('weekend')}>
      ‹ {t('weekend.title')}
    </button>
  );
  if (!plan || !s) {
    return (
      <>
        {back}
        <Notice>{t('shoot.notFound')}</Notice>
      </>
    );
  }

  const first = s.shoots[0] as Shoot;
  const firstSpot = d.spots.get(first.spotId);
  const isChosen = plan.chosen?.id === s.id;
  const packed = new Set(plan.packed?.[s.id] ?? []);
  const togglePacked = (key: string) => {
    const next = new Set(packed);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    void setPacked(getDb(), plan.weekend, s.id, [...next]).then(() => setD({ ...d, plan: { ...plan, packed: { ...plan.packed, [s.id]: [...next] } } }));
  };
  const toggleChosen = () => {
    void choose(getDb(), plan.weekend, isChosen ? undefined : s).then(() => {
      const { chosen: _drop, ...rest } = plan;
      setD({ ...d, plan: isChosen ? rest : { ...plan, chosen: s } });
      showToast(t(isChosen ? 'common.saved' : 'shoot.chosen'));
    });
  };

  const overlineText =
    s.kind === 'twoDay'
      ? `${t('weekend.twoDays')} · ${s.shoots.map((sh) => `${dayShort(sh.day)} ${windowName(sh.window, true)}`).join(' + ')}`
      : `${genreName(first.genre)} · ${dayName(first.day)} ${shortDate(first.date)} · ${windowName(first.window)}`;
  const travel = t(s.travel.estimated ? 'shoot.travelEstimated' : 'shoot.travel', { min: s.travel.minutes, mode: modeName(s.travel.mode) });
  const lead = [firstSpot?.region, travel, firstSpot && firstSpot.walkMinutes > 0 ? t('shoot.walk', { min: firstSpot.walkMinutes }) : undefined].filter(Boolean).join(' · ');
  const navTarget = firstSpot ? (firstSpot.parking ?? firstSpot.point) : undefined;
  // By train: leave and back home follow the actual connections.
  const byTrain = transitTimes(s, transit.data);

  const schedule = (
    <>
      <TransitSection s={s} data={transit.data} loading={transit.loading} />

      <Section title={t('shoot.schedule')}>
        <ol className="schedule">
          {s.schedule.map((item, i) => (
            <li key={i}>
              <strong className="sched-time">
                {s.kind === 'twoDay' && item.day ? `${dayShort(item.day)} ` : ''}
                {fmtTime((item.kind === 'leave' ? byTrain.leave : item.kind === 'home' ? byTrain.home : undefined) ?? item.time)}
              </strong>
              <span>{tx(item.text)}</span>
            </li>
          ))}
        </ol>
      </Section>
    </>
  );

  return (
    <>
      {back}
      <SpotPicture shoots={pictureShoots(s)} spots={d.spots} className="hero hero-page">
        <span className="hero-chip hero-rating">
          <RatingBadge rating={rating(s.conditionScore)} />
        </span>
      </SpotPicture>
      <PageHead overline={overlineText} title={suggestionTitle(s)} lead={lead} />
      <div className="plan-actions">
        <button type="button" className={isChosen ? 'btn grow btn-chosen' : 'btn btn-primary grow'} aria-pressed={isChosen} onClick={toggleChosen}>
          {isChosen ? t('shoot.chosen') : t('shoot.choose')}
        </button>
        <CalendarButton s={s} spot={firstSpot} {...(byTrain.leave !== undefined ? { leave: byTrain.leave } : {})} {...(byTrain.home !== undefined ? { home: byTrain.home } : {})} />
        <ShareButton s={s} spots={d.spots} at={plan.weather?.fetchedAt ?? plan.createdAt} />
        {navTarget && (
          <a className="btn btn-icon" href={googleMapsUrl(navTarget, s.travel.mode)} target="_blank" rel="noreferrer" aria-label={t('shoot.navigation')} title={t('shoot.navigation')}>
            <MiniIcon name="navigate" size={20} />
          </a>
        )}
      </div>

      {s.shoots.map((sh, i) => {
        const spot = d.spots.get(sh.spotId);
        const dw = spot ? computeDayWindows(sh.date, spot.point, d.profile.nightUntil) : undefined;
        return (
          <div key={`${sh.spotId}-${sh.date}-${sh.window}`} className="stack">
            {s.kind === 'twoDay' && (
              <span className="overline">
                {t('shoot.part', { n: i + 1 })} · {genreName(sh.genre)} · {dayName(sh.day)} · {windowName(sh.window)} · {shootName(sh)}
              </span>
            )}
            <p className="why">{cardReasons(sh, 3).map(tx).join(' ')}</p>
            <FactChips facts={sh.conditions.facts} genre={sh.genre} large />
            {dw && <LightSection shoot={sh} dw={dw} />}
            {dw && spot && sh.genre === 'astro' && <MilkyWaySection shoot={sh} dw={dw} spot={spot} />}
            {dw && spot && (sh.genre === 'landscape' || sh.genre === 'street') && sh.window !== 'night' && <RainMoments shoot={sh} dw={dw} spot={spot} />}
            {i === s.shoots.length - 1 && schedule}
            <KitSection shoot={sh} gear={d.gear} packed={packed} onToggle={togglePacked} />
            {sh.settings.length > 0 && (
              <Section title={t('shoot.settings')}>
                {sh.settings.map((st, j) => (
                  <span key={j} className="setting-line">
                    {st.focal} mm · f/{st.aperture} · ISO {st.iso} · {st.shutter === 'bracket' ? tx({ key: 'set.bracket' }) : st.shutter === 'auto' ? 'auto' : st.shutter}
                    {st.extra && st.shutter !== 'bracket' ? <span className="muted"> · {tx(st.extra)}</span> : null}
                  </span>
                ))}
              </Section>
            )}
            {spot && (
              <Section title={t('shoot.aboutSpot')}>
                {spotNote(spot) && <span className="small">{spotNote(spot)}</span>}
                <div className="row-wrap">
                  <a className="btn" href={swisstopoUrl(spot.point)} target="_blank" rel="noreferrer">
                    <MiniIcon name="map" size={18} /> swisstopo
                  </a>
                  <button type="button" className="btn" onClick={() => navigate('spot', { id: spot.id })}>
                    <MiniIcon name="pin" size={18} /> {t('shoot.openSpot')}
                  </button>
                </div>
              </Section>
            )}
            {spot && <SpotShots spot={spot} onChange={(next) => setD({ ...d, spots: new Map(d.spots).set(next.id, next) })} />}
          </div>
        );
      })}

    </>
  );
}

// ---------------------------------------------------------------------------

interface Seg {
  from: number;
  to: number;
  cls: string;
}

function lightParts(dw: DayWindows, shoot: Shoot): { segs: Seg[]; events: { time: number; label: string }[] } {
  const a = dw.astro;
  const w = dw.windows[shoot.window];
  switch (shoot.window) {
    case 'sunrise':
      return {
        segs: [
          { from: a.blueMorning.start, to: a.blueMorning.end, cls: 'seg-blue' },
          { from: a.goldenMorning.start, to: a.goldenMorning.end, cls: 'seg-gold' },
        ],
        events: [
          { time: a.blueMorning.start, label: t('light.blueStart') },
          { time: a.sunrise, label: t('light.sunrise') },
          { time: a.goldenMorning.end, label: t('light.goldenEnd') },
        ],
      };
    case 'sunset':
      return {
        segs: [
          { from: a.goldenEvening.start, to: a.goldenEvening.end, cls: 'seg-gold' },
          { from: a.blueEvening.start, to: a.blueEvening.end, cls: 'seg-blue' },
        ],
        events: [
          { time: a.goldenEvening.start, label: t('light.goldenStart') },
          { time: a.sunset, label: t('light.sunset') },
          { time: a.blueEvening.end, label: t('light.blueEnd') },
        ],
      };
    case 'night': {
      const dark = a.darkStart !== undefined && a.darkStart > w.start && a.darkStart < w.end ? a.darkStart : undefined;
      const events = [{ time: w.start, label: t('light.blueEnd') }];
      if (dark !== undefined) events.push({ time: dark, label: t('light.dark') });
      if (a.moonset !== undefined && a.moonset > w.start && a.moonset < w.end) events.push({ time: a.moonset, label: t('light.moonset') });
      if (a.moonrise !== undefined && a.moonrise > w.start && a.moonrise < w.end) events.push({ time: a.moonrise, label: t('light.moonrise') });
      return {
        segs: dark !== undefined ? [{ from: w.start, to: dark, cls: 'seg-dusk' }, { from: dark, to: w.end, cls: 'seg-night' }] : [{ from: w.start, to: w.end, cls: 'seg-dusk' }],
        events: events.sort((x, y) => x.time - y.time).slice(0, 3),
      };
    }
    default:
      return {
        segs: [{ from: w.start, to: w.end, cls: 'seg-day' }],
        events: [
          { time: shoot.onSpot.start, label: t('s.atSpot') },
          { time: shoot.onSpot.end, label: t('s.done') },
        ],
      };
  }
}

function LightSection({ shoot, dw }: { shoot: Shoot; dw: DayWindows }) {
  const { segs, events } = lightParts(dw, shoot);
  const from = Math.min(...segs.map((x) => x.from));
  const to = Math.max(...segs.map((x) => x.to));
  const span = Math.max(1, to - from);
  const az = shoot.sunAzimuth;
  return (
    <Section title={t('shoot.light')}>
      <div className="light-bar" aria-hidden="true">
        {segs.map((sg, i) => (
          <span key={i} className={sg.cls} style={{ width: `${((sg.to - sg.from) / span) * 100}%` }} />
        ))}
      </div>
      <div className="light-events">
        {events.map((e) => (
          <span key={e.label}>
            <strong>{fmtTime(e.time)}</strong>
            <br />
            {e.label}
          </span>
        ))}
      </div>
      {az !== undefined && (
        <div className="compass-row">
          <svg width="72" height="72" viewBox="0 0 88 88" role="img" aria-label={`${az}°`}>
            <circle cx="44" cy="44" r="38" fill="none" stroke="currentColor" />
            <text x="44" y="16" fontSize="10" textAnchor="middle" fill="currentColor">
              {t('compass.n')}
            </text>
            <line x1="44" y1="44" x2={44 + 34 * Math.sin((az * Math.PI) / 180)} y2={44 - 34 * Math.cos((az * Math.PI) / 180)} stroke="#d52b1e" strokeWidth="2" />
            <circle cx={44 + 34 * Math.sin((az * Math.PI) / 180)} cy={44 - 34 * Math.cos((az * Math.PI) / 180)} r="4" fill="#d52b1e" />
          </svg>
          <span className="small">{t('shoot.sunDirection', { deg: az, dir: compassDir(az), event: t(shoot.window === 'sunrise' ? 'light.sunrise' : 'light.sunset') })}</span>
        </div>
      )}
    </Section>
  );
}

/** Small compass with a red line towards `az` (degrees from north). */
function Compass({ az, label }: { az: number; label: string }) {
  const x = 44 + 34 * Math.sin((az * Math.PI) / 180);
  const y = 44 - 34 * Math.cos((az * Math.PI) / 180);
  return (
    <svg width="72" height="72" viewBox="0 0 88 88" role="img" aria-label={label}>
      <circle cx="44" cy="44" r="38" fill="none" stroke="currentColor" />
      <text x="44" y="16" fontSize="10" textAnchor="middle" fill="currentColor">
        {t('compass.n')}
      </text>
      <line x1="44" y1="44" x2={x} y2={y} stroke="#d52b1e" strokeWidth="2" />
      <circle cx={x} cy={y} r="4" fill="#d52b1e" />
    </svg>
  );
}

function MilkyWaySection({ shoot, dw, spot }: { shoot: Shoot; dw: DayWindows; spot: Spot }) {
  const w = dw.windows.night;
  const dark = { start: Math.max(w.start, dw.astro.darkStart ?? w.start), end: Math.min(w.end, dw.astro.darkEnd ?? w.end) };
  const core = dark.end > dark.start ? coreWindow(shoot.date, spot.point, dark) : undefined;
  return (
    <Section title={t('mw.title')}>
      {core ? (
        <div className="compass-row">
          <Compass az={core.maxAz} label={`${core.maxAz}°`} />
          <span className="small">
            {t('mw.up', { from: fmtTime(core.start), to: fmtTime(core.end), alt: core.maxAlt, at: fmtTime(core.maxAt), deg: core.maxAz, dir: compassDir(core.maxAz) })}
            <br />
            <span className="muted">{t('mw.path', { from: compassDir(core.azStart), to: compassDir(core.azEnd) })}</span>
          </span>
        </div>
      ) : (
        <span className="small muted">{t('mw.notUp')}</span>
      )}
    </Section>
  );
}

/** Rainbow and rain stop from the 15-minute forecast (about 48 h ahead); the hourly reasons cover later days. */
function RainMoments({ shoot, dw, spot }: { shoot: Shoot; dw: DayWindows; spot: Spot }) {
  const [r, setR] = useState<{ bow?: RainbowChance; stop?: RainStop; covered: boolean }>();
  const w = dw.windows[shoot.window];
  useEffect(() => {
    let live = true;
    loadNowcast(spot.point)
      .then((data) => {
        const steps = data[shoot.date] ?? [];
        const covered = steps.some((s) => s.start <= w.start) && steps.some((s) => s.start + s.length >= w.end);
        const bow = covered ? rainbowChances(steps, shoot.date, spot.point, w)[0] : undefined;
        const stop = covered ? rainStop(steps, w) : undefined;
        if (live) setR({ covered, ...(bow ? { bow } : {}), ...(stop ? { stop } : {}) });
      })
      .catch(() => live && setR({ covered: false }));
    return () => {
      live = false;
    };
  }, [shoot.date, w.start, w.end, spot.point.lat, spot.point.lon]); // eslint-disable-line react-hooks/exhaustive-deps
  const hourlyHint = shoot.conditions.reasons.some((x) => ['r.rainbow', 'r.clearing', 'r.rainStops'].includes(x.key));
  if (!r || (!r.bow && !r.stop && !(hourlyHint && r.covered))) return null;
  return (
    <Section title={t('rain.title')} aside={t('rain.source')}>
      {r.bow && (
        <div className="compass-row">
          <Compass az={r.bow.direction} label={`${r.bow.direction}°`} />
          <span className="small">{t('rain.bow', { from: fmtTime(r.bow.start), to: fmtTime(r.bow.end), sun: r.bow.sunAlt, deg: r.bow.direction, dir: compassDir(r.bow.direction) })}</span>
        </div>
      )}
      {r.stop && <span className="small">{t(r.stop.sunAfter ? 'rain.stopSun' : 'rain.stop', { time: fmtTime(r.stop.at) })}</span>}
      {!r.bow && !r.stop && <span className="small muted">{t('rain.gone')}</span>}
    </Section>
  );
}

/** Drawing of the camera or lens, symbol of the accessory. */
function KitPicture({ item, gear }: { item: KitItem; gear: Gear }) {
  if (item.kind === 'accessory') {
    const icon = ACCESSORY_ICON[item.ref as Accessory];
    return icon ? <MiniIcon name={icon} size={24} /> : null;
  }
  const body = item.kind === 'body' ? gear.bodies.find((b) => b.id === item.ref) : undefined;
  if (body) return <CameraDrawing body={body} width={48} />;
  const lens = gear.lenses.find((l) => l.id === item.ref);
  return lens ? <LensDrawing lens={lens} width={56} /> : null;
}

function KitSection({ shoot, gear, packed, onToggle }: { shoot: Shoot; gear: Gear; packed: Set<string>; onToggle: (key: string) => void }) {
  if (shoot.kit.length === 0) {
    return (
      <Section title={t('shoot.kit')}>
        <span className="small muted">{t('shoot.noGearKit')}</span>
      </Section>
    );
  }
  const home = staysHome(gear, shoot.kit);
  return (
    <Section title={t('shoot.kit')} aside={t('shoot.kitHint')}>
      <div className="pack-list">
        {shoot.kit.map((k) => {
          const key = `${shoot.date}|${k.kind}|${k.ref}`;
          return (
            <label key={key} className="check kit-item">
              <input type="checkbox" checked={packed.has(key)} onChange={() => onToggle(key)} />
              <span className="kit-picture">
                <KitPicture item={k} gear={gear} />
              </span>
              <span>
                <strong>{k.kind === 'accessory' ? t(`acc.${k.ref}`) : k.name}</strong>
                {k.why && <span className="muted"> · {tx(k.why)}</span>}
              </span>
            </label>
          );
        })}
      </div>
      {home.length > 0 && <span className="small muted">{t('shoot.staysHome', { items: home.join(', ') })}</span>}
    </Section>
  );
}
