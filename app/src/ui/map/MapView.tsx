// Map: this weekend's suggestions (1–3), Plan B, your plan, the start point and all spots on the swisstopo
// map, with wildlife rest zones as an overlay. Leaflet is loaded only with this view. Tiles need internet.

import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import { getDb } from '../../data/db';
import { getCurrentPlan } from '../../data/planner';
import { listSpots } from '../../data/repositories';
import type { Spot, Suggestion } from '../../engine/types';
import { t, useLanguage } from '../../i18n';
import { PageHead } from '../components';
import { dayShort, genreName, windowName } from '../format';
import { navigate } from '../router';

const WMTS = (layer: string, ext: 'jpeg' | 'png') => `https://wmts.geo.admin.ch/1.0.0/${layer}/default/current/3857/{z}/{x}/{y}.${ext}`;
const SWISSTOPO = '<a href="https://www.swisstopo.admin.ch" target="_blank" rel="noreferrer">© swisstopo</a>';

type Kind = 'suggestion' | 'planB' | 'start' | 'spot' | 'star';

function icon(kind: Kind, label: string): L.DivIcon {
  const size = kind === 'spot' || kind === 'star' ? 14 : kind === 'start' ? 18 : 28;
  return L.divIcon({ className: `pp-pin pp-pin-${kind}`, html: `<span>${label}</span>`, iconSize: [size, size], iconAnchor: [size / 2, size / 2], popupAnchor: [0, -size / 2] });
}

function popup(title: string, line: string, suggestionId?: string): HTMLElement {
  const el = document.createElement('div');
  el.className = 'map-popup';
  const h = document.createElement('strong');
  h.textContent = title;
  const p = document.createElement('div');
  p.textContent = line;
  el.append(h, p);
  if (suggestionId) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn-dark';
    b.textContent = t('map.details');
    b.addEventListener('click', () => navigate('shoot', { id: suggestionId }));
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
    L.control.layers(undefined, { [t('map.wildlifeZones')]: zones }, { collapsed: true }).addTo(map);
    map.setView([46.8, 8.3], 8);

    let alive = true;
    const db = getDb();
    void Promise.all([getCurrentPlan(db), listSpots(db)]).then(([plan, spots]) => {
      if (!alive) return;
      const byId = new Map<string, Spot>(spots.map((s) => [s.id, s]));
      const bounds: L.LatLngExpression[] = [];
      const used = new Set<string>();
      const mark = (s: Suggestion, kind: Kind, label: string) => {
        for (const sh of s.shoots) {
          const spot = byId.get(sh.spotId);
          if (!spot || used.has(spot.id)) continue;
          used.add(spot.id);
          L.marker([spot.point.lat, spot.point.lon], { icon: icon(kind, label), zIndexOffset: 1000 }).bindPopup(popup(spot.name, shootLine(s), s.id)).addTo(map);
          bounds.push([spot.point.lat, spot.point.lon]);
        }
      };
      plan?.result.suggestions.forEach((s, i) => mark(s, 'suggestion', String(i + 1)));
      if (plan?.result.planB) mark(plan.result.planB, 'planB', 'B');
      for (const spot of spots) {
        if (used.has(spot.id) || spot.hidden) continue;
        L.marker([spot.point.lat, spot.point.lon], { icon: icon(spot.favorite ? 'star' : 'spot', '') })
          .bindPopup(popup(spot.name, (Object.keys(spot.genres) as (keyof Spot['genres'])[]).map((g) => genreName(g)).join(', ')))
          .addTo(map);
      }
      if (plan) {
        L.marker([plan.startPoint.lat, plan.startPoint.lon], { icon: icon('start', '') }).bindPopup(popup(plan.startPoint.id === 'here' ? t('settings.here') : plan.startPoint.name, t('map.legend.start'))).addTo(map);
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
        <span>
          <span className="pp-legend pp-pin-spot" /> {t('map.legend.spot')}
        </span>
      </div>
    </>
  );
}
