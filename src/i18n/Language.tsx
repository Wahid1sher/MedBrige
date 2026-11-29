import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { fallback, languages, messages, type LanguageId, type MessageKey } from './messages';

const key = 'medbrige-language-v1';

function initial(): LanguageId {
  const known = languages.map((l) => l.id);
  try {
    const stored = localStorage.getItem(key);
    if (stored && known.includes(stored as LanguageId)) return stored as LanguageId;
  } catch {
    /* A private window may refuse storage; the browser language still applies. */
  }
  const browser = (navigator.language || 'en').slice(0, 2).toLowerCase();
  return known.includes(browser as LanguageId) ? (browser as LanguageId) : 'en';
}

export type Translate = (key: MessageKey, values?: Record<string, string | number>) => string;

function translate(lang: LanguageId): Translate {
  return (message, values) => {
    const template = messages[lang][message] ?? fallback[message] ?? message;
    if (!values) return template;
    return template.replace(/\{(\w+)\}/g, (match, name: string) =>
      name in values ? String(values[name]) : match,
    );
  };
}

interface LanguageValue {
  readonly lang: LanguageId;
  readonly setLang: (lang: LanguageId) => void;
  readonly t: Translate;
}

/** English is the default outside the provider, so tests and previews keep working. */
const defaultValue: LanguageValue = { lang: 'en', setLang: () => {}, t: translate('en') };

const LanguageContext = createContext<LanguageValue>(defaultValue);

export function LanguageProvider({ children }: { readonly children: ReactNode }) {
  const [lang, setLang] = useState<LanguageId>(initial);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dataset.language = lang;
    try {
      localStorage.setItem(key, lang);
    } catch {
      /* Preferences are optional. */
    }
  }, [lang]);
  const change = useCallback((next: LanguageId) => setLang(next), []);
  const value = useMemo(() => ({ lang, setLang: change, t: translate(lang) }), [lang, change]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}
