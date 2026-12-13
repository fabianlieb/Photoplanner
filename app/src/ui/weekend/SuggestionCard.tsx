// A suggestion as a card, in the Weekendplanner's style: genre symbol and short title, light-window symbol,
// three key figures (light, travel, back home), weather as symbols, reasons and the kit.

import type { Genre, Suggestion } from '../../engine/types';
import { t, tx } from '../../i18n';
import { RatingBadge } from '../components';
import { FactChips } from '../FactChips';
import { dayName, dayShort, durationShort, fmtTime, genreName, rating, suggestionTitle, windowName } from '../format';
import { GenreIcon } from '../icons';
import { MiniIcon, WINDOW_ICON } from '../miniIcons';
import { navigate } from '../router';

interface Stat {
  value: string;
  label: string;
}

/** Light event (or arrival at the spot by day), travel, back home / overnight. */
export function cardStats(s: Suggestion): Stat[] {
  const first = s.shoots[0];
  const out: Stat[] = [];
  const firstDay = s.schedule.filter((i) => !i.day || i.day === first?.day);
  const event = firstDay.find((i) => i.kind === 'event');
  const spot = firstDay.find((i) => i.kind === 'spot');
  if (event) out.push({ value: fmtTime(event.time), label: tx(event.text) });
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

export function SuggestionCard({ s, prefix, variant = 'suggestion' }: { s: Suggestion; prefix: string; variant?: 'suggestion' | 'planB' | 'chosen' }) {
  const [first, second] = s.shoots;
  if (!first) return null;
  const twoDay = s.kind === 'twoDay' && second;
  const reasons = s.shoots.flatMap((sh) => sh.conditions.reasons.slice(0, twoDay ? 1 : 2)).map(tx);
  const kit = [...new Set(s.shoots.flatMap((sh) => sh.kit.filter((k) => k.kind !== 'accessory').map((k) => k.name)))];
  const tripod = s.shoots.some((sh) => sh.kit.some((k) => k.ref === 'tripod'));
  const genres = [...new Set(s.shoots.map((sh) => sh.genre))] as Genre[];
  const kind = twoDay
    ? `${genres.map(genreName).join(' + ')} · ${dayShort(first.day)} ${windowName(first.window, true)} + ${dayShort(second.day)} ${windowName(second.window, true)}`
    : `${genreName(first.genre)} · ${windowName(first.window)}`;
  const cls = variant === 'planB' ? 'card sg-card sg-planb' : variant === 'chosen' ? 'card sg-card sg-chosen' : 'card sg-card';
  return (
    <button type="button" className={cls} onClick={() => navigate('shoot', { id: s.id })}>
      <span className="sg-top">
        <span className={`${variant === 'planB' ? 'overline-sm' : 'overline-sm accent'} sg-day`}>
          <MiniIcon name={WINDOW_ICON[first.window]} size={15} />
          {twoDay ? <MiniIcon name={WINDOW_ICON[second.window]} size={15} /> : null}
          {prefix} · {twoDay ? t('weekend.twoDays') : dayName(first.day)}
        </span>
        <span className="sg-badges">
          {s.isNew && <span className="tag">{t('weekend.new')}</span>}
          <RatingBadge rating={rating(s.conditionScore)} />
        </span>
      </span>
      <span className="card-title sg-title">
        <span className="sg-genres" aria-hidden="true">
          {genres.map((g) => (
            <GenreIcon key={g} genre={g} size={genres.length > 1 ? 22 : 28} />
          ))}
        </span>
        <span className="card-title-text">
          <span className="card-name">{suggestionTitle(s)}</span>
          <span className="card-kind">{kind}</span>
        </span>
      </span>
      <StatRow stats={cardStats(s)} />
      <FactChips facts={first.conditions.facts} genre={first.genre} max={5} />
      <span className="card-text">{reasons.join(' ')}</span>
      {kit.length > 0 && (
        <span className="small icon-line sg-kit">
          <MiniIcon name="camera" />
          <span>
            {kit.join(' · ')}
            {tripod ? ` · ${t('acc.tripod').toLowerCase()}` : ''}
          </span>
        </span>
      )}
    </button>
  );
}
