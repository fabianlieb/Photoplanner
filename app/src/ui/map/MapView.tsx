// Map: this weekend's suggestions (1–3), Plan B, the start point and all spots on the swisstopo map, with
// wildlife rest zones as an overlay. Viewpoints from OpenStreetMap that are not spots yet show as small grey dots
// (switchable); tap one to add it as your spot. Each spot shows the symbol of its main genre (red: on the watchlist).
// Leaflet is loaded only with this view. Tiles need internet.

import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import { getDb } from '../../data/db';
import { getCurrentPlan } from '../../data/planner';
import { getProfile, listSpots, saveSpot } from '../../data/repositories';
import { loadViewpoints, newViewpoints, viewpointToSpot } from '../../data/viewpoints';
import { primaryGenre, spotGenres } from '../../engine/spots';
import type { Genre, Spot, Suggestion } from '../../engine/types';
import { GENRES } from '../../engine/types';
import { t, useLanguage } from '../../i18n';
import { PageHead } from '../components';
import { dayShort, genreName, spotName, windowName } from '../format';
import { GenreIcon, genreSvg } from '../icons';
import { navigate } from '../router';

const WMTS = (layer: string, ext: 'jpeg' | 'png') => `https://wmts.geo.admin.ch/1.0.0/${layer}/default/current/3857/{z}/{x}/{y}.${ext}`;
const SWISSTOPO = '<a href="https://www.swisstopo.admin.ch" target="_blank" rel="noreferrer">© swisstopo</a>';

function pin(className: string, html: string, size: number): L.DivIcon {
  return L.divIcon({ className: `pp-pin ${className}`, html, iconSize: [size, size], iconAnchor: [size / 2, size / 2], popupAnchor: [0, -size / 2] });
}

const numberPin = (kind: 'suggestion' | 'planB', label: string) => pin(`pp-pin-${kind}`, `<span>${label}</span>`, 30);
const startPin = () => pin('pp-pin-start', '', 18);
/** A spot: round marker with the symbol of its main genre; red when on the watchlist. */
const spotPin = (genre: Genre, favorite: boolean) => pin(`pp-pin-spot${favorite ? ' pp-pin-star' : ''}`, genreSvg(genre, 15), 26);

function popup(title: string, line: string, action?: { label: string; go: () => void }): HTMLElement {
  const el = document.createElement('div');
  el.className = 'map-popup';
  const h = document.createElement('strong');
  h.textContent = title;
  const p = document.createElement('div');
  p.textContent = line;
  el.append(h, p);
  if (action) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn-dark';
    b.textContent = action.label;
    b.addEventListener('click', action.go);
    el.append(b);
  }
  return el;
}

const shootLine = (s: Suggestion) => s.shoots.map((sh) => `${genreName(sh.genre)} · ${dayShort(sh.day)} ${windowName(sh.window, true)}`).join(' + ');

