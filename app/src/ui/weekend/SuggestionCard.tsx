// A suggestion as a card in the Weekendplanner's style («picture on top»): picture with day and rating, genre symbol
// and short title, three key figures, weather as symbols, reasons and the kit. Plan B is a compact row.

import type { Genre, Shoot, Spot, Suggestion } from '../../engine/types';
import { t, tx } from '../../i18n';
import { RatingBadge } from '../components';
import { FactChips } from '../FactChips';
import { dayShort, durationShort, fmtTime, genreName, rating, shortDate, suggestionTitle, windowName } from '../format';
import { GenreIcon } from '../icons';
import { MiniIcon, WINDOW_ICON } from '../miniIcons';
import { navigate } from '../router';
import { SpotPicture, type PictureShoot } from '../scene/SpotPicture';

interface Stat {
  value: string;
  label: string;
}

export const pictureShoots = (s: Pick<Suggestion, 'shoots'>): PictureShoot[] =>
  s.shoots.map((sh) => ({ spotId: sh.spotId, genre: sh.genre, window: sh.window, facts: sh.conditions.facts, reasons: sh.conditions.reasons }));

/** Light event (or arrival at the spot by day), travel, back home / overnight. */
export function cardStats(s: Suggestion): Stat[] {
  const first = s.shoots[0];
  const out: Stat[] = [];
  const firstDay = s.schedule.filter((i) => !i.day || i.day === first?.day);
  const event = firstDay.find((i) => i.kind === 'event');
  const spot = firstDay.find((i) => i.kind === 'spot');
  if (event) out.push({ value: fmtTime(event.time), label: t(event.text.key.replace('s.event.', 'kf.')) });
  else if (spot) out.push({ value: fmtTime(spot.time), label: t('kf.onSpot') });
  out.push({ value: `${s.travel.estimated ? '~' : ''}${durationShort(s.travel.minutes)}`, label: t(s.travel.mode === 'transit' ? 'kf.transit' : 'kf.car') });
  out.push(s.kind === 'twoDay' ? { value: t('kf.twoDays'), label: t('kf.overnight') } : { value: fmtTime(s.returnHome), label: t('kf.home') });
  return out;
}

export function StatRow({ stats }: { stats: readonly Stat[] }) {
  return (
    <span className="kf-row">
      {stats.map((st) => (
        <span key={st.label} className="kf">
          <span className="kf-value">{st.value}</span>
          <span className="kf-label">{st.label}</span>
        </span>
      ))}
    </span>
  );
}

/** The sunrise / sunset time is already a key figure. */
const DUPLICATE = ['r.sunriseAt', 'r.sunsetAt'];
export const cardReasons = (sh: { conditions: Pick<Shoot['conditions'], 'reasons'> }, max: number) => sh.conditions.reasons.filter((r) => !DUPLICATE.includes(r.key)).slice(0, max);

const genresOf = (s: Suggestion) => [...new Set(s.shoots.map((sh) => sh.genre))] as Genre[];

/** «Landscape · Sunrise» or «Astro + Landscape · Sat night + Sun sunrise». */
export function kindLine(s: Suggestion): string {
  const [first, second] = s.shoots;
  if (!first) return '';
  return s.kind === 'twoDay' && second
    ? `${genresOf(s).map(genreName).join(' + ')} · ${dayShort(first.day)} ${windowName(first.window, true)} + ${dayShort(second.day)} ${windowName(second.window, true)}`
    : `${genreName(first.genre)} · ${windowName(first.window)}`;
}

/** «Sat 26 Dec» / «Sat – Sun». */
export const dayChip = (s: Suggestion) => {
  const first = s.shoots[0];
  return !first ? '' : s.kind === 'twoDay' ? `${dayShort('sat')} – ${dayShort('sun')}` : `${dayShort(first.day)} ${shortDate(first.date)}`;
};

