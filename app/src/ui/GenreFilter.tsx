// Genre filter as one row of symbols: all, landscape, astro, wildlife, street. The chosen one shows its name.

import type { Genre } from '../engine/types';
import { GENRES } from '../engine/types';
import { t } from '../i18n';
import { genreName } from './format';
import { GenreIcon } from './icons';

export function GenreFilter({ value, onChange }: { value: Genre | 'all'; onChange: (v: Genre | 'all') => void }) {
  return (
    <div className="genre-filter" role="group" aria-label={t('settings.focus')}>
      <button type="button" className="chip" aria-pressed={value === 'all'} onClick={() => onChange('all')}>
        {t('spots.all')}
      </button>
      {GENRES.map((g) => (
        <button key={g} type="button" className="chip" aria-pressed={value === g} aria-label={genreName(g)} title={genreName(g)} onClick={() => onChange(value === g ? 'all' : g)}>
          <GenreIcon genre={g} size={18} />
          {value === g && genreName(g)}
        </button>
      ))}
    </div>
  );
}
