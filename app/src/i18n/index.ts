// Tiny translation layer: English by default, German switchable in Profile.
// The engine returns text keys with parameters ({ key, params }); the UI translates them here.

import { useEffect, useState } from 'react';
import type { Language, Text } from '../engine/types';
import { de } from './de';
import { en, type TextKey } from './en';

const DICTS: Record<Language, Record<string, string>> = { en, de };

let current: Language = 'en';
const listeners = new Set<(l: Language) => void>();

export function getLanguage(): Language {
  return current;
}

export function setLanguage(l: Language): void {
  if (l === current) return;
  current = l;
  if (typeof document !== 'undefined') document.documentElement.lang = l === 'de' ? 'de-CH' : 'en';
  listeners.forEach((fn) => fn(l));
}

/** Locale for dates and numbers. */
export function locale(l: Language = current): string {
  return l === 'de' ? 'de-CH' : 'en-GB';
}

/** Translate a key. Parameter values starting with «@» are keys themselves. Unknown keys come back as they are. */
export function t(key: TextKey | string, params?: Record<string, string | number>, l: Language = current): string {
  const dict = DICTS[l];
  const raw = dict[key] ?? (en as Record<string, string>)[key] ?? key;
  if (!params) return raw;
  return raw.replace(/\{(\w+)\}/g, (_, name: string) => {
    const v = params[name];
    if (v === undefined) return `{${name}}`;
    return typeof v === 'string' && v.startsWith('@') ? t(v.slice(1), undefined, l) : String(v);
  });
}

export const tx = (text: Text): string => t(text.key, text.params);

/** Re-render on language change; returns the current language. */
export function useLanguage(): Language {
  const [lang, setLang] = useState(current);
  useEffect(() => {
    listeners.add(setLang);
    return () => {
      listeners.delete(setLang);
    };
  }, []);
  return lang;
}

export type { TextKey };
