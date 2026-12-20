// Reported wildlife sightings around a spot (GBIF.org): records within 5 km (mammals) or 3 km (birds) and the
// months with the most reports. Counts follow where people report, not how many animals live there.

import { useEffect, useState } from 'react';
import { loadDiscover, sightingsFor, type Sighting } from '../../data/discover';
import type { Spot } from '../../engine/types';
import { t } from '../../i18n';
import { Section } from '../components';
import { sightingsLine } from '../format';

export function SightingsLine({ spot }: { spot: Spot }) {
  const [list, setList] = useState<Sighting[]>([]);
  useEffect(() => {
    if (!spot.genres.wildlife) return;
    void loadDiscover().then((d) => setList(sightingsFor(spot, d)));
  }, [spot.id, spot.discoverId, spot.genres.wildlife]);
  if (list.length === 0) return null;
  return (
    <Section title={t('sightings.title')} aside={t('sightings.source')}>
      <span className="small">{sightingsLine(list)}</span>
      <span className="tiny muted">{t('sightings.effort')}</span>
    </Section>
  );
}
