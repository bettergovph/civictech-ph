import { Show, UserButton, useUser } from '@clerk/react';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import {
  ARTICLE_SUBCATEGORIES,
  TOP_NAV_CATEGORIES,
  getCategoryBySlug,
  type CategorySlug,
} from '../data/articles';
import { BRAND, logoWidthFor } from '../brand';
import { LANG_OPTIONS, pickLang, type Lang } from '../data/i18n';
import { MobileAuthButton, MobileMenu } from './MobileMenu';
import { SearchModal } from './SearchModal';

const ACCENT = '#0A44BD';
const HAS_CLERK = Boolean(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY);

const CLERK_THEME = {
  variables: {
    colorPrimary: ACCENT,
    colorText: '#111111',
    colorTextSecondary: '#555555',
    fontFamily: 'var(--font-sans)',
    fontSize: '14px',
    borderRadius: '0px',
  },
  elements: {
    userButtonPopoverCard: {
      borderRadius: '0px',
      border: '1px solid #E5E5E5',
      boxShadow: '0 12px 32px rgba(0, 0, 0, 0.12)',
    },
    userButtonPopoverActionButton: {
      borderRadius: '0px',
      fontSize: '14px',
    },
  },
} as const;

const USER_PROFILE_PROPS = {
  appearance: {
    variables: {
      colorPrimary: ACCENT,
      colorText: '#111111',
      colorTextSecondary: '#555555',
      fontFamily: 'var(--font-sans)',
      fontSize: '14px',
      borderRadius: '0px',
    },
    elements: {
      cardBox: {
        borderRadius: '0px',
        border: '1px solid #E5E5E5',
        boxShadow: '0 16px 48px rgba(0, 0, 0, 0.16)',
      },
      headerTitle: {
        fontFamily: 'var(--font-sans)',
        fontWeight: 600,
      },
      navbarButton: {
        borderRadius: '0px',
        fontSize: '14px',
      },
      formButtonPrimary: {
        borderRadius: '0px',
        fontSize: '14px',
      },
    },
  },
} as const;

function AdminUserButton({ lang }: { lang: Lang }) {
  const { user } = useUser();
  const role = String(
    (user?.publicMetadata as { role?: string } | undefined)?.role || ''
  ).toLowerCase();
  const canWrite = role === 'admin' || role === 'editor' || role === 'writer';
  const isReviewer = role === 'reviewer';
  const canPublish = role === 'admin' || role === 'editor';
  const isAdmin = role === 'admin';

  const navigateTo = (path: string) => {
    window.history.pushState(null, '', path);
    window.dispatchEvent(new PopStateEvent('popstate'));
    window.scrollTo({ top: 0 });
  };

  return (
    <UserButton
      appearance={CLERK_THEME}
      userProfileProps={USER_PROFILE_PROPS}
      userProfileMode="navigation"
      userProfileUrl="/profile"
    >
      {(canWrite || isReviewer || canPublish || isAdmin) && (
        <UserButton.MenuItems>
          {isReviewer && (
            <UserButton.Action
              label="Review Queue"
              labelIcon={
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
                >
                  <path d="M9 11l3 3L22 4" />
                  <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                </svg>
              }
              onClick={() => navigateTo('/archive/pending')}
            />
          )}
          {canWrite && (
            <UserButton.Action
              label="Newsroom"
              labelIcon={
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
                >
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z" />
                </svg>
              }
              onClick={() => navigateTo('/write')}
            />
          )}
          {canWrite && (
            <UserButton.Action
              label="API Keys & MCP"
              labelIcon={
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
                >
                  <circle cx="7.5" cy="15.5" r="5.5" />
                  <path d="m21 2-9.6 9.6" />
                  <path d="m15.5 7.5 3 3L22 7l-3-3" />
                </svg>
              }
              onClick={() => navigateTo('/profile/api')}
            />
          )}
          {canPublish && (
            <UserButton.Action
              label="Newsletter"
              labelIcon={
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
                >
                  <rect width="20" height="16" x="2" y="4" rx="2" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
              }
              onClick={() => navigateTo('/profile/newsletter')}
            />
          )}
          {isAdmin && (
            <UserButton.Action
              label={lang === 'en' ? 'Team Roles' : 'Mga Papel ng Team'}
              labelIcon={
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
                >
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              }
              onClick={() => navigateTo('/profile/roles')}
            />
          )}
          {isAdmin && (
            <UserButton.Action
              label={lang === 'en' ? 'Volunteer Signups' : 'Mga Nagboluntaryo'}
              labelIcon={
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
                >
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              }
              onClick={() => navigateTo('/profile/volunteers')}
            />
          )}
          {isAdmin && (
            <UserButton.Action
              label={lang === 'en' ? 'Contact Inquiries' : 'Mga Mensahe sa Contact'}
              labelIcon={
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
                >
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                  <polyline points="22,6 12,13 2,6" />
                </svg>
              }
              onClick={() => navigateTo('/inquiries')}
            />
          )}
        </UserButton.MenuItems>
      )}
    </UserButton>
  );
}

