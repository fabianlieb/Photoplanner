// Profile: genres with interest, limits, start points and the app language. Saved at once.

import { useEffect, useState } from 'react';
import { lastBackup } from '../../data/backup';
import { getDb } from '../../data/db';
import { getProfile, newId, saveProfile } from '../../data/repositories';
import type { Genre, Interest, Language, Profile, StartPoint } from '../../engine/types';
import { GENRES } from '../../engine/types';
import { setLanguage, t, useLanguage } from '../../i18n';
import { Choice, Field, Notice, PageHead, Section } from '../components';
import { fmtTime, genreName, shortDate } from '../format';
import { formatCoordinates, parseCoordinatesOrLink } from '../geo';
import { currentPosition } from '../location';
import { navigate } from '../router';

const INTERESTS: Interest[] = ['love', 'like', 'sometimes'];
const EARLIEST = [3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 8].map((h) => h * 60);
const NIGHT_UNTIL = [21, 22, 23, 24, 25, 26, 27].map((h) => h * 60);
const WALK = [15, 30, 45, 60, 90, 120, 180];

export function ProfileView({ welcome }: { welcome: boolean }) {
  useLanguage();
  const [p, setP] = useState<Profile>();
  const [name, setName] = useState('');
  const [coords, setCoords] = useState('');
  const [coordsError, setCoordsError] = useState(false);
  const [last, setLast] = useState<string>();

  useEffect(() => {
    const db = getDb();
    void lastBackup(db).then(setLast);
    void getProfile(db).then((profile) => {
      setP(profile);
      // First start: store the defaults, so the app opens on the weekend next time.
      if (welcome) void saveProfile(db, profile);
    });
  }, [welcome]);
  if (!p) return null;

  const update = (patch: Partial<Profile>) => {
    const next = { ...p, ...patch };
    setP(next);
    void saveProfile(getDb(), next);
  };
  const setGenre = (g: Genre, patch: Partial<Profile['genres'][Genre]>) => update({ genres: { ...p.genres, [g]: { ...p.genres[g], ...patch } } });

  const addStart = () => {
    const pt = parseCoordinatesOrLink(coords);
    if (!pt || !name.trim()) {
      setCoordsError(true);
      return;
    }
    const sp: StartPoint = { id: newId('start'), name: name.trim(), lat: pt.lat, lon: pt.lon };
    update({ startPoints: [...p.startPoints, sp] });
    setName('');
    setCoords('');
  };

  return (
    <>
      <PageHead overline={t('profile.overline')} title={t('profile.title')} />
      {welcome && <Notice>{t('profile.welcome')}</Notice>}

      <Section title={t('profile.genres')} aside={t('profile.genresHint')}>
        <div className="list">
          {GENRES.map((g) => {
            const s = p.genres[g];
            return (
              <div key={g} className="genre-row">
                <label className="check">
                  <input type="checkbox" checked={s.enabled} onChange={(e) => setGenre(g, { enabled: e.target.checked })} />
                  <strong>{genreName(g)}</strong>
                </label>
                {s.enabled && (
                  <div className="seg-small" role="group" aria-label={genreName(g)}>
                    {INTERESTS.map((i) => (
                      <button key={i} type="button" aria-pressed={s.interest === i} onClick={() => setGenre(g, { interest: i })}>
                        {t(`interest.${i}`)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Section>

      <Section title={t('profile.limits')}>
        <Field label={t('profile.earliest')} htmlFor="p-earliest">
          <select id="p-earliest" className="input" value={p.earliestStart} onChange={(e) => update({ earliestStart: Number(e.target.value) })}>
            {EARLIEST.map((m) => (
              <option key={m} value={m}>
                {fmtTime(m)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('profile.nightUntil')} htmlFor="p-night">
          <select id="p-night" className="input" value={p.nightUntil} onChange={(e) => update({ nightUntil: Number(e.target.value) })}>
            {NIGHT_UNTIL.map((m) => (
              <option key={m} value={m}>
                {fmtTime(m)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('profile.maxWalk')} htmlFor="p-walk">
          <select id="p-walk" className="input" value={p.maxWalkMinutes} onChange={(e) => update({ maxWalkMinutes: Number(e.target.value) })}>
            {WALK.map((m) => (
              <option key={m} value={m}>
                {t('common.minutes', { n: m })}
              </option>
            ))}
          </select>
        </Field>
        <div className="field">
          <span className="label">{t('profile.travelMode')}</span>
          <Choice label={t('profile.travelMode')} value={p.travelMode} onChange={(v) => update({ travelMode: v })} options={[{ value: 'car', label: t('mode.car') }, { value: 'transit', label: t('mode.transit') }]} />
        </div>
      </Section>

      <Section title={t('profile.startPoints')}>
        {p.startPoints.length === 0 && <span className="small muted">{t('profile.noStart')}</span>}
        <div className="list">
          {p.startPoints.map((sp) => (
            <div key={sp.id} className="list-item">
              <span className="list-main">
                <span className="name">{sp.name}</span>
                <span className="meta">{formatCoordinates(sp)}</span>
              </span>
              <button type="button" className="btn btn-ghost" aria-label={t('profile.removeStart', { name: sp.name })} onClick={() => update({ startPoints: p.startPoints.filter((x) => x.id !== sp.id) })}>
                ✕
              </button>
            </div>
          ))}
        </div>
        <div className="grid-2">
          <Field label={t('profile.startName')} htmlFor="p-sp-name">
            <input id="p-sp-name" className="input" value={name} aria-invalid={coordsError && !name.trim() ? 'true' : undefined} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label={t('profile.startCoords')} htmlFor="p-sp-coords">
            <input id="p-sp-coords" className="input" value={coords} aria-invalid={coordsError && !parseCoordinatesOrLink(coords) ? 'true' : undefined} onChange={(e) => {
              setCoords(e.target.value);
              setCoordsError(false);
            }} />
          </Field>
        </div>
        <div className="grid-2">
          <button
            type="button"
            className="btn"
            onClick={() =>
              void currentPosition().then((pos) => {
                if (pos) setCoords(formatCoordinates(pos));
              })
            }
          >
            {t('profile.useLocation')}
          </button>
          <button type="button" className="btn btn-dark" onClick={addStart}>
            {t('common.add')}
          </button>
        </div>
      </Section>

      <Section title={t('profile.language')} aside={t('profile.languageHint')}>
        <Choice<Language>
          label={t('profile.language')}
          value={p.language}
          onChange={(v) => {
            update({ language: v });
            setLanguage(v);
          }}
          options={[
            { value: 'en', label: 'English' },
            { value: 'de', label: 'Deutsch' },
          ]}
        />
      </Section>

      <Section title={t('profile.data')}>
        <div className="list">
          {(['backup', 'sources'] as const).map((v) => (
            <button key={v} type="button" className="list-item list-link" onClick={() => navigate(v)}>
              <span className="list-main">
                <span className="name">{t(`${v}.title`)}</span>
                <span className="meta">{v === 'backup' ? (last ? t('backup.last', { date: shortDate(last.slice(0, 10)) }) : t('backup.never')) : t('sources.lead')}</span>
              </span>
              <span className="row-arrow" aria-hidden="true">
                ›
              </span>
            </button>
          ))}
        </div>
      </Section>
    </>
  );
}
