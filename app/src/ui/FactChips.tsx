// Weather as small symbols with short values: «[thermometer] 6 °C  [cloud] 100 %  [wind] 27 km/h».
// The full sentence stays available to screen readers and as tooltip (as in the Weekendplanner).
import type { ConditionFacts, Genre } from '../engine/types';
import { factParts } from './format';
import { MiniIcon } from './miniIcons';

export function FactChips({ facts, genre, max, large = false }: { facts: ConditionFacts; genre: Genre; max?: number; large?: boolean }) {
  const parts = factParts(facts, genre).slice(0, max);
  const full = parts.map((p) => p.text).join(' · ');
  return (
    <span className={`weather-chips${large ? ' large' : ''}`} role="group" aria-label={full} title={full}>
      {parts.map((p) => (
        <span key={p.icon} className={`chip chip-${p.icon}`} aria-hidden="true">
          <MiniIcon name={p.icon} size={large ? 17 : 15} />
          {p.short}
        </span>
      ))}
    </span>
  );
}
