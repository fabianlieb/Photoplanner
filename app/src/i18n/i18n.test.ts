import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { de } from './de';
import { en } from './en';
import { setLanguage, t } from './index';

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return f === 'i18n' || f === '__fixtures__' ? [] : sourceFiles(p);
    return /\.tsx?$/.test(f) && !f.endsWith('.test.ts') ? [p] : [];
  });
}

describe('i18n', () => {
  it('German has the same keys as English', () => {
    expect(Object.keys(de).sort()).toEqual(Object.keys(en).sort());
  });

  it('every key the engine and UI use exists', () => {
    const root = join(__dirname, '..');
    const missing: string[] = [];
    for (const file of sourceFiles(root)) {
      const src = readFileSync(file, 'utf8');
      for (const m of src.matchAll(/key: '([a-zA-Z]+\.[\w.]+)'/g)) {
        const key = m[1] as string;
        if (!(key in en)) missing.push(`${key} (${file})`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('fills parameters and nested keys, in both languages', () => {
    expect(t('r.wildlifeSeason', { subject: '@highlight.ibex' }, 'en')).toBe('Season for Ibex.');
    setLanguage('de');
    expect(t('r.wildlifeSeason', { subject: '@highlight.ibex' })).toBe('Saison für Steinböcke.');
    setLanguage('en');
    expect(t('r.meteor', { shower: '@meteor.geminids' })).toBe('Peak of the Geminids meteor shower.');
  });

  it('the app never promises «safe»', () => {
    for (const v of [...Object.values(en), ...Object.values(de)]) expect(v.toLowerCase()).not.toMatch(/\bsafe\b|\bsicher\b/);
  });
});
