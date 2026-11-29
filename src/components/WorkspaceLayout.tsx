import { useEffect, useState, type ReactNode } from 'react';
import { ReadingOptions } from './ReadingOptions';
import { LanguageSwitch } from './LanguageSwitch';
import { useLanguage } from '../i18n/Language';
import type { MessageKey } from '../i18n/messages';
import {
  Sun,
  FileText,
  Pill,
  ListChecks,
  Plus,
  LockKeyhole,
  ArrowUpRight,
  CircleHelp,
  CalendarDays,
  Layers,
  MoreHorizontal,
  Menu,
  X,
} from 'lucide-react';
export type Page =
  | 'overview'
  | 'documents'
  | 'medicines'
  | 'schedule'
  | 'caregivers'
  | 'how-it-works'
  | 'gp-summary'
  | 'legal';
const navigation: { id: Page; label: MessageKey; icon: typeof Sun }[] = [
  { id: 'overview', label: 'nav.today', icon: Sun },
  { id: 'documents', label: 'nav.documents', icon: FileText },
  { id: 'medicines', label: 'nav.medicines', icon: Pill },
  { id: 'schedule', label: 'nav.schedule', icon: CalendarDays },
  { id: 'caregivers', label: 'nav.next', icon: ListChecks },
  { id: 'how-it-works', label: 'nav.how', icon: Layers },
];
export function BrandMark() {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <path
        d="M17 11H37L48 22V52H17V11Z"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <path d="M36 12V24H47" stroke="currentColor" strokeWidth="3.2" strokeLinejoin="round" />
      <path
        d="M32.5 44L24.2 36.2C18.8 30.9 26 25 32.5 31C39 25 46.2 30.9 40.8 36.2L32.5 44Z"
        fill="#FFDA82"
      />
    </svg>
  );
}
interface Props {
  readonly children: ReactNode;
  readonly page: Page;
  readonly documentCount: number;
  readonly medicineCount: number;
  readonly onNew: () => void;
  readonly onAdd: () => void;
  readonly onTour: () => void;
  readonly tourDisabled: boolean;
}
export function WorkspaceLayout({
  children,
  page,
  documentCount,
  medicineCount,
  onNew,
  onAdd,
  onTour,
  tourDisabled,
}: Props) {
  const { t } = useLanguage();
  /** The phone menu holds everything the wide toolbar shows. */
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen]);
  useEffect(() => {
    setMenuOpen(false);
  }, [page]);
  const links = (mobile = false) =>
    navigation
      .filter(
        (item) => !mobile || ['overview', 'documents', 'medicines', 'caregivers'].includes(item.id),
      )
      .map(({ id, label, icon: Icon }) => {
        const count = id === 'documents' ? documentCount : id === 'medicines' ? medicineCount : 0;
        return (
          <a
            href={`#${id}`}
            key={id}
            aria-label={t(label)}
            aria-current={page === id ? 'page' : undefined}
            className={page === id ? 'active' : ''}
          >
            <span className="nav-icon">
              <Icon size={mobile ? 22 : 20} aria-hidden="true" />
            </span>
            <span className="nav-copy">
              <strong>{t(label)}</strong>
            </span>
            {!mobile &&
              (count > 0 ? (
                <small>{count}</small>
              ) : page === id ? (
                <i className="nav-active-dot" aria-hidden="true" />
              ) : null)}
          </a>
        );
      });
  return (
    <div className="app-shell">
      <a href="#main" className="skip-link">
        {t('chrome.skip')}
      </a>
      <aside className="sidebar">
        <div className="sidebar-brand">
          <a href="#overview" className="brand" aria-label="MedBrige home">
            <span className="brand-symbol">
              <BrandMark />
            </span>
            <span>
              MedBrige<span className="brand-period">.</span>
            </span>
          </a>
          <span className="brand-tagline">{t('chrome.tagline')}</span>
        </div>
        <div className="sidebar-section-heading">
          <p className="nav-label">{t('chrome.yourSpace')}</p>
        </div>
        <nav aria-label={t('nav.workspace')} data-tour="workspace-nav">
          {links()}
        </nav>
        <button className="sidebar-add" onClick={onAdd}>
          <span>
            <Plus size={18} aria-hidden="true" />
          </span>
          <div>{t('chrome.addDocument')}</div>
          <ArrowUpRight size={17} aria-hidden="true" />
        </button>
        <div className="sidebar-bottom">
          <button
            className="sidebar-tour"
            data-tour="tour-launcher"
            onClick={onTour}
            disabled={tourDisabled}
          >
            <CircleHelp size={18} aria-hidden="true" />
            <span>{t('chrome.takeTour')}</span>
            <ArrowUpRight size={15} aria-hidden="true" />
          </button>
          <div className="sidebar-foot">
            <span>
              <i />
              {t('chrome.research')}
            </span>
            <LockKeyhole size={13} aria-label={t('chrome.session')} />
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <button
            type="button"
            className="phone-menu"
            aria-label={t('chrome.menu')}
            aria-expanded={menuOpen}
            aria-controls="phone-menu"
            onClick={() => setMenuOpen(true)}
          >
            <Menu size={20} aria-hidden="true" />
          </button>
          <a className="mobile-brand" href="#overview" aria-label="MedBrige home">
            <span className="brand-symbol">
              <BrandMark />
            </span>
            MedBrige<span className="mobile-brand-period">.</span>
          </a>
          <div className="breadcrumb">
            <span>{t('chrome.breadcrumb')}</span>
            <span>/</span>
            <strong>
              {page === 'legal'
                ? t('chrome.legal')
                : page === 'gp-summary'
                  ? t('chrome.gp')
                  : t(navigation.find((item) => item.id === page)?.label ?? 'nav.today')}
            </strong>
          </div>
          <div className="header-actions">
            <LanguageSwitch />
            <ReadingOptions />
            <button
              className="header-tour"
              data-tour="tour-launcher"
              onClick={onTour}
              disabled={tourDisabled}
              aria-label={t('chrome.takeTour')}
            >
              <CircleHelp size={18} aria-hidden="true" />
              <span>{t('chrome.takeTour')}</span>
            </button>
            <span className="session-badge">
              <LockKeyhole size={13} aria-hidden="true" />
              {t('chrome.session')}
            </span>
            <button
              className="button dark new-review"
              onClick={onNew}
              aria-label={t('chrome.newReview')}
            >
              <Plus size={17} aria-hidden="true" />
              <span>{t('chrome.newReview')}</span>
            </button>
          </div>
        </header>
        {children}
      </div>
      <div
        className={`phone-drawer-scrim${menuOpen ? ' open' : ''}`}
        onClick={() => setMenuOpen(false)}
        aria-hidden="true"
      />
      <aside
        id="phone-menu"
        className={`phone-drawer${menuOpen ? ' open' : ''}`}
        aria-label={t('chrome.menu')}
        aria-hidden={!menuOpen}
      >
        <div className="phone-drawer-head">
          <span className="phone-drawer-brand">
            MedBrige<span className="brand-period">.</span>
          </span>
          <button
            type="button"
            className="phone-drawer-close"
            aria-label={t('chrome.closeMenu')}
            onClick={() => setMenuOpen(false)}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <nav className="phone-drawer-nav" aria-label={t('nav.workspace')}>
          {navigation.map(({ id, label, icon: Icon }) => (
            <a
              key={id}
              href={`#${id}`}
              aria-current={page === id ? 'page' : undefined}
              className={page === id ? 'active' : ''}
              onClick={() => setMenuOpen(false)}
            >
              <Icon size={18} aria-hidden="true" />
              {t(label)}
            </a>
          ))}
        </nav>
        <div className="phone-drawer-tools">
          <LanguageSwitch />
          <ReadingOptions />
          <button
            type="button"
            className="phone-drawer-action"
            disabled={tourDisabled}
            onClick={() => {
              setMenuOpen(false);
              onTour();
            }}
          >
            <CircleHelp size={18} aria-hidden="true" />
            {t('chrome.takeTour')}
          </button>
          <button
            type="button"
            className="button dark phone-drawer-new"
            onClick={() => {
              setMenuOpen(false);
              onNew();
            }}
          >
            <Plus size={17} aria-hidden="true" />
            {t('chrome.newReview')}
          </button>
        </div>
        <div className="phone-drawer-foot">
          <LockKeyhole size={13} aria-hidden="true" />
          {t('chrome.session')}
        </div>
      </aside>
      <nav className="mobile-nav" aria-label={t('nav.mobile')} data-tour="workspace-nav">
        {links(true)}
        <details className="mobile-more">
          <summary aria-label={t('nav.more')}>
            <MoreHorizontal size={22} />
            <strong>{t('nav.more')}</strong>
          </summary>
          <div>
            <a
              href="#schedule"
              aria-label={t('nav.schedule')}
              onClick={(event) => event.currentTarget.closest('details')?.removeAttribute('open')}
              aria-current={page === 'schedule' ? 'page' : undefined}
            >
              <CalendarDays size={18} />
              {t('nav.schedule')}
            </a>
            <a
              href="#how-it-works"
              aria-label={t('nav.how')}
              onClick={(event) => event.currentTarget.closest('details')?.removeAttribute('open')}
              aria-current={page === 'how-it-works' ? 'page' : undefined}
            >
              <Layers size={18} />
              {t('nav.how')}
            </a>
          </div>
        </details>
      </nav>
    </div>
  );
}
