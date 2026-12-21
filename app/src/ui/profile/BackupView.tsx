// Backup: save everything you entered as a file, and read it back (after a new phone or cleared browser data).

import { useEffect, useState } from 'react';
import { backupFileName, countData, exportBackup, importBackup, lastBackup, markBackup, type BackupCounts, type ImportMode, type ImportResult } from '../../data/backup';
import { getDb } from '../../data/db';
import { getProfile } from '../../data/repositories';
import { setLanguage, t, useLanguage } from '../../i18n';
import { Choice, Notice, PageHead, Section, showToast } from '../components';
import { shareOrDownload } from '../files';
import { fileSize, shortDate } from '../format';
import { navigate } from '../router';

export function BackupView() {
  useLanguage();
  const [counts, setCounts] = useState<BackupCounts>();
  const [last, setLast] = useState<string>();
  const [photos, setPhotos] = useState(true);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<ImportMode>('merge');
  const [file, setFile] = useState<File>();
  const [result, setResult] = useState<ImportResult>();

  const reload = () => {
    const db = getDb();
    void Promise.all([countData(db), lastBackup(db)]).then(([c, l]) => {
      setCounts(c);
      setLast(l);
    });
  };
  useEffect(reload, []);

  const save = async () => {
    setBusy(true);
    try {
      const db = getDb();
      const backup = await exportBackup(db, { photos });
      if (await shareOrDownload(backupFileName(), JSON.stringify(backup))) {
        await markBackup(db);
        reload();
      }
    } finally {
      setBusy(false);
    }
  };

  const load = async (f: File) => {
    setBusy(true);
    try {
      const db = getDb();
      const r = await importBackup(db, await f.text(), mode);
      setResult(r);
      setFile(undefined);
      if (r.ok) {
        setLanguage((await getProfile(db)).language);
        showToast(t('backup.done'));
        reload();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" className="back-link" onClick={() => navigate('profile')}>
        ‹ {t('tab.profile')}
      </button>
      <PageHead overline={t('tab.profile')} title={t('backup.title')} lead={t('backup.lead')} />

      <Section title={t('backup.save')} aside={last ? t('backup.last', { date: shortDate(last.slice(0, 10)) }) : t('backup.never')}>
        {counts && <span className="small">{t('backup.contents', { gear: counts.gear, own: counts.ownSpots, marked: counts.markedSpots })}</span>}
        {counts && counts.photos > 0 && (
          <label className="check">
            <input type="checkbox" checked={photos} onChange={(e) => setPhotos(e.target.checked)} />
            {t('backup.photos', { n: counts.photos, size: fileSize(counts.photoBytes * 1.35) })}
          </label>
        )}
        <button type="button" className="btn btn-dark" disabled={busy} onClick={() => void save()}>
          {busy ? t('backup.busy') : t('backup.saveButton')}
        </button>
      </Section>

      <Section title={t('backup.restore')}>
        <Choice<ImportMode>
          label={t('backup.restore')}
          value={mode}
          onChange={setMode}
          options={[
            { value: 'merge', label: t('backup.merge') },
            { value: 'replace', label: t('backup.replace') },
          ]}
        />
        <span className="small muted">{t(mode === 'merge' ? 'backup.mergeHint' : 'backup.replaceHint')}</span>
        {file ? (
          <Notice tone="warn">
            <strong>{t('backup.confirm', { file: file.name })}</strong>
            <div className="grid-2 notice-actions">
              <button type="button" className="btn btn-danger" disabled={busy} onClick={() => void load(file)}>
                {t('backup.confirmYes')}
              </button>
              <button type="button" className="btn" onClick={() => setFile(undefined)}>
                {t('common.cancel')}
              </button>
            </div>
          </Notice>
        ) : (
          <label className="btn file-btn">
            {busy ? t('backup.busy') : t('backup.choose')}
            <input
              type="file"
              accept=".json,application/json"
              className="sr-only"
              disabled={busy}
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                setResult(undefined);
                if (!f) return;
                if (mode === 'replace') setFile(f);
                else void load(f);
              }}
            />
          </label>
        )}
        {result && !result.ok && <Notice tone="warn">{t(`backup.error.${result.error}`)}</Notice>}
        {result?.ok && (
          <Notice>
            {t('backup.result', { gear: result.gear, own: result.spots, marked: result.marked, photos: result.photos })}
            {result.skipped > 0 ? ` ${t('backup.skipped', { n: result.skipped })}` : ''}
          </Notice>
        )}
      </Section>
    </>
  );
}