interface SiteHeaderProps {
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  onBackHome: () => void;
  onOpenCategory: (slug: CategorySlug) => void;
  onOpenCivicTools: () => void;
  onSubscribe?: () => void;
  activeCategory?: CategorySlug;
}

export function SiteHeader({
  lang,
  onLangChange,
  onBackHome,
  onOpenCategory,
  onOpenCivicTools,
  onSubscribe,
  activeCategory,
}: SiteHeaderProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const langMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!langMenuOpen) return;
    const onDocClick = (e: globalThis.MouseEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLangMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [langMenuOpen]);

  const isArticleSubActive = Boolean(
    (window.location.pathname.startsWith('/article/') && activeCategory !== 'videos' && activeCategory !== 'events') ||
    (activeCategory && ARTICLE_SUBCATEGORIES.includes(activeCategory))
  );

  const handleOpenAuthPage = () => {
    window.history.pushState(null, '', '/login');
    window.dispatchEvent(new PopStateEvent('popstate'));
    window.scrollTo({ top: 0 });
  };

  const handleOpenArticle = (slug: string) => {
    const path = `/article/${slug}`;
    window.history.pushState(null, '', path);
    window.dispatchEvent(new PopStateEvent('popstate'));
    window.scrollTo({ top: 0 });
  };

  const handleBackHome = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    onBackHome();
  };

  const handleCategory = (slug: CategorySlug) => (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    onOpenCategory(slug);
  };

  const handleAllArticles = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    window.history.pushState(null, '', '/category');
    window.dispatchEvent(new PopStateEvent('popstate'));
    window.scrollTo({ top: 0 });
  };

  const handleSwitchLang = (next: Lang) => (e: MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    onLangChange(next);
    setLangMenuOpen(false);
  };
  const currentLangOption = LANG_OPTIONS.find((opt) => opt.code === lang) ?? LANG_OPTIONS[0];

  return (
    <>
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 40,
          borderBottom: '1px solid #E5E5E5',
          background: '#fff',
        }}
      >
        <a href="#main-content" className="skip-link">
          {pickLang({ en: 'Skip to content', fil: 'Tumuloy sa nilalaman', ceb: 'Laktaw sa sulod', ilo: 'Laktaw iti linaon' }, lang)}
        </a>
        <div className="site-header-inner">
          <MobileMenu
            lang={lang}
            onLangChange={onLangChange}
            onOpenCategory={onOpenCategory}
            onSubscribe={onSubscribe ?? onBackHome}
            onOpenSearch={() => setSearchOpen(true)}
            onOpenCivicTools={onOpenCivicTools}
            onBackHome={onBackHome}
          />

        {/* Brand */}
        <div className="site-brand">
          <a href="/" onClick={handleBackHome} className="site-brand-link">
            <img
              src={BRAND.logoOnLight}
              alt={BRAND.name}
              className="site-brand-logo"
              width={logoWidthFor(42)}
              height={42}
              decoding="async"
              fetchPriority="high"
            />
          </a>
        </div>

        {/* Desktop Navigation */}
        <nav aria-label="Sections" className="site-nav">
          <a
            href="/"
            onClick={handleBackHome}
            aria-current={window.location.pathname === '/' ? 'page' : undefined}
            style={{
              color: window.location.pathname === '/' ? ACCENT : undefined,
              fontWeight: window.location.pathname === '/' ? 800 : undefined,
              borderBottom:
                window.location.pathname === '/' ? `2px solid ${ACCENT}` : '2px solid transparent',
            }}
          >
            {lang === 'en' ? 'Home' : 'Tahanan'}
          </a>

          <a
            href="/category"
            onClick={handleAllArticles}
            aria-current={
              window.location.pathname === '/category' || isArticleSubActive ? 'page' : undefined
            }
            style={{
              color:
                window.location.pathname === '/category' || isArticleSubActive ? ACCENT : undefined,
              fontWeight:
                window.location.pathname === '/category' || isArticleSubActive ? 800 : undefined,
              borderBottom:
                window.location.pathname === '/category' || isArticleSubActive
                  ? `2px solid ${ACCENT}`
                  : '2px solid transparent',
            }}
          >
            {pickLang({ en: 'Articles', fil: 'Artikulo', ceb: 'Artikulo', ilo: 'Artikulo' }, lang)}
          </a>

          {TOP_NAV_CATEGORIES.map((slug) => {
            const cat = getCategoryBySlug(slug);
            if (!cat) return null;
            const isActive = activeCategory === cat.slug;
            const navLabel =
              cat.slug === 'videos'
                ? pickLang({ en: 'Videos', fil: 'Bidyo', ceb: 'Bidyo', ilo: 'Video' }, lang)
                : cat.slug === 'events'
                  ? pickLang({ en: 'Events', fil: 'Kaganapan', ceb: 'Hitabo', ilo: 'Pasamak' }, lang)
                  : pickLang(cat.label, lang);
            return (
              <a
                key={cat.slug}
                href={`/category/${cat.slug}`}
                onClick={handleCategory(cat.slug)}
                aria-current={isActive ? 'page' : undefined}
                style={{
                  color: isActive ? ACCENT : undefined,
                  fontWeight: isActive ? 800 : undefined,
                  borderBottom: isActive ? `2px solid ${ACCENT}` : '2px solid transparent',
                }}
              >
                {navLabel}
              </a>
            );
          })}

          <a
            href="/civictools"
            onClick={(e) => {
              e.preventDefault();
              onOpenCivicTools();
            }}
            aria-current={window.location.pathname === '/civictools' ? 'page' : undefined}
            style={{
              color: window.location.pathname === '/civictools' ? ACCENT : undefined,
              fontWeight: window.location.pathname === '/civictools' ? 800 : undefined,
              borderBottom:
                window.location.pathname === '/civictools'
                  ? `2px solid ${ACCENT}`
                  : '2px solid transparent',
            }}
          >
            Civic Tool &amp; CSO
          </a>

          <a
            href="/newsletter"
            onClick={(e) => {
              e.preventDefault();
              window.history.pushState(null, '', '/newsletter');
              window.dispatchEvent(new PopStateEvent('popstate'));
              window.scrollTo({ top: 0 });
            }}
            aria-current={window.location.pathname === '/newsletter' ? 'page' : undefined}
            style={{
              color: window.location.pathname === '/newsletter' ? ACCENT : undefined,
              fontWeight: window.location.pathname === '/newsletter' ? 800 : undefined,
              borderBottom:
                window.location.pathname === '/newsletter'
                  ? `2px solid ${ACCENT}`
                  : '2px solid transparent',
            }}
          >
            Newsletter
          </a>

          <a
            href="/volunteer"
            onClick={(e) => {
              e.preventDefault();
              window.history.pushState(null, '', '/volunteer');
              window.dispatchEvent(new PopStateEvent('popstate'));
              window.scrollTo({ top: 0 });
            }}
            aria-current={window.location.pathname === '/volunteer' ? 'page' : undefined}
            style={{
              color: window.location.pathname === '/volunteer' ? ACCENT : undefined,
              fontWeight: window.location.pathname === '/volunteer' ? 800 : undefined,
              borderBottom:
                window.location.pathname === '/volunteer'
                  ? `2px solid ${ACCENT}`
                  : '2px solid transparent',
            }}
          >
            {pickLang({ en: 'Volunteer', fil: 'Magboluntaryo', ceb: 'Moboluntaryo', ilo: 'Agboluntaryo' }, lang)}
          </a>
        </nav>

        {/* Desktop Right Actions (GovInsider layout: Search, Language, Login / Sign Up) */}
        <div className="site-actions">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="site-search-link"
            style={{ background: 'transparent', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit' }}
            aria-label={lang === 'en' ? 'Open search' : 'Buksan ang paghahanap'}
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
            <span>{pickLang({ en: 'Search', fil: 'Hanapin', ceb: 'Pangitaa', ilo: 'Biroken' }, lang)}</span>
          </button>

          <div ref={langMenuRef} style={{ position: 'relative' }}>
            <button
              type="button"
              onClick={() => setLangMenuOpen((prev) => !prev)}
              className="site-lang-btn"
              aria-haspopup="menu"
              aria-expanded={langMenuOpen}
              aria-label={`Language: ${currentLangOption.label}`}
              title={`Language: ${currentLangOption.label}`}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="10" />
                <path d="M2 12h20" />
                <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
              </svg>
              <span>{currentLangOption.shortLabel}</span>
              <span aria-hidden="true" style={{ fontSize: 10, color: '#666' }}>
                ▾
              </span>
            </button>
            {langMenuOpen && (
              <div
                role="menu"
                aria-label="Select language"
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 6px)',
                  right: 0,
                  minWidth: 140,
                  background: '#fff',
                  border: '1px solid #D4D4D4',
                  boxShadow: '0 8px 20px rgba(0,0,0,0.1)',
                  zIndex: 60,
                }}
              >
                {LANG_OPTIONS.map((opt, idx) => {
                  const active = lang === opt.code;
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      role="menuitemradio"
                      aria-checked={active}
                      onClick={handleSwitchLang(opt.code)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        width: '100%',
                        padding: '9px 12px',
                        border: 'none',
                        borderBottom: idx < LANG_OPTIONS.length - 1 ? '1px solid #F0F0F0' : 'none',
                        background: active ? '#F4F6FA' : '#fff',
                        color: active ? ACCENT : '#111',
                        fontFamily: 'inherit',
                        fontSize: 13,
                        fontWeight: active ? 700 : 500,
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                    >
                      <span>{opt.label}</span>
                      <span style={{ fontSize: 11, color: '#666' }}>{opt.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {HAS_CLERK ? (
            <>
              <Show when="signed-out">
                <a
                  href="/login"
                  onClick={(e) => {
                    e.preventDefault();
                    handleOpenAuthPage();
                  }}
                  className="site-auth-btn"
                >
                  {pickLang({ en: 'Login / Sign up', fil: 'Mag-login', ceb: 'Mag-login', ilo: 'Ag-login' }, lang)}
                </a>
              </Show>
              <Show when="signed-in">
                <AdminUserButton lang={lang} />
              </Show>
            </>
          ) : (
            <a
              href="/login"
              onClick={(e) => {
                e.preventDefault();
                handleOpenAuthPage();
              }}
              className="site-auth-btn"
            >
              {lang === 'en' ? 'Login / Sign up' : 'Mag-login'}
            </a>
          )}
        </div>

        {HAS_CLERK ? (
          <>
            <Show when="signed-out">
              <MobileAuthButton lang={lang} onClick={handleOpenAuthPage} />
            </Show>
            <Show when="signed-in">
              <div className="mobile-user-btn">
                <AdminUserButton lang={lang} />
              </div>
            </Show>
          </>
        ) : (
          <MobileAuthButton lang={lang} onClick={handleOpenAuthPage} />
        )}
      </div>
    </header>

    <SearchModal
      open={searchOpen}
      lang={lang}
      onClose={() => setSearchOpen(false)}
      onOpenArticle={handleOpenArticle}
      onOpenCivicTools={onOpenCivicTools}
    />
  </>
  );
}
