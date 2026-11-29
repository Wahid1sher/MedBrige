import { Check, Globe } from 'lucide-react';
import { useLanguage } from '../i18n/Language';
import { languages } from '../i18n/messages';

/** Language chooser for the toolbar. The choice is remembered on this device. */
export function LanguageSwitch() {
  const { lang, setLang, t } = useLanguage();
  const current = languages.find((l) => l.id === lang) ?? languages[0]!;
  return (
    <details className="ws-reading lang-switch">
      <summary aria-label={`${t('lang.choose')} · ${current.label}`} title={t('lang.choose')}>
        <Globe size={16} />
        <span className="lang-code">{current.short}</span>
      </summary>
      <div>
        <strong>{t('lang.title')}</strong>
        <p>{t('lang.choose')}</p>
        {languages.map((option) => (
          <button
            key={option.id}
            type="button"
            lang={option.id}
            className="lang-option"
            aria-pressed={option.id === lang}
            onClick={(event) => {
              setLang(option.id);
              event.currentTarget.closest('details')?.removeAttribute('open');
            }}
          >
            {option.label}
            {option.id === lang && <Check size={15} aria-hidden="true" />}
          </button>
        ))}
        <small>{t('lang.note')}</small>
      </div>
    </details>
  );
}
