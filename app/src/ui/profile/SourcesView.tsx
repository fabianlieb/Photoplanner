// All data sources and licences in one place; the footer only names the essential ones.

import { t, useLanguage } from '../../i18n';
import { PageHead } from '../components';
import { navigate } from '../router';

const SOURCES: { key: string; name: string; url: string; licence?: string }[] = [
  { key: 'weather', name: 'Open-Meteo (MeteoSwiss ICON-CH, DWD ICON-D2)', url: 'https://open-meteo.com/', licence: 'CC BY 4.0' },
  { key: 'maps', name: '© swisstopo · BAFU · BAK ISOS', url: 'https://www.swisstopo.admin.ch/' },
  { key: 'osm', name: '© OpenStreetMap contributors', url: 'https://www.openstreetmap.org/copyright', licence: 'ODbL' },
  { key: 'car', name: 'OSRM', url: 'https://project-osrm.org/' },
  { key: 'transit', name: 'transport.opendata.ch', url: 'https://transport.opendata.ch/' },
  { key: 'aurora', name: 'NOAA SWPC', url: 'https://www.swpc.noaa.gov/' },
  { key: 'photos', name: 'Wikimedia Commons · Wikidata', url: 'https://commons.wikimedia.org/', licence: 'CC0' },
  { key: 'sightings', name: 'GBIF.org', url: 'https://www.gbif.org/' },
];

export function SourcesView() {
  useLanguage();
  return (
    <>
      <button type="button" className="back-link" onClick={() => navigate('profile')}>
        ‹ {t('tab.profile')}
      </button>
      <PageHead overline={t('tab.profile')} title={t('sources.title')} lead={t('app.sketchData')} />
      <div className="list">
        {SOURCES.map((s) => (
          <a key={s.key} className="list-item list-link" href={s.url} target="_blank" rel="noreferrer">
            <span className="list-main">
              <span className="name">{t(`sources.${s.key}`)}</span>
              <span className="meta">
                {s.name}
                {s.licence ? ` · ${s.licence}` : ''}
              </span>
            </span>
            <span className="row-arrow" aria-hidden="true">
              ›
            </span>
          </a>
        ))}
      </div>
      <span className="tiny muted">{t('sources.trademarks')}</span>
    </>
  );
}
