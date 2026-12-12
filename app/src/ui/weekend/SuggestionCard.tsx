import type { Suggestion } from '../../engine/types';
import { t, tx } from '../../i18n';
import { RatingBadge } from '../components';
import { factChips, modeName, overline, rating, suggestionTitle } from '../format';
import { navigate } from '../router';

/** A suggestion as a card, like the sketch: overline, rating, title, 1–2 reasons, weather, travel and kit. */
export function SuggestionCard({ s, prefix, variant = 'suggestion' }: { s: Suggestion; prefix: string; variant?: 'suggestion' | 'planB' | 'chosen' }) {
  const first = s.shoots[0];
  if (!first) return null;
  const reasons = s.shoots.flatMap((sh) => sh.conditions.reasons.slice(0, s.kind === 'twoDay' ? 1 : 2)).map(tx);
  const kit = [...new Set(s.shoots.flatMap((sh) => sh.kit.filter((k) => k.kind !== 'accessory').map((k) => k.name)))];
  const tripod = s.shoots.some((sh) => sh.kit.some((k) => k.ref === 'tripod'));
  const travel = t(s.travel.estimated ? 'shoot.travelEstimated' : 'shoot.travel', { min: s.travel.minutes, mode: modeName(s.travel.mode) });
  const cls = variant === 'planB' ? 'card sg-card sg-planb' : variant === 'chosen' ? 'card sg-card sg-chosen' : 'card sg-card';
  return (
    <button type="button" className={cls} onClick={() => navigate('shoot', { id: s.id })}>
      <span className="sg-top">
        <span className={variant === 'planB' ? 'overline-sm' : 'overline-sm accent'}>{overline(s, prefix)}</span>
        <span className="sg-badges">
          {s.isNew && <span className="tag">{t('weekend.new')}</span>}
          <RatingBadge rating={rating(s.conditionScore)} />
        </span>
      </span>
      <span className="card-title">{suggestionTitle(s)}</span>
      <span className="card-text">{reasons.join(' ')}</span>
      <span className="sg-facts">{factChips(first.conditions.facts, first.genre).slice(0, 4).join(' · ')}</span>
      <span className="card-meta">
        {travel}
        {kit.length > 0 ? ` · ${kit.join(' · ')}` : ''}
        {tripod ? ` · ${t('acc.tripod').toLowerCase()}` : ''}
      </span>
    </button>
  );
}
