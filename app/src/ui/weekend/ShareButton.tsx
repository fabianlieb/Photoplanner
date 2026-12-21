// Share a plan as a link (share sheet on the phone, elsewhere copied). The link is prepared in advance, because a
// share sheet may only open directly on the tap.

import { useEffect, useState } from 'react';
import { encodePlan, sharedPlanFrom, shareUrl } from '../../data/share';
import type { Spot, Suggestion } from '../../engine/types';
import { t } from '../../i18n';
import { showToast } from '../components';
import { suggestionTitle } from '../format';
import { MiniIcon } from '../miniIcons';
import { dayChip, kindLine } from './SuggestionCard';

export function ShareButton({ s, spots, at }: { s: Suggestion; spots: ReadonlyMap<string, Spot>; at: string }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    let live = true;
    void encodePlan(sharedPlanFrom(s, spots, at)).then((data) => live && setUrl(shareUrl(data, window.location.href)));
    return () => {
      live = false;
    };
  }, [s, spots, at]);

  const share = async () => {
    if (!url) return;
    const title = `${suggestionTitle(s)} · ${dayChip(s)}`;
    if (navigator.share) {
      try {
        await navigator.share({ title, text: `${title} · ${kindLine(s)}`, url });
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast(t('share.copied'));
    } catch {
      window.prompt(t('share.copy'), url);
    }
  };

  return (
    <button type="button" className="btn btn-icon" aria-label={t('share.button')} title={t('share.button')} disabled={!url} onClick={() => void share()}>
      <MiniIcon name="share" size={20} />
    </button>
  );
}
