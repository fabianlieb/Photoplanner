// «Your plan» on top of the weekend screen: picture, key figures, the state of the evening check, and the actions.

import type { PlanCheck, WeekendPlan } from '../../data/db';
import { latestCheck } from '../../data/check';
import { checkKind } from '../../engine/check';
import type { IsoDate, Spot, Suggestion } from '../../engine/types';
import { addDays, zurichToday } from '../../engine/util';
import { t, tx } from '../../i18n';
import { FactChips } from '../FactChips';
import { changeText, clock } from '../format';
import { googleMapsUrl } from '../geo';
import { MiniIcon, WINDOW_ICON } from '../miniIcons';
import { navigate } from '../router';
import { SpotPicture } from '../scene/SpotPicture';
import { ShareButton } from './ShareButton';
import { cardStats, CardTitle, dayChip, pictureShoots, StatRow } from './SuggestionCard';

function when(s: Suggestion, today: IsoDate): string {
  const dates = s.shoots.map((sh) => sh.date);
  return dates.includes(today) ? t('plan.today') : dates[0] === addDays(today, 1) ? t('plan.tomorrow') : dayChip(s);
}

/** One line: «✓ The plan holds · checked 18:05» or «! Better switch: cloud 20 → 85 %». */
function CheckLine({ check, checking, early }: { check: PlanCheck | undefined; checking: boolean; early: boolean }) {
  if (checking) return <span>{t('check.running')}</span>;
  if (!check) return <span>{t(early ? 'check.auto' : 'check.none')}</span>;
  const { result } = check;
  const time = t('check.at', { time: clock(check.at) });
  if (result.status === 'unknown') return <span>{t('check.unknownShort')}</span>;
  if (result.status === 'holds') {
    return (
      <span>
        <strong>{t('check.holds')}</strong> · {time}
      </span>
    );
  }
  const change = result.shoots.flatMap((x) => x.changes)[0];
  return (
    <span>
      <strong>{t('check.switch')}</strong> · {change ? changeText(change) : result.reason ? tx(result.reason) : time}
    </span>
  );
}

export function PlanCard({ plan, chosen, spots, checking }: { plan: WeekendPlan; chosen: Suggestion; spots: ReadonlyMap<string, Spot>; checking: boolean }) {
  const first = chosen.shoots[0];
  if (!first) return null;
  const today = zurichToday();
  const check = latestCheck(plan);
  const status = checking ? 'busy' : (check?.result.status ?? 'none');
  const spot = spots.get(first.spotId);
  const target = spot ? (spot.parking ?? spot.point) : undefined;
  return (
    <section className="card sg-card plan-card" aria-label={t('weekend.yourPlan')}>
      <button type="button" className="plan-open" onClick={() => navigate('shoot', { id: chosen.id })}>
        <SpotPicture shoots={pictureShoots(chosen)} spots={spots}>
          <span className="hero-chip hero-day hero-plan">
            {t('weekend.yourPlan')} · {when(chosen, today)}
            {chosen.shoots.map((sh, i) => (
              <MiniIcon key={i} name={WINDOW_ICON[sh.window]} size={16} />
            ))}
          </span>
        </SpotPicture>
        <span className="card-body">
          <CardTitle s={chosen} />
          <StatRow stats={cardStats(chosen)} />
          <FactChips facts={first.conditions.facts} genre={first.genre} max={5} />
        </span>
      </button>
      <button type="button" className={`check-line check-${status}`} onClick={() => navigate('check')}>
        <MiniIcon name={status === 'holds' ? 'check' : status === 'switch' ? 'warn' : 'clock'} size={18} />
        <CheckLine check={check} checking={checking} early={checkKind(chosen, today) === 'early'} />
        <span className="row-arrow" aria-hidden="true">
          ›
        </span>
      </button>
      <div className="card-actions">
        <button type="button" className="btn btn-dark grow" onClick={() => navigate('shoot', { id: chosen.id })}>
          {t('plan.open')}
        </button>
        <ShareButton s={chosen} spots={spots} at={plan.weather?.fetchedAt ?? plan.createdAt} />
        {target && (
          <a className="btn btn-icon" href={googleMapsUrl(target, chosen.travel.mode)} target="_blank" rel="noreferrer" aria-label={t('shoot.navigation')} title={t('shoot.navigation')}>
            <MiniIcon name="navigate" size={20} />
          </a>
        )}
      </div>
    </section>
  );
}
