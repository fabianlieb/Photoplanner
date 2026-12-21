// One spot: start-list spots show their details with watchlist / shot it / hide; own spots are editable.

import { useEffect, useState } from 'react';
import { getDb } from '../../data/db';
import { deleteSpot, getSpot, saveSpot } from '../../data/repositories';
import { primaryGenre, spotGenres } from '../../engine/spots';
import type { Genre, LightWindow, Spot } from '../../engine/types';
import { GENRES, LIGHT_WINDOWS } from '../../engine/types';
import { t, useLanguage } from '../../i18n';
import { Choice, Field, Notice, PageHead, showToast } from '../components';
import { fmtTime, genreName, spotName, spotNote, windowName } from '../format';
import { formatCoordinates, parseCoordinatesOrLink, swisstopoUrl } from '../geo';
import { GenreIcon } from '../icons';
import { MiniIcon, WINDOW_ICON } from '../miniIcons';
import { goBack, navigate } from '../router';
import { SpotPicture } from '../scene/SpotPicture';
import { typicalScene } from '../scene/scene';
import { LandmarkSection } from './LandmarkSection';
import { SightingsLine } from './SightingsLine';
import { SpotShots } from './SpotShots';

export function SpotEditor({ id }: { id: string }) {
  useLanguage();
  const [spot, setSpot] = useState<Spot | null>();
  const [coords, setCoords] = useState('');
  const [parking, setParking] = useState('');
  const [error, setError] = useState(false);

  useEffect(() => {
    void getSpot(getDb(), id).then((s) => {
      setSpot(s ?? null);
      if (s) {
        setCoords(formatCoordinates(s.point));
        setParking(s.parking ? formatCoordinates(s.parking) : '');
      }
    });
  }, [id]);

  if (spot === undefined) return null;
  const back = (
    <button type="button" className="back-link" onClick={() => goBack('spots')}>
      ‹ {t('spots.title')}
    </button>
  );
  if (spot === null) return back;

  const persist = (next: Spot, toast = false) => {
    setSpot(next);
    void saveSpot(getDb(), next).then(() => toast && showToast(t('common.saved')));
  };
  const toggleWindow = (g: Genre, w: LightWindow) => {
    const cur = spot.genres[g];
    const windows = cur ? (cur.windows.includes(w) ? cur.windows.filter((x) => x !== w) : LIGHT_WINDOWS.filter((x) => x === w || cur.windows.includes(x))) : [w];
    const genres = { ...spot.genres };
    if (windows.length === 0) delete genres[g];
    else genres[g] = { ...cur, windows };
    const { primary, ...rest } = spot;
    setSpot({ ...rest, genres, ...(primary && genres[primary] ? { primary } : {}) });
  };

  const saveOwn = () => {
    const p = parseCoordinatesOrLink(coords);
    const park = parking.trim() ? parseCoordinatesOrLink(parking) : undefined;
    if (!p || (parking.trim() && !park) || !spot.name.trim() || Object.keys(spot.genres).length === 0) {
      setError(true);
      return;
    }
    const { parking: _old, ...rest } = spot;
    persist({ ...rest, name: spot.name.trim(), point: { ...spot.point, lat: p.lat, lon: p.lon }, ...(park ? { parking: park } : {}) }, true);
    navigate('spots', { tab: 'mine' }, true);
  };

  const actions = (
    <div className="grid-2">
      <button type="button" className={spot.favorite ? 'btn btn-starred' : 'btn'} aria-pressed={!!spot.favorite} onClick={() => persist({ ...spot, favorite: !spot.favorite })}>
        <MiniIcon name="star" size={18} /> {t(spot.favorite ? 'spot.onWatchlist' : 'spot.toWatchlist')}
      </button>
      <button type="button" className="btn" onClick={() => persist({ ...spot, shotCount: (spot.shotCount ?? 0) + 1 }, true)}>
        <MiniIcon name="camera" size={18} />{' '}
        {t('spot.shot')}
        {(spot.shotCount ?? 0) > 0 ? ` (${spot.shotCount})` : ''}
      </button>
    </div>
  );

  const main = primaryGenre(spot);
  const mainWindow = main && spot.genres[main]?.windows[0];
  const picture = main && mainWindow && (
    <SpotPicture shoots={[typicalScene({ id: spot.id, genre: main, window: mainWindow, highlights: spot.highlights })]} spots={new Map([[spot.id, spot]])} className="hero hero-page" />
  );

  if (!spot.own) {
    return (
      <>
        {back}
        {picture}
        <PageHead overline={t('spot.startList')} title={spotName(spot)} lead={[spot.region, `${spot.point.elevation} m`].filter(Boolean).join(' · ')} />
        <div className="list">
          {spotGenres(spot).map((g) => {
            const info = spot.genres[g];
            if (!info) return null;
            return (
              <div key={g} className="list-item">
                <GenreIcon genre={g} size={24} />
                <span className="list-main">
                  <span className="name">{genreName(g)}</span>
                  <span className="meta window-icons">
                    {info.windows.map((w) => (
                      <MiniIcon key={w} name={WINDOW_ICON[w]} size={16} />
                    ))}
                    {info.windows.map((w) => windowName(w)).join(', ')}
                    {info.minFocalEq ? ` · ${t('spot.minFocal', { eq: info.minFocalEq })}` : ''}
                  </span>
                </span>
              </div>
            );
          })}
        </div>
        <div className="icon-chips spot-facts">
          {spot.walkMinutes > 0 && (
            <span className="chip">
              <MiniIcon name="walk" size={18} /> {t('common.minutes', { n: spot.walkMinutes })}
            </span>
          )}
          {spot.lift && (
            <span className="chip" title={t('spot.lift', { first: fmtTime(spot.lift.first), last: fmtTime(spot.lift.last) })}>
              <MiniIcon name="lift" size={18} /> {fmtTime(spot.lift.first)}–{fmtTime(spot.lift.last)}
            </span>
          )}
          {spot.bortle && (
            <span className="chip" title={t('spot.darkness', { b: spot.bortle })}>
              <MiniIcon name="night" size={18} /> Bortle {spot.bortle}
            </span>
          )}
          {(spot.highlights ?? []).length > 0 && <span className="muted">{(spot.highlights ?? []).map((h) => t(`highlight.${h}`)).join(' · ')}</span>}
        </div>
        {actions}
        {spotNote(spot) && <Notice>{spotNote(spot)}</Notice>}
        <SightingsLine spot={spot} />
      <SpotShots spot={spot} onChange={setSpot} />
        <LandmarkSection spot={spot} onChange={setSpot} />
        <label className="check">
          <input type="checkbox" checked={!!spot.hidden} onChange={(e) => persist({ ...spot, hidden: e.target.checked })} />
          {t('spot.hide')}
        </label>
        <a className="btn" href={swisstopoUrl(spot.point)} target="_blank" rel="noreferrer">
          <MiniIcon name="map" size={18} /> {t('spot.openMap')}
        </a>
      </>
    );
  }

  return (
    <>
      {back}
      <PageHead overline={t('spot.ownSpot')} title={spot.name || t('spot.edit')} />
      <Field label={t('spot.name')} htmlFor="s-name">
        <input id="s-name" className="input" value={spot.name} aria-invalid={error && !spot.name.trim() ? 'true' : undefined} onChange={(e) => setSpot({ ...spot, name: e.target.value })} />
      </Field>
      <Field label={t('spot.coords')} htmlFor="s-coords" hint={t('spot.coordsHint')}>
        <input id="s-coords" className="input" value={coords} aria-invalid={error && !parseCoordinatesOrLink(coords) ? 'true' : undefined} onChange={(e) => setCoords(e.target.value)} />
      </Field>
      {spot.bortle !== undefined && <span className="small muted">{t('spot.darkness', { b: spot.bortle })}</span>}
      <div className="grid-2">
        <Field label={t('spot.elevation')} htmlFor="s-ele">
          <input id="s-ele" className="input" inputMode="numeric" value={spot.point.elevation} onChange={(e) => setSpot({ ...spot, point: { ...spot.point, elevation: Number(e.target.value) || 0 } })} />
        </Field>
        <Field label={t('spot.walk')} htmlFor="s-walk">
          <input id="s-walk" className="input" inputMode="numeric" value={spot.walkMinutes} onChange={(e) => setSpot({ ...spot, walkMinutes: Number(e.target.value) || 0 })} />
        </Field>
      </div>
      <Field label={t('spot.parking')} htmlFor="s-park" hint={t('common.optional')}>
        <input id="s-park" className="input" value={parking} onChange={(e) => setParking(e.target.value)} />
      </Field>
      <div className="field">
        <span className="label">{t('spot.genres')}</span>
        {GENRES.map((g) => (
          <div key={g} className="genre-windows">
            <span className="small">
              <strong>{genreName(g)}</strong>
            </span>
            <div className="chip-row">
              {LIGHT_WINDOWS.filter((w) => g === 'astro' ? w === 'night' : true).map((w) => (
                <button key={w} type="button" className="chip" aria-pressed={!!spot.genres[g]?.windows.includes(w)} onClick={() => toggleWindow(g, w)}>
                  {windowName(w)}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      {spotGenres(spot).length > 1 && (
        <div className="field">
          <span className="label">{t('spot.primary')}</span>
          <Choice
            wrap
            label={t('spot.primary')}
            value={spotGenres(spot)[0]}
            onChange={(g) => setSpot({ ...spot, primary: g })}
            options={spotGenres(spot).map((g) => ({ value: g, label: genreName(g) }))}
          />
        </div>
      )}
      <SightingsLine spot={spot} />
      <SpotShots spot={spot} onChange={setSpot} />
      <LandmarkSection spot={spot} onChange={setSpot} />
      <Field label={t('spot.note')} htmlFor="s-note">
        <textarea id="s-note" className="input" value={spot.note ?? ''} onChange={(e) => setSpot({ ...spot, note: e.target.value })} />
      </Field>
      {actions}
      {error && <span className="errors">{t('common.fixFields')}</span>}
      <button type="button" className="btn btn-dark btn-block" onClick={saveOwn}>
        {t('common.save')}
      </button>
      <button type="button" className="btn btn-danger btn-block" onClick={() => void deleteSpot(getDb(), spot.id).then(() => navigate('spots', { tab: 'mine' }, true))}>
        {t('common.delete')}
      </button>
    </>
  );
}
