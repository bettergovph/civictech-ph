import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  ARTICLE_SUBCATEGORIES,
  TOP_NAV_CATEGORIES,
  getCategoryBySlug,
  type CategorySlug,
} from '../data/articles';
import { BRAND, SOCIAL_LINKS, logoWidthFor } from '../brand';
import { SocialIcon } from './SocialIcon';
import { LANG_OPTIONS, TRANSLATIONS, pickLang, type Lang } from '../data/i18n';
import { useDialogFocus } from '../lib/useDialogFocus';

const ACCENT = '#0A44BD';

interface MobileMenuProps {
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  onOpenCategory: (slug: CategorySlug) => void;
  onSubscribe?: () => void;
  onOpenSearch?: () => void;
  onOpenCivicTools?: () => void;
  onBackHome?: () => void;
}

interface MobileAuthButtonProps {
  lang: Lang;
  onClick?: () => void;
}

export function MobileAuthButton({ lang, onClick }: MobileAuthButtonProps) {
  return (
    <a
      href="/login"
      className="mobile-auth-btn"
      onClick={(e) => {
        e.preventDefault();
        onClick?.();
      }}
    >
      {pickLang({ en: 'Login / Sign up', fil: 'Mag-login', ceb: 'Mag-login', ilo: 'Ag-login' }, lang)}
    </a>
  );
}

