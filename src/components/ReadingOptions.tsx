import { useEffect, useState } from 'react';
import { Type } from 'lucide-react';
import { useLanguage } from '../i18n/Language';
const key = 'medbrige-reading-v1';
function saved() {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? '{}');
    return { large: value.large === true, contrast: value.contrast === true };
  } catch {
    return { large: false, contrast: false };
  }
}
export function ReadingOptions() {
  const { t } = useLanguage();
  const [options, setOptions] = useState(saved);
  useEffect(() => {
    document.documentElement.dataset.readingLarge = String(options.large);
    document.documentElement.dataset.readingContrast = String(options.contrast);
    try {
      localStorage.setItem(key, JSON.stringify(options));
    } catch {
      /* Preferences are optional. */
    }
  }, [options]);
  return (
    <details className="ws-reading">
      <summary>
        <Type size={17} />
        <span>{t('reading.title')}</span>
      </summary>
      <div>
        <strong>{t('reading.heading')}</strong>
        <p>{t('reading.body')}</p>
        <label>
          <input
            type="checkbox"
            checked={options.large}
            onChange={(e) => setOptions((o) => ({ ...o, large: e.target.checked }))}
          />
          {t('reading.large')}
        </label>
        <label>
          <input
            type="checkbox"
            checked={options.contrast}
            onChange={(e) => setOptions((o) => ({ ...o, contrast: e.target.checked }))}
          />
          {t('reading.contrast')}
        </label>
        <small>{t('reading.footnote')}</small>
      </div>
    </details>
  );
}