export function MapView() {
  useLanguage();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!box.current) return;
    const map = L.map(box.current, { zoomControl: true, maxBounds: [[45.2, 5.2], [48.3, 11.2]] });
    map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noreferrer">Leaflet</a>');
    L.tileLayer(WMTS('ch.swisstopo.pixelkarte-farbe', 'jpeg'), { maxZoom: 18, minZoom: 7, attribution: SWISSTOPO }).addTo(map);
    const zones = L.tileLayer(WMTS('ch.bafu.wrz-wildruhezonen_portal', 'png'), { maxZoom: 18, opacity: 0.7, attribution: 'BAFU' });
    // Many small dots: drawn on one canvas, below the spot pins.
    const discover = L.layerGroup().addTo(map);
    L.control.layers(undefined, { [t('map.discover')]: discover, [t('map.wildlifeZones')]: zones }, { collapsed: true }).addTo(map);
    map.setView([46.8, 8.3], 8);

    let alive = true;
    const db = getDb();
    void Promise.all([getCurrentPlan(db), listSpots(db), getProfile(db)]).then(([plan, spots, profile]) => {
      if (!alive) return;
      const byId = new Map<string, Spot>(spots.map((s) => [s.id, s]));
      const bounds: L.LatLngExpression[] = [];
      const used = new Set<string>();
      const mark = (s: Suggestion, kind: 'suggestion' | 'planB', label: string) => {
        for (const sh of s.shoots) {
          const spot = byId.get(sh.spotId);
          if (!spot || used.has(spot.id)) continue;
          used.add(spot.id);
          L.marker([spot.point.lat, spot.point.lon], { icon: numberPin(kind, label), zIndexOffset: 1000 })
            .bindPopup(popup(spotName(spot), shootLine(s), { label: t('map.details'), go: () => navigate('shoot', { id: s.id }) }))
            .addTo(map);
          bounds.push([spot.point.lat, spot.point.lon]);
        }
      };
      plan?.result.suggestions.forEach((s, i) => mark(s, 'suggestion', String(i + 1)));
      if (plan?.result.planB) mark(plan.result.planB, 'planB', 'B');
      for (const spot of spots) {
        if (used.has(spot.id) || spot.hidden) continue;
        const genre = primaryGenre(spot, profile.genres);
        if (!genre) continue;
        L.marker([spot.point.lat, spot.point.lon], { icon: spotPin(genre, !!spot.favorite), zIndexOffset: spot.favorite ? 500 : 0 })
          .bindPopup(popup(spotName(spot), spotGenres(spot).map(genreName).join(', '), { label: t('map.spot'), go: () => navigate('spot', { id: spot.id }) }))
          .addTo(map);
      }
      void loadViewpoints().then((all) => {
        if (!alive) return;
        // Small dots, but a finger-sized tap area.
        const renderer = L.canvas({ padding: 0.5, tolerance: 10 });
        for (const v of newViewpoints(all, spots, { lat: 46.8, lon: 8.3 })) {
          L.circleMarker([v.lat, v.lon], { renderer, radius: 4, color: '#ffffff', weight: 1, fillColor: '#6e6e6e', fillOpacity: 0.85 })
            .bindPopup(
              popup(v.name, t('map.discoverLine', { ele: v.ele }), {
                label: t('map.addSpot'),
                go: () => {
                  const spot = viewpointToSpot(v, t('spot.osmNote'));
                  void saveSpot(db, spot).then(() => navigate('spot', { id: spot.id }));
                },
              }),
            )
            .addTo(discover);
        }
      });
      if (plan) {
        L.marker([plan.startPoint.lat, plan.startPoint.lon], { icon: startPin() })
          .bindPopup(popup(plan.startPoint.id === 'here' ? t('settings.here') : plan.startPoint.name, t('map.legend.start')))
          .addTo(map);
        bounds.push([plan.startPoint.lat, plan.startPoint.lon]);
      }
      if (bounds.length > 1) map.fitBounds(L.latLngBounds(bounds), { padding: [30, 30], maxZoom: 11 });
    });
    return () => {
      alive = false;
      map.remove();
    };
  }, []);

  return (
    <>
      <PageHead title={t('map.title')} lead={t('map.lead')} />
      <div ref={box} className="map-view" />
      <div className="map-legend small">
        <span>
          <span className="pp-legend pp-pin-start" /> {t('map.legend.start')}
        </span>
        <span>
          <span className="pp-legend pp-pin-suggestion" /> {t('map.legend.suggestion')}
        </span>
        <span>
          <span className="pp-legend pp-pin-planB" /> {t('map.legend.planB')}
        </span>
        {GENRES.map((g) => (
          <span key={g} className="legend-genre">
            <span className="pp-legend-spot">
              <GenreIcon genre={g} size={11} />
            </span>{' '}
            {genreName(g)}
          </span>
        ))}
        <span className="legend-genre">
          <span className="pp-legend-dot" /> {t('map.legend.discover')}
        </span>
        <span className="legend-genre">
          <span className="pp-legend-spot pp-pin-star">
            <GenreIcon genre="landscape" size={11} />
          </span>{' '}
          {t('map.legend.watchlist')}
        </span>
      </div>
    </>
  );
}