export function MobileMenu({
  lang,
  onLangChange,
  onOpenCategory,
  onOpenSearch,
  onOpenCivicTools,
  onBackHome,
}: MobileMenuProps) {
  const [open, setOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const t = TRANSLATIONS[lang];
  const path = window.location.pathname;
  const currentSection =
    path.startsWith('/article/') || ARTICLE_SUBCATEGORIES.some(slug => path === `/category/${slug}`)
      ? '/category'
      : path.startsWith('/civictools') ? '/civictools' : path;

  useDialogFocus(open, panelRef);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handleCategory = (slug: CategorySlug) => (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setOpen(false);
    onOpenCategory(slug);
  };

  const handleLang = (next: Lang) => (e: MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    onLangChange(next);
    setLangOpen(false);
  };

  const handleNavigatePath = (path: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setOpen(false);
    window.history.pushState(null, '', path);
    window.dispatchEvent(new PopStateEvent('popstate'));
    window.scrollTo({ top: 0 });
  };

  const handleHome = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setOpen(false);
    onBackHome?.();
  };

  return (
    <>
      <button
        type="button"
        className="mobile-burger-btn"
        aria-label={pickLang({ en: 'Open menu', fil: 'Buksan ang menu', ceb: 'Ablihi ang menu', ilo: 'Lukatan ti menu' }, lang)}
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <line x1="3" y1="6" x2="21" y2="6" />
          <line x1="3" y1="12" x2="21" y2="12" />
          <line x1="3" y1="18" x2="21" y2="18" />
        </svg>
      </button>

      {open &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={pickLang({ en: 'Mobile navigation', fil: 'Nabigasyon sa mobile', ceb: 'Nabigasyon sa mobile', ilo: 'Nabigasion iti mobile' }, lang)}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 1000,
              display: 'flex',
            }}
          >
          <div
            onClick={() => setOpen(false)}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(17, 17, 17, 0.45)',
            }}
          />
          <div
            ref={panelRef}
            style={{
              position: 'relative',
              zIndex: 1001,
              width: 300,
              maxWidth: '85vw',
              height: '100dvh',
              maxHeight: '100%',
              background: '#fff',
              borderRight: '1px solid #E5E5E5',
              boxShadow: '4px 0 24px rgba(0, 0, 0, 0.12)',
              overflowY: 'auto',
              WebkitOverflowScrolling: 'touch',
              padding: '12px 20px calc(32px + env(safe-area-inset-bottom, 0px))',
              boxSizing: 'border-box',
              display: 'flex',
              flexDirection: 'column',
              gap: 20,
            }}
          >
            {/* Drawer header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingBottom: 12,
                borderBottom: '1px solid #E5E5E5',
                flexShrink: 0,
              }}
            >
              <a
                href="/"
                onClick={handleHome}
                style={{ display: 'inline-flex', alignItems: 'center', maxWidth: 'calc(100% - 44px)' }}
              >
                <img
                  src={BRAND.logoOnLight}
                  alt={BRAND.name}
                  width={logoWidthFor(34)}
                  height={34}
                  decoding="async"
                  style={{ height: 34, width: 'auto', display: 'block' }}
                />
              </a>
              <button
                type="button"
                aria-label={pickLang({ en: 'Close menu', fil: 'Isara ang menu', ceb: 'Isira ang menu', ilo: 'Iserra ti menu' }, lang)}
                onClick={() => setOpen(false)}
                style={{
                  width: 44,
                  height: 44,
                  marginRight: -10,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'transparent',
                  border: 'none',
                  color: '#111',
                  fontSize: 21,
                  lineHeight: 1,
                  cursor: 'pointer',
                }}
              >
                ×
              </button>
            </div>

            {/* Search -> Language -> Subscribe */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                paddingBottom: 16,
                borderBottom: '1px solid #E5E5E5',
                flexShrink: 0,
              }}
            >
              {onOpenSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpenSearch();
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    width: '100%',
                    minHeight: 40,
                    border: 'none',
                    background: 'transparent',
                    color: '#111',
                    fontFamily: 'inherit',
                    fontWeight: 500,
                    fontSize: 14,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                    cursor: 'pointer',
                    boxSizing: 'border-box',
                  }}
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="11" cy="11" r="8" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                  {pickLang({ en: 'Search', fil: 'Hanapin', ceb: 'Pangitaa', ilo: 'Biroken' }, lang)}
                </button>
              )}

              <div style={{ position: 'relative' }}>
                <button
                  type="button"
                  onClick={() => setLangOpen((prev) => !prev)}
                  aria-expanded={langOpen}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    width: '100%',
                    minHeight: 44,
                    padding: '0 14px',
                    border: '1px solid #D4D4D4',
                    background: '#fff',
                    color: '#111',
                    fontFamily: 'inherit',
                    fontSize: 14,
                    cursor: 'pointer',
                    boxSizing: 'border-box',
                  }}
                >
                  <span>
                    <strong style={{ fontWeight: 600 }}>
                      {pickLang({ en: 'Language:', fil: 'Wika:', ceb: 'Pinulongan:', ilo: 'Lengguahe:' }, lang)}
                    </strong>{' '}
                    {(LANG_OPTIONS.find((opt) => opt.code === lang) ?? LANG_OPTIONS[0]).label}
                  </span>
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    style={{
                      transform: langOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                      transition: 'transform 150ms ease',
                    }}
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>
                {langOpen && (
                  <div
                    style={{
                      position: 'absolute',
                      top: '100%',
                      left: 0,
                      right: 0,
                      zIndex: 20,
                      border: '1px solid #D4D4D4',
                      borderTop: 'none',
                      background: '#fff',
                      boxShadow: '0 8px 20px rgba(0, 0, 0, 0.1)',
                    }}
                  >
                    {LANG_OPTIONS.map((opt, idx) => (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={handleLang(opt.code)}
                        aria-pressed={lang === opt.code}
                        style={{
                          display: 'block',
                          width: '100%',
                          textAlign: 'left',
                          padding: '10px 14px',
                          border: 'none',
                          borderBottom: idx < LANG_OPTIONS.length - 1 ? '1px solid #F0F0F0' : 'none',
                          background: lang === opt.code ? '#F4F6FA' : '#fff',
                          color: lang === opt.code ? ACCENT : '#111',
                          fontFamily: 'inherit',
                          fontWeight: lang === opt.code ? 600 : 400,
                          fontSize: 14,
                          cursor: 'pointer',
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <a
                href="/newsletter"
                className="btn-press"
                onClick={handleNavigatePath('/newsletter')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '100%',
                  minHeight: 44,
                  background: ACCENT,
                  color: '#fff',
                  fontWeight: 600,
                  fontSize: 14,
                  boxSizing: 'border-box',
                }}
              >
                {t.subscribe}
              </a>

              <a
                href="/volunteer"
                className="btn-press"
                onClick={handleNavigatePath('/volunteer')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '100%',
                  minHeight: 42,
                  border: '1px solid #D4D4D4',
                  background: '#fff',
                  color: '#111',
                  fontWeight: 600,
                  fontSize: 14,
                  boxSizing: 'border-box',
                }}
              >
                {pickLang({ en: 'Volunteer', fil: 'Magboluntaryo', ceb: 'Moboluntaryo', ilo: 'Agboluntaryo' }, lang)}
              </a>
            </div>

            {/* Article categories */}
            <nav
              aria-label={pickLang({ en: 'Categories', fil: 'Mga Kategorya', ceb: 'Mga Kategorya', ilo: 'Dagiti Kategoria' }, lang)}
              style={{ flexShrink: 0 }}
            >
              <p
                style={{
                  margin: '0 0 6px',
                  paddingBottom: 8,
                  borderBottom: '1px solid #111',
                  fontSize: 13,
                  fontWeight: 700,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  color: ACCENT,
                }}
              >
                {pickLang({ en: 'Categories', fil: 'Mga Kategorya', ceb: 'Mga Kategorya', ilo: 'Dagiti Kategoria' }, lang)}
              </p>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <a
                  href="/"
                  aria-current={currentSection === '/' ? 'page' : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    setOpen(false);
                    onBackHome?.();
                  }}
                  style={{
                    padding: '11px 0',
                    borderBottom: '1px solid #F0F0F0',
                    fontSize: 15,
                    fontWeight: currentSection === '/' ? 800 : 500,
                    color: currentSection === '/' ? ACCENT : '#111',
                  }}
                >
                  {pickLang({ en: 'Home', fil: 'Tahanan', ceb: 'Balay', ilo: 'Pagtaengan' }, lang)}
                </a>
                <a
                  href="/category"
                  aria-current={currentSection === '/category' ? 'page' : undefined}
                  onClick={handleNavigatePath('/category')}
                  style={{
                    padding: '11px 0',
                    borderBottom: '1px solid #F0F0F0',
                    fontSize: 15,
                    fontWeight: currentSection === '/category' ? 800 : 500,
                    color: currentSection === '/category' ? ACCENT : '#111',
                  }}
                >
                  {pickLang({ en: 'Articles', fil: 'Artikulo', ceb: 'Artikulo', ilo: 'Artikulo' }, lang)}
                </a>

                {TOP_NAV_CATEGORIES.map((slug) => {
                  const cat = getCategoryBySlug(slug);
                  if (!cat) return null;
                  return (
                    <a
                      key={cat.slug}
                      href={`/category/${cat.slug}`}
                      aria-current={currentSection === `/category/${cat.slug}` ? 'page' : undefined}
                      onClick={handleCategory(cat.slug)}
                      style={{
                        padding: '11px 0',
                        borderBottom: '1px solid #F0F0F0',
                        fontSize: 15,
                        fontWeight: currentSection === `/category/${cat.slug}` ? 800 : 500,
                        color: currentSection === `/category/${cat.slug}` ? ACCENT : '#111',
                      }}
                    >
                      {pickLang(cat.label, lang)}
                    </a>
                  );
                })}
                {onOpenCivicTools && (
                  <a
                    href="/civictools"
                    aria-current={currentSection === '/civictools' ? 'page' : undefined}
                    onClick={handleNavigatePath('/civictools')}
                    style={{
                      padding: '11px 0',
                      borderBottom: '1px solid #F0F0F0',
                      fontSize: 15,
                      fontWeight: currentSection === '/civictools' ? 800 : 500,
                      color: currentSection === '/civictools' ? ACCENT : '#111',
                    }}
                  >
                    Civic Tool &amp; CSO
                  </a>
                )}
              </div>
            </nav>

            {onOpenCivicTools && (
              <nav
                aria-label={pickLang({ en: 'Directory', fil: 'Direktoryo', ceb: 'Direktoryo', ilo: 'Direktorio' }, lang)}
                style={{ marginTop: 12, flexShrink: 0 }}
              >
                <p
                  style={{
                    margin: '0 0 6px',
                    paddingBottom: 8,
                    borderBottom: '1px solid #111',
                    fontSize: 13,
                    fontWeight: 700,
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                    color: ACCENT,
                  }}
                >
                  {pickLang({ en: 'Directory', fil: 'Direktoryo', ceb: 'Direktoryo', ilo: 'Direktorio' }, lang)}
                </p>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <a
                    href="/civictools?kind=project"
                    onClick={handleNavigatePath('/civictools?kind=project')}
                    style={{
                      padding: '11px 0',
                      borderBottom: '1px solid #F0F0F0',
                      fontSize: 15,
                      fontWeight: 500,
                      color: '#111',
                    }}
                  >
                    {pickLang({ en: 'Civic Tech Tools', fil: 'Mga Civic Tech Tool', ceb: 'Mga Civic Tech Tool', ilo: 'Dagiti Civic Tech Tool' }, lang)}
                  </a>
                  <a
                    href="/civictools?kind=cso"
                    onClick={handleNavigatePath('/civictools?kind=cso')}
                    style={{
                      padding: '11px 0',
                      borderBottom: '1px solid #F0F0F0',
                      fontSize: 15,
                      fontWeight: 500,
                      color: '#111',
                    }}
                  >
                    {pickLang({ en: 'CSO Listing', fil: 'Listahan ng mga CSO', ceb: 'Listahan sa mga CSO', ilo: 'Listaan dagiti CSO' }, lang)}
                  </a>
                  <a
                    href="/civictools/submit"
                    onClick={handleNavigatePath('/civictools/submit')}
                    style={{
                      padding: '11px 0',
                      borderBottom: '1px solid #F0F0F0',
                      fontSize: 15,
                      fontWeight: 500,
                      color: '#111',
                    }}
                  >
                    {pickLang({ en: 'Submit Project', fil: 'Mag-submit ng Proyekto', ceb: 'Isumiter ang Proyekto', ilo: 'Isumite ti Proyekto' }, lang)}
                  </a>
                </div>
              </nav>
            )}

            <div
              style={{
                marginTop: 4,
                paddingTop: 16,
                borderTop: '1px solid #E5E5E5',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                gap: 10,
                flexShrink: 0,
              }}
            >
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  color: '#555',
                }}
              >
                {t.footer.social}
              </span>
              <ul
                style={{
                  listStyle: 'none',
                  margin: 0,
                  padding: 0,
                  display: 'flex',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 8,
                }}
                aria-label={t.footer.social}
              >
                {SOCIAL_LINKS.map(({ id, label, url }) => (
                  <li key={id}>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${BRAND.name} ${t.footer.socialOn} ${label}`}
                      title={label}
                      style={{
                        width: 36,
                        height: 36,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        border: '1px solid #D4D8E0',
                        borderRadius: '50%',
                        color: '#222',
                        background: '#fff',
                      }}
                    >
                      <SocialIcon id={id} />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>,
          document.body
        )}
    </>
  );
}
