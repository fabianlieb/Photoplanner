// Map: this weekend's suggestions (1–3), Plan B, the start point and all spots on the swisstopo map, with
// wildlife rest zones as an overlay. «Spots to discover» (curated open data, see scripts/build-discover.mjs) show as
// small grey pins with their genre symbol, the most photographed ones dark; tap one to add it as your spot.
// Federal landscapes (BLN), game and bird reserves can be switched on as overlays. Each spot shows the symbol of its main genre (red: on the watchlist).
// Leaflet is loaded only with this view. Tiles need internet.

import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'react';
import { getDb } from '../../data/db';
import { getCurrentPlan } from '../../data/planner';
import { getProfile, listSpots } from '../../data/repositories';
import { darkEnough, loadDiscover, newDiscover, type DiscoverItem } from '../../data/discover';
import { addDiscovered } from '../spots/DiscoverList';
import { primaryGenre, spotGenres } from '../../engine/spots';
import type { Genre, Spot, Suggestion } from '../../engine/types';
import { t, useLanguage } from '../../i18n';
import { PageHead } from '../components';
import { dayShort, discoverMeta, discoverName, genreName, sightingsLine, spotName, windowName } from '../format';
import { GenreFilter } from '../GenreFilter';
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
/** A spot to discover: small grey pin; the most photographed ones dark. */
const discoverPin = (v: DiscoverItem) => pin(`pp-pin-discover${v.popular ? ' pp-pin-popular' : ''}`, genreSvg(v.genre, v.popular ? 13 : 11), v.popular ? 22 : 18);

function popup(title: string, line: string | string[], action?: { label: string; go: () => void }): HTMLElement {
  const el = document.createElement('div');
  el.className = 'map-popup';
  const h = document.createElement('strong');
  h.textContent = title;
  el.append(h);
  for (const l of Array.isArray(line) ? line : [line]) {
    const p = document.createElement('div');
    p.textContent = l;
    el.append(p);
  }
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
  const [filter, setFilter] = useState<Genre | 'all'>('all');
  /** Pins with the genres they stand for; filtered without rebuilding the map. */
  const pins = useRef<{ marker: L.Marker; genres: readonly Genre[]; layer: L.LayerGroup }[]>([]);
  const filterRef = useRef(filter);
  filterRef.current = filter;
  const applyFilter = () => {
    const f = filterRef.current;
    for (const { marker, genres, layer } of pins.current) {
      const show = f === 'all' || genres.includes(f);
      if (show && !layer.hasLayer(marker)) layer.addLayer(marker);
      else if (!show && layer.hasLayer(marker)) layer.removeLayer(marker);
    }
  };
  useEffect(applyFilter, [filter]);

  useEffect(() => {
    if (!box.current) return;
    const map = L.map(box.current, { zoomControl: true, maxBounds: [[45.2, 5.2], [48.3, 11.2]] });
    map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noreferrer">Leaflet</a>');
    L.tileLayer(WMTS('ch.swisstopo.pixelkarte-farbe', 'jpeg'), { maxZoom: 18, minZoom: 7, attribution: SWISSTOPO }).addTo(map);
    const zones = L.tileLayer(WMTS('ch.bafu.wrz-wildruhezonen_portal', 'png'), { maxZoom: 18, opacity: 0.7, attribution: 'BAFU' });
    const overlay = (layer: string) => L.tileLayer(WMTS(layer, 'png'), { maxZoom: 18, opacity: 0.55, attribution: 'BAFU' });
    const discover = L.layerGroup().addTo(map);
    const spotLayer = L.layerGroup().addTo(map);
    pins.current = [];
    L.control
      .layers(
        undefined,
        {
          [t('map.discover')]: discover,
          [t('map.wildlifeZones')]: zones,
          [t('map.gameReserves')]: overlay('ch.bafu.bundesinventare-jagdbanngebiete'),
          [t('map.birdReserves')]: overlay('ch.bafu.bundesinventare-vogelreservate'),
          [t('map.bln')]: overlay('ch.bafu.bundesinventare-bln'),
        },
        { collapsed: true },
      )
      .addTo(map);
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
        const marker = L.marker([spot.point.lat, spot.point.lon], { icon: spotPin(genre, !!spot.favorite), zIndexOffset: spot.favorite ? 500 : 0 }).bindPopup(
          popup(spotName(spot), spotGenres(spot).map(genreName).join(', '), { label: t('map.spot'), go: () => navigate('spot', { id: spot.id }) }),
        );
        pins.current.push({ marker, genres: spotGenres(spot), layer: spotLayer });
      }
      applyFilter();
      void loadDiscover().then(({ items }) => {
        if (!alive) return;
        for (const v of newDiscover(items, spots, { lat: 46.8, lon: 8.3 })) {
          const lines = [`${genreName(v.genre)} · ${discoverMeta(v)}`, ...(v.sightings?.length ? [sightingsLine(v.sightings)] : []), `${v.ele} m`];
          const marker = L.marker([v.lat, v.lon], { icon: discoverPin(v), zIndexOffset: v.popular ? -100 : -200 }).bindPopup(
            popup(discoverName(v), lines, { label: t('map.addSpot'), go: () => addDiscovered(v) }),
          );
          pins.current.push({ marker, genres: darkEnough(v) ? [v.genre, 'astro'] : [v.genre], layer: discover });
        }
        applyFilter();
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
      <PageHead title={t('map.title')} />
      <GenreFilter value={filter} onChange={setFilter} />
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
        <span className="legend-genre">
          <span className="pp-legend-spot">
            <GenreIcon genre="landscape" size={11} />
          </span>{' '}
          {t('map.legend.spot')}
        </span>
        <span className="legend-genre">
          <span className="pp-legend-discover">
            <GenreIcon genre="landscape" size={9} />
          </span>{' '}
          {t('map.legend.discover')}
        </span>
        <span className="legend-genre">
          <span className="pp-legend-discover pp-pin-popular">
            <GenreIcon genre="landscape" size={10} />
          </span>{' '}
          {t('map.legend.popular')}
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