export function CardTitle({ s, extra }: { s: Suggestion; extra?: string | undefined }) {
  const genres = genresOf(s);
  return (
    <span className="card-title sg-title">
      <span className="sg-genres" aria-hidden="true">
        {genres.map((g) => (
          <GenreIcon key={g} genre={g} size={genres.length > 1 ? 22 : 28} />
        ))}
      </span>
      <span className="card-title-text">
        <span className="card-name">{suggestionTitle(s)}</span>
        <span className="card-kind">
          {kindLine(s)}
          {extra && <span className="accent"> · {extra}</span>}
        </span>
      </span>
    </span>
  );
}

interface CardProps {
  s: Suggestion;
  spots: ReadonlyMap<string, Spot>;
  /** Number on the map. */
  n?: number;
  /** Mark spots never shot before (only useful once some have been). */
  markNew?: boolean;
  /** false: not clickable (an alternative that is not stored yet). */
  linked?: boolean;
}

export function SuggestionCard({ s, spots, n, markNew = false, linked = true }: CardProps) {
  const first = s.shoots[0];
  if (!first) return null;
  const reasons = s.shoots.flatMap((sh) => cardReasons(sh, s.kind === 'twoDay' ? 1 : 2)).map(tx);
  const kit = [...new Set(s.shoots.flatMap((sh) => sh.kit.filter((k) => k.kind !== 'accessory').map((k) => k.name)))];
  const tripod = s.shoots.some((sh) => sh.kit.some((k) => k.ref === 'tripod'));
  const body = (
    <>
      <SpotPicture shoots={pictureShoots(s)} spots={spots}>
        <span className="hero-chip hero-day">
          {n !== undefined && <span className="hero-n">{n}</span>}
          {s.shoots.map((sh, i) => (
            <MiniIcon key={i} name={WINDOW_ICON[sh.window]} size={16} />
          ))}
          {dayChip(s)}
        </span>
        <span className="hero-chip hero-rating">
          <RatingBadge rating={rating(s.conditionScore)} />
        </span>
      </SpotPicture>
      <span className="card-body">
        <CardTitle s={s} extra={markNew && s.isNew ? t('weekend.new') : undefined} />
        <StatRow stats={cardStats(s)} />
        <FactChips facts={first.conditions.facts} genre={first.genre} max={5} />
        {reasons.length > 0 && <span className="card-text">{reasons.join(' ')}</span>}
        {kit.length > 0 && (
          <span className="small icon-line sg-kit">
            <MiniIcon name="camera" />
            <span>
              {kit.join(' · ')}
              {tripod ? ` · ${t('acc.tripod').toLowerCase()}` : ''}
            </span>
          </span>
        )}
      </span>
    </>
  );
  return linked ? (
    <button type="button" className="card sg-card" onClick={() => navigate('shoot', { id: s.id })}>
      {body}
    </button>
  ) : (
    <div className="card sg-card">{body}</div>
  );
}

/** Compact row: small picture, title, key facts. For Plan B and for the other suggestions once a plan is chosen. */
export function SuggestionRow({ s, spots, note }: { s: Suggestion; spots: ReadonlyMap<string, Spot>; note?: string }) {
  const first = s.shoots[0];
  if (!first) return null;
  const stats = cardStats(s);
  return (
    <button type="button" className="sg-row" onClick={() => navigate('shoot', { id: s.id })}>
      <SpotPicture shoots={pictureShoots(s).slice(0, 1)} spots={spots} className="row-picture" />
      <span className="row-text">
        <span className="row-title">{suggestionTitle(s)}</span>
        <span className="row-facts">
          <MiniIcon name={WINDOW_ICON[first.window]} size={14} /> {[dayChip(s), genreName(first.genre), stats[1]?.value].filter(Boolean).join(' · ')}
        </span>
        {note && <span className="row-note">{note}</span>}
      </span>
      <RatingBadge rating={rating(s.conditionScore)} />
    </button>
  );
}
