// Weekend settings: light windows per day (times for the date and start point), travel, start point,
// focus and two-day trips. Changes are saved at once; «Suggest again» recomputes.

import { useEffect, useState } from 'react';
import { getDb } from '../../data/db';
import { currentWeekend, resolveStartPoint } from '../../data/planner';
import { getInput, getProfile, saveInput } from '../../data/repositories';
import { weekendWindows } from '../../engine/suggest';
import type { DayKey, Genre, LightWindow, Profile, WeekendInput } from '../../engine/types';
import { DAY_KEYS, GENRES, LIGHT_WINDOWS } from '../../engine/types';
import { t, useLanguage } from '../../i18n';
import { Choice, PageHead } from '../components';
import { dayName, fmtTime, genreName, shortDate, weekendDates, windowName } from '../format';
import { navigate } from '../router';

export function SettingsView() {
  useLanguage();
  const [profile, setProfile] = useState<Profile>();
  const [input, setInput] = useState<WeekendInput>();

  useEffect(() => {
    const db = getDb();
    void Promise.all([getProfile(db), getInput(db)]).then(([p, i]) => {
      setProfile(p);
      setInput(i);
    });
  }, []);

  if (!profile || !input) return null;

  const update = (patch: Partial<WeekendInput>) => {
    const next = { ...input, ...patch };
    setInput(next);
    void saveInput(getDb(), next);
  };
  const toggle = (day: DayKey, w: LightWindow) => {
    const has = input.windows[day].includes(w);
    const list = has ? input.windows[day].filter((x) => x !== w) : LIGHT_WINDOWS.filter((x) => x === w || input.windows[day].includes(x));
    update({ windows: { ...input.windows, [day]: list } });
  };

  const days = currentWeekend();
  const start = resolveStartPoint(input, profile.startPoints);
  const windows = start ? weekendWindows(days, start, profile) : {};

  return (
    <>
      <button type="button" className="back-link" onClick={() => navigate('weekend')}>
        ‹ {t('weekend.title')}
      </button>
      <PageHead overline={t('weekend.overline', { dates: weekendDates(days) })} title={t('settings.title')} lead={t('settings.lead')} />

      {DAY_KEYS.map((day) => {
        const dw = windows[day];
        const date = days[day];
        if (!dw || !date) return null;
        return (
          <section key={day} className="stack-sm">
            <div className="day-head">
              <strong>
                {dayName(day)} {shortDate(date)}
              </strong>
              <span className="small muted">{t('settings.sunTimes', { rise: fmtTime(dw.astro.sunrise), set: fmtTime(dw.astro.sunset) })}</span>
            </div>
            <div className="light-tiles" role="group" aria-label={dayName(day)}>
              {LIGHT_WINDOWS.map((w) => {
                const on = input.windows[day].includes(w);
                const tw = dw.windows[w];
                return (
                  <button key={w} type="button" className="light-tile" aria-pressed={on} onClick={() => toggle(day, w)}>
                    <span className="lt-name">
                      {on ? '✓ ' : ''}
                      {windowName(w)}
                    </span>
                    <span className="lt-time">
                      {fmtTime(tw.start)}–{fmtTime(tw.end)}
                    </span>
                    <span className="lt-hint">{t(`windowHint.${w}`)}</span>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}

      <div className="field">
        <span className="label">{t('settings.travel')}</span>
        <div className="grid-2">
          <Choice label={t('settings.travel')} value={input.maxTravelHours} onChange={(v) => update({ maxTravelHours: v })} options={([1, 2, 3] as const).map((h) => ({ value: h, label: t('common.hours', { n: h }) }))} />
          <Choice label={t('profile.travelMode')} value={input.travelMode} onChange={(v) => update({ travelMode: v })} options={[{ value: 'car', label: t('mode.car') }, { value: 'transit', label: t('mode.transit') }]} />
        </div>
      </div>

      <div className="field">
        <span className="label">{t('settings.start')}</span>
        <Choice
          wrap
          label={t('settings.start')}
          value={input.startPointId}
          onChange={(v) => update({ startPointId: v })}
          options={[...profile.startPoints.map((sp) => ({ value: sp.id, label: sp.name })), { value: 'here', label: t('settings.here') }]}
        />
      </div>

      <div className="field">
        <span className="label">
          {t('settings.focus')} <span className="muted">· {t('common.optional')}</span>
        </span>
        <Choice
          wrap
          label={t('settings.focus')}
          value={input.focus ?? 'any'}
          onChange={(v) => {
            const { focus: _drop, ...rest } = input;
            const next: WeekendInput = v === 'any' ? rest : { ...rest, focus: v as Genre };
            setInput(next);
            void saveInput(getDb(), next);
          }}
          options={[{ value: 'any', label: t('settings.anyGenre') }, ...GENRES.filter((g) => profile.genres[g].enabled).map((g) => ({ value: g as string, label: genreName(g) }))]}
        />
      </div>

      <div className="field">
        <span className="label">{t('settings.twoDay')}</span>
        <label className="check-card">
          <input type="checkbox" checked={input.allowOvernight} onChange={(e) => update({ allowOvernight: e.target.checked })} />
          <span>
            <strong>{t('settings.allowOvernight')}</strong>
            <br />
            <span className="small muted">{t('settings.allowOvernightHint')}</span>
          </span>
        </label>
      </div>

      <span className="notice small">{t('settings.note', { time: fmtTime(profile.earliestStart) })}</span>

      <button type="button" className="btn btn-dark btn-block" onClick={() => navigate('weekend', { refresh: '1' })}>
        {t('settings.suggest')}
      </button>
    </>
  );
}
