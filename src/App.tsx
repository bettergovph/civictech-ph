import { AuthenticateWithRedirectCallback } from '@clerk/react';
import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import {
  ARTICLES,
  CATEGORIES,
  getCategoryBySlug,
  type CategorySlug,
} from './data/articles';
import { readCachedD1Articles } from './data/articlesCache';
import type { Lang } from './data/i18n';
import { INFO_PAGES, type InfoPageSlug } from './data/infoPages';
import { applyDocumentSeo, ROUTE_SEO } from './data/seo';
import { Footer } from './components/Footer';
import { SiteHeader } from './components/SiteHeader';
import { ArticlePage } from './pages/ArticlePage';
import { AuthPage } from './pages/AuthPage';
import { AuthorPage } from './pages/AuthorPage';
import { CategoryPage } from './pages/CategoryPage';
import { ContactPage } from './pages/ContactPage';
import { VolunteerPage } from './pages/VolunteerPage';
import { DirectoryPage } from './pages/DirectoryPage';
import { HomePage } from './pages/HomePage';
import { InfoPage } from './pages/InfoPage';
import { NewsletterPage } from './pages/NewsletterPage';
import type { ProfileSection } from './pages/ProfilePage';
import type { ArchiveFilter, WriteTab } from './pages/WritePage';
import { SubmitPage } from './pages/SubmitPage';

// Staff-only studios are split into their own chunks so readers never download them.
const WritePage = lazy(() => import('./pages/WritePage').then((m) => ({ default: m.WritePage })));
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);

function RouteFallback({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={<div aria-busy="true" style={{ minHeight: '100vh', background: '#fff' }} />}
    >
      {children}
    </Suspense>
  );
}

type RouteState =
  | { kind: 'home' }
  | { kind: 'civictools' }
  | { kind: 'submit' }
  | { kind: 'auth'; mode: 'login' | 'signup' }
  | { kind: 'profile'; section?: ProfileSection }
  | { kind: 'write'; tab?: WriteTab; filter?: ArchiveFilter }
  | { kind: 'sso-callback' }
  | { kind: 'category'; slug: CategorySlug | 'all' }
  | { kind: 'article'; slug: string }
  | { kind: 'author'; slug: string }
  | { kind: 'contact' }
  | { kind: 'volunteer' }
  | { kind: 'newsletter' }
  | { kind: 'info'; slug: InfoPageSlug }
  | { kind: 'not-found' };

function getRouteFromPath(): RouteState {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/') return { kind: 'home' };
  if (path === '/sso-callback') return { kind: 'sso-callback' };
  if (path === '/profile') {
    const panel = new URLSearchParams(window.location.search).get('panel');
    if (panel === 'api') return { kind: 'profile', section: 'api' };
    if (panel === 'team' || panel === 'roles') return { kind: 'profile', section: 'roles' };
    if (panel === 'volunteers') return { kind: 'profile', section: 'volunteers' };
    if (panel === 'inquiries') return { kind: 'profile', section: 'inquiries' };
    if (panel === 'newsletter') return { kind: 'profile', section: 'newsletter' };
    return { kind: 'profile' };
  }
  if (path === '/profile/api') return { kind: 'profile', section: 'api' };
  if (path === '/profile/roles') return { kind: 'profile', section: 'roles' };
  if (path === '/profile/volunteers') return { kind: 'profile', section: 'volunteers' };
  if (path === '/profile/inquiries' || path === '/inquiries') {
    return { kind: 'profile', section: 'inquiries' };
  }
  if (path === '/profile/newsletter') return { kind: 'profile', section: 'newsletter' };
  if (path === '/write') return { kind: 'write', tab: 'write' };
  if (path === '/seeder') return { kind: 'write', tab: 'seeder' };
  if (path === '/stories') return { kind: 'write', tab: 'stories' };
  if (path === '/bookmarks') return { kind: 'write', tab: 'bookmarks' };
  if (path === '/archive') return { kind: 'write', tab: 'archive', filter: 'all' };
  if (path === '/archive/pending') return { kind: 'write', tab: 'archive', filter: 'pending_review' };
  if (path === '/archive/ready') return { kind: 'write', tab: 'archive', filter: 'ready_to_publish' };
  if (path === '/archive/draft') return { kind: 'write', tab: 'archive', filter: 'draft' };
  if (path === '/archive/published') return { kind: 'write', tab: 'archive', filter: 'published' };
  if (path === '/contact') return { kind: 'contact' };
  if (path === '/volunteer') return { kind: 'volunteer' };
  if (path === '/newsletter') return { kind: 'newsletter' };
  if (path === '/login') return { kind: 'auth', mode: 'login' };
  if (path === '/signup') return { kind: 'auth', mode: 'signup' };
  if (path === '/civictools/submit') return { kind: 'submit' };
  if (path === '/civictools') return { kind: 'civictools' };
  if (
    path === '/mission' ||
    path === '/editorial-standards' ||
    path === '/corrections' ||
    path === '/privacy' ||
    path === '/terms'
  ) {
    return { kind: 'info', slug: path.slice(1) as InfoPageSlug };
  }
  if (path.startsWith('/article/')) {
    return { kind: 'article', slug: path.slice('/article/'.length) };
  }
  if (path.startsWith('/author/')) {
    return { kind: 'author', slug: path.slice('/author/'.length) };
  }
  if (path === '/category') return { kind: 'category', slug: 'all' };
  if (path.startsWith('/category/')) {
    const slug = path.slice('/category/'.length);
    const cat = getCategoryBySlug(slug);
    if (cat) return { kind: 'category', slug: cat.slug };
  }
  return { kind: 'not-found' };
}

export function getInitialLang(): Lang {
  try {
    const saved = window.localStorage.getItem('civictech-lang');
    if (saved === 'fil' || saved === 'en' || saved === 'ceb' || saved === 'ilo') return saved;
  } catch {
    // ignore storage access errors
  }
  return 'en';
}

export function App({ onLanguageChange }: { onLanguageChange?: (lang: Lang) => void } = {}) {
  const [route, setRoute] = useState<RouteState>(getRouteFromPath);
  const [lang, setLang] = useState<Lang>(getInitialLang);

  useEffect(() => {
    if (route.kind === 'sso-callback') return;
    if (route.kind === 'newsletter') {
      applyDocumentSeo(
        {
          path: '/newsletter',
          title: {
            en: 'Newsletter & About — CivicTech Journal',
            fil: 'Newsletter at Tungkol — CivicTech Journal',
          },
          description: {
            en: 'Subscribe to The CivicTech Journal Weekly and learn about the mission and vision of CivicTech Journal by BetterGov.ph.',
            fil: 'Mag-subscribe sa The CivicTech Journal Weekly at alamin ang misyon at bisyon ng CivicTech Journal ng BetterGov.ph.',
          },
          type: 'website',
        },
        lang
      );
      return;
    }
    if (route.kind === 'not-found') {
      applyDocumentSeo(
        {
          path: window.location.pathname,
          title: {
            en: 'Page not found — CivicTech Journal',
            fil: 'Hindi nahanap ang pahina — CivicTech Journal',
          },
          description: ROUTE_SEO.home.description,
          type: 'website',
          noindex: true,
        },
        lang
      );
      return;
    }
    if (route.kind === 'info') {
      const info = INFO_PAGES[route.slug];
      applyDocumentSeo(
        {
          path: `/${info.slug}`,
          title: {
            en: `${info.title.en} — CivicTech Journal`,
            fil: `${info.title.fil} — CivicTech Journal`,
          },
          description: info.deck,
          type: 'website',
        },
        lang
      );
      return;
    }
    if (route.kind === 'category') {
      if (route.slug === 'all') {
        applyDocumentSeo(
          {
            path: '/category',
            title: {
              en: 'All Articles — CivicTech Journal',
              fil: 'Lahat ng Artikulo — CivicTech Journal',
            },
            description: {
              en: 'All published reporting, explainers, and analysis across every CivicTech Journal section.',
              fil: 'Lahat ng nailathalang ulat, paliwanag, at pagsusuri sa bawat seksyon ng CivicTech Journal.',
            },
            type: 'website',
          },
          lang
        );
        return;
      }
      const cat = getCategoryBySlug(route.slug) ?? CATEGORIES[0];
      applyDocumentSeo(
        {
          path: `/category/${cat.slug}`,
          title: {
            en: `${cat.label.en} — CivicTech Journal`,
            fil: `${cat.label.fil} — CivicTech Journal`,
          },
          description: cat.description,
          type: 'website',
        },
        lang
      );
      return;
    }
    if (route.kind === 'contact') {
      applyDocumentSeo(
        {
          path: '/contact',
          title: {
            en: 'Contact & News Tips — CivicTech Journal',
            fil: 'Makipag-ugnayan — CivicTech Journal',
          },
          description: {
            en: 'Send a story tip, correction, or inquiry to the CivicTech Journal editorial team.',
            fil: 'Magpadala ng tip sa balita, pagwawasto, o tanong sa patnugutan ng CivicTech Journal.',
          },
          type: 'website',
        },
        lang
      );
      return;
    }
    if (route.kind === 'volunteer') {
      applyDocumentSeo(
        {
          path: '/volunteer',
          title: {
            en: 'Volunteer — CivicTech Journal',
            fil: 'Magboluntaryo — CivicTech Journal',
          },
          description: {
            en: 'Sign up as a volunteer writer, reporter, or researcher with CivicTech Journal by BetterGov.ph.',
            fil: 'Mag-sign up bilang boluntaryong manunulat, reporter, o mananaliksik sa CivicTech Journal ng BetterGov.ph.',
          },
          type: 'website',
        },
        lang
      );
      return;
    }
    if (route.kind === 'author') {
      applyDocumentSeo(
        {
          path: `/author/${route.slug}`,
          title: {
            en: 'Author Archive — CivicTech Journal',
            fil: 'Arkibo ng May-akda — CivicTech Journal',
          },
          description: {
            en: 'Stories and reporting from CivicTech Journal contributors.',
            fil: 'Mga artikulo at ulat mula sa mga tagapag-ambag ng CivicTech Journal.',
          },
          type: 'website',
        },
        lang
      );
      return;
    }
    if (route.kind === 'article') {
      const cached = readCachedD1Articles()?.find((a) => a.slug === route.slug);
      const art = cached ?? ARTICLES.find((a) => a.slug === route.slug);
      applyDocumentSeo(
        art
          ? {
              path: `/article/${art.slug}`,
              title: {
                en: `${art.title.en} — CivicTech Journal`,
                fil: `${art.title.fil} — CivicTech Journal`,
              },
              description: art.deck,
              type: 'article',
            }
          : {
              path: `/article/${route.slug}`,
              title: {
                en: 'CivicTech Journal — By BetterGov.ph',
                fil: 'CivicTech Journal — Ng BetterGov.ph',
              },
              description: ROUTE_SEO.home.description,
              type: 'article',
            },
        lang
      );
      return;
    }
    if (route.kind === 'write') {
      const archivePath =
        route.tab === 'bookmarks'
          ? '/bookmarks'
          : route.tab === 'stories'
            ? '/stories'
            : route.tab === 'seeder'
            ? '/seeder'
            : route.tab === 'archive'
              ? route.filter === 'pending_review'
                ? '/archive/pending'
                : route.filter === 'ready_to_publish'
                  ? '/archive/ready'
                  : route.filter === 'draft'
                  ? '/archive/draft'
                  : route.filter === 'published'
                    ? '/archive/published'
                    : '/archive'
              : '/write';
      applyDocumentSeo(
        {
          path: archivePath,
          title: {
            en:
              route.tab === 'bookmarks'
                ? 'Bookmarked Topics — CivicTech Journal'
                : route.tab === 'stories'
                  ? 'Story Board — CivicTech Journal'
                  : route.tab === 'seeder'
                  ? 'Topic Seeder — CivicTech Journal'
                  : route.tab === 'archive'
                    ? 'Newsroom Archive — CivicTech Journal'
                    : 'Newsroom Studio — CivicTech Journal',
            fil:
              route.tab === 'bookmarks'
                ? 'Mga Naka-bookmark na Paksa — CivicTech Journal'
                : route.tab === 'seeder'
                  ? 'Topic Seeder — CivicTech Journal'
                  : route.tab === 'archive'
                    ? 'Arkibo ng Newsroom — CivicTech Journal'
                    : 'Newsroom Studio — CivicTech Journal',
          },
          description: {
            en: 'Publish and manage CivicTech Journal by BetterGov.ph articles.',
            fil: 'Mag-publish at pamahalaan ang mga artikulo sa CivicTech Journal.',
          },
          type: 'website',
          noindex: true,
        },
        lang
      );
      return;
    }
    if (route.kind === 'profile') {
      const sectionMeta: Record<ProfileSection, { en: string; fil: string }> = {
        api: { en: 'API Keys & MCP', fil: 'Mga API Key at MCP' },
        roles: { en: 'Team Roles', fil: 'Mga Role ng Team' },
        volunteers: { en: 'Volunteer Signups', fil: 'Mga Nagboluntaryo' },
        inquiries: { en: 'Contact Inquiries', fil: 'Mga Mensahe sa Contact' },
        newsletter: { en: 'Newsletter Studio', fil: 'Studio ng Newsletter' },
      };
      const sub = route.section ? sectionMeta[route.section] : null;
      applyDocumentSeo(
        {
          path:
            route.section === 'inquiries'
              ? '/inquiries'
              : route.section
                ? `/profile/${route.section}`
                : '/profile',
          title: {
            en: sub ? `${sub.en} — CivicTech Journal` : 'Account Profile — CivicTech Journal',
            fil: sub ? `${sub.fil} — CivicTech Journal` : 'Profile ng Account — CivicTech Journal',
          },
          description: {
            en: 'Manage your CivicTech Journal by BetterGov.ph reader account and preferences.',
            fil: 'Pamahalaan ang iyong CivicTech Journal ng BetterGov.ph account.',
          },
          type: 'website',
          noindex: true,
        },
        lang
      );
      return;
    }
    if (route.kind === 'auth') {
      applyDocumentSeo(
        {
          path: route.mode === 'login' ? '/login' : '/signup',
          title: {
            en:
              route.mode === 'login'
                ? 'Login — CivicTech Journal'
                : 'Sign up — CivicTech Journal',
            fil:
              route.mode === 'login'
                ? 'Mag-login — CivicTech Journal'
                : 'Mag-sign up — CivicTech Journal',
          },
          description: {
            en: 'Sign in or create a CivicTech Journal by BetterGov.ph reader account.',
            fil: 'Mag-sign in o gumawa ng CivicTech Journal ng BetterGov.ph account.',
          },
          type: 'website',
          noindex: true,
        },
        lang
      );
      return;
    }
    applyDocumentSeo(ROUTE_SEO[route.kind], lang);
  }, [route, lang]);

  useEffect(() => {
    const onPopState = () => setRoute(getRouteFromPath());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleLangChange = (nextLang: Lang) => {
    setLang(nextLang);
    onLanguageChange?.(nextLang);
    try {
      window.localStorage.setItem('civictech-lang', nextLang);
    } catch {
      // ignore storage access errors
    }
  };

  const navigate = (next: RouteState, hash?: string) => {
    let targetPath = '/';
    if (next.kind === 'civictools') targetPath = '/civictools';
    else if (next.kind === 'submit') targetPath = '/civictools/submit';
    else if (next.kind === 'sso-callback') targetPath = '/sso-callback';
    else if (next.kind === 'profile') {
      targetPath =
        next.section === 'inquiries'
          ? '/inquiries'
          : next.section
            ? `/profile/${next.section}`
            : '/profile';
    }
    else if (next.kind === 'write') {
      if (next.tab === 'bookmarks') {
        targetPath = '/bookmarks';
      } else if (next.tab === 'stories') {
        targetPath = '/stories';
      } else if (next.tab === 'seeder') {
        targetPath = '/seeder';
      } else if (next.tab === 'archive') {
        targetPath =
          next.filter === 'pending_review'
            ? '/archive/pending'
            : next.filter === 'ready_to_publish'
              ? '/archive/ready'
              : next.filter === 'draft'
              ? '/archive/draft'
              : next.filter === 'published'
                ? '/archive/published'
                : '/archive';
      } else {
        targetPath = '/write';
      }
    }
    else if (next.kind === 'auth') targetPath = next.mode === 'login' ? '/login' : '/signup';
    else if (next.kind === 'contact') targetPath = '/contact';
    else if (next.kind === 'volunteer') targetPath = '/volunteer';
    else if (next.kind === 'newsletter') targetPath = '/newsletter';
    else if (next.kind === 'author') targetPath = `/author/${next.slug}`;
    else if (next.kind === 'info') targetPath = next.slug === 'volunteer' ? '/volunteer' : `/${next.slug}`;
    else if (next.kind === 'category') {
      targetPath = next.slug === 'all' ? '/category' : `/category/${next.slug}`;
    }
    else if (next.kind === 'article') {
      targetPath = `/article/${next.slug}`;
    }

    const fullUrl = hash ? `${targetPath}${hash}` : targetPath;
    if (window.location.pathname + window.location.hash !== fullUrl) {
      window.history.pushState(null, '', fullUrl);
    }
    setRoute(next.kind === 'info' && next.slug === 'volunteer' ? { kind: 'volunteer' } : next);
    if (hash) {
      requestAnimationFrame(() => {
        document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' });
      });
    } else {
      window.scrollTo({ top: 0 });
    }
  };

  if (route.kind === 'sso-callback') {
    return (
      <div
        style={{
          minHeight: '60vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'var(--font-sans)',
          fontSize: 14,
          color: '#555',
        }}
      >
        <AuthenticateWithRedirectCallback signInUrl="/login" signUpUrl="/signup" secondFactorUrl="/login" resetPasswordUrl="/login" signInForceRedirectUrl="/" signUpForceRedirectUrl="/" />
      </div>
    );
  }

  if (route.kind === 'write') {
    return (
      <RouteFallback>
        <WritePage
          lang={lang}
          initialTab={route.tab}
          initialArchiveFilter={route.filter}
          onRouteTabChange={(tab, filter) => navigate({ kind: 'write', tab, filter })}
          onLangChange={handleLangChange}
          onBackHome={() => navigate({ kind: 'home' })}
          onOpenCivicTools={() => navigate({ kind: 'civictools' })}
          onOpenSubmit={(hash) => navigate({ kind: 'submit' }, hash)}
          onOpenCategory={(slug) => navigate({ kind: 'category', slug })}
          onOpenInfo={(slug) => navigate({ kind: 'info', slug })}
          onOpenArticle={(slug) => navigate({ kind: 'article', slug })}
          onOpenLogin={() => navigate({ kind: 'auth', mode: 'login' })}
        />
      </RouteFallback>
    );
  }

  if (route.kind === 'profile') {
    return (
      <RouteFallback>
        <ProfilePage
          section={route.section}
          lang={lang}
          onLangChange={handleLangChange}
          onBackHome={() => navigate({ kind: 'home' })}
          onOpenCivicTools={() => navigate({ kind: 'civictools' })}
          onOpenSubmit={(hash) => navigate({ kind: 'submit' }, hash)}
          onOpenCategory={(slug) => navigate({ kind: 'category', slug })}
          onOpenInfo={(slug) => navigate({ kind: 'info', slug })}
          onOpenLogin={() => navigate({ kind: 'auth', mode: 'login' })}
          onOpenWrite={() => navigate({ kind: 'write' })}
          onOpenSection={(section) => navigate({ kind: 'profile', section })}
        />
      </RouteFallback>
    );
  }

  if (route.kind === 'auth') {
    return (
      <AuthPage
        mode={route.mode}
        lang={lang}
        onLangChange={handleLangChange}
        onBackHome={() => navigate({ kind: 'home' })}
        onOpenCivicTools={() => navigate({ kind: 'civictools' })}
        onOpenSubmit={(hash) => navigate({ kind: 'submit' }, hash)}
        onOpenCategory={(slug) => navigate({ kind: 'category', slug })}
        onOpenInfo={(slug) => navigate({ kind: 'info', slug })}
      />
    );
  }

  if (route.kind === 'info') {
    return (
      <InfoPage
        slug={route.slug}
        lang={lang}
        onLangChange={handleLangChange}
        onBackHome={() => navigate({ kind: 'home' })}
        onOpenCivicTools={() => navigate({ kind: 'civictools' })}
        onOpenSubmit={(hash) => navigate({ kind: 'submit' }, hash)}
        onOpenCategory={(slug) => navigate({ kind: 'category', slug })}
        onOpenInfo={(slug) => navigate({ kind: 'info', slug })}
      />
    );
  }

  if (route.kind === 'contact') {
    return (
      <ContactPage
        lang={lang}
        onLangChange={handleLangChange}
        onBackHome={() => navigate({ kind: 'home' })}
        onOpenCivicTools={() => navigate({ kind: 'civictools' })}
        onOpenSubmit={(hash) => navigate({ kind: 'submit' }, hash)}
        onOpenCategory={(slug) => navigate({ kind: 'category', slug })}
        onOpenInfo={(slug) => navigate({ kind: 'info', slug })}
      />
    );
  }

  if (route.kind === 'volunteer') {
    return (
      <VolunteerPage
        lang={lang}
        onLangChange={handleLangChange}
        onBackHome={() => navigate({ kind: 'home' })}
        onOpenCivicTools={() => navigate({ kind: 'civictools' })}
        onOpenSubmit={(hash) => navigate({ kind: 'submit' }, hash)}
        onOpenCategory={(slug) => navigate({ kind: 'category', slug })}
        onOpenInfo={(slug) => navigate({ kind: 'info', slug })}
      />
    );
  }

  if (route.kind === 'author') {
    return (
      <AuthorPage
        authorSlug={route.slug}
        lang={lang}
        onLangChange={handleLangChange}
        onBackHome={() => navigate({ kind: 'home' })}
        onOpenCivicTools={() => navigate({ kind: 'civictools' })}
        onOpenSubmit={(hash) => navigate({ kind: 'submit' }, hash)}
        onOpenCategory={(slug) => navigate({ kind: 'category', slug })}
        onOpenArticle={(slug) => navigate({ kind: 'article', slug })}
        onOpenInfo={(slug) => navigate({ kind: 'info', slug })}
      />
    );
  }

  if (route.kind === 'article') {
    return (
      <ArticlePage
        articleSlug={route.slug}
        lang={lang}
        onLangChange={handleLangChange}
        onBackHome={() => navigate({ kind: 'home' })}
        onOpenCivicTools={() => navigate({ kind: 'civictools' })}
        onOpenSubmit={(hash) => navigate({ kind: 'submit' }, hash)}
        onOpenCategory={(slug) => navigate({ kind: 'category', slug })}
        onOpenArticle={(slug) => navigate({ kind: 'article', slug })}
        onOpenInfo={(slug) => navigate({ kind: 'info', slug })}
      />
    );
  }

  if (route.kind === 'category') {
    return (
      <CategoryPage
        categorySlug={route.slug}
        lang={lang}
        onLangChange={handleLangChange}
        onBackHome={() => navigate({ kind: 'home' })}
        onOpenCivicTools={() => navigate({ kind: 'civictools' })}
        onOpenSubmit={(hash) => navigate({ kind: 'submit' }, hash)}
        onOpenCategory={(slug) => navigate({ kind: 'category', slug })}
        onOpenArticle={(slug) => navigate({ kind: 'article', slug })}
        onOpenInfo={(slug) => navigate({ kind: 'info', slug })}
      />
    );
  }

  if (route.kind === 'submit') {
    return (
      <SubmitPage
        lang={lang}
        onLangChange={handleLangChange}
        onBackHome={() => navigate({ kind: 'home' })}
        onBackDirectory={() => navigate({ kind: 'civictools' })}
        onOpenSubmit={(hash) => navigate({ kind: 'submit' }, hash)}
        onOpenCategory={(slug) => navigate({ kind: 'category', slug })}
        onOpenInfo={(slug) => navigate({ kind: 'info', slug })}
      />
    );
  }

  if (route.kind === 'civictools') {
    return (
      <DirectoryPage
        lang={lang}
        onLangChange={handleLangChange}
        onBackHome={() => navigate({ kind: 'home' })}
        onOpenSubmit={(hash) => navigate({ kind: 'submit' }, hash)}
        onOpenCategory={(slug) => navigate({ kind: 'category', slug })}
        onOpenInfo={(slug) => navigate({ kind: 'info', slug })}
      />
    );
  }

  if (route.kind === 'newsletter') {
    return (
      <NewsletterPage
        lang={lang}
        onLangChange={handleLangChange}
        onBackHome={() => navigate({ kind: 'home' })}
        onOpenCivicTools={() => navigate({ kind: 'civictools' })}
        onOpenSubmit={(hash) => navigate({ kind: 'submit' }, hash)}
        onOpenCategory={(slug) => navigate({ kind: 'category', slug })}
        onOpenInfo={(slug) => navigate({ kind: 'info', slug })}
      />
    );
  }

  if (route.kind === 'not-found') {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          fontFamily: 'var(--font-sans)',
          color: '#111',
          background: '#fff',
        }}
      >
        <SiteHeader
          lang={lang}
          onLangChange={handleLangChange}
          onBackHome={() => navigate({ kind: 'home' })}
          onOpenCategory={(slug) => navigate({ kind: 'category', slug })}
          onOpenCivicTools={() => navigate({ kind: 'civictools' })}
        />
        <main
          id="main-content"
          style={{
            flex: '1 0 auto',
            maxWidth: 680,
            margin: '0 auto',
            padding: '72px 24px 96px',
            textAlign: 'center',
          }}
        >
          <p
            style={{
              margin: '0 0 10px',
              fontSize: 12,
              fontWeight: 700,
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
              color: '#0A44BD',
            }}
          >
            404
          </p>
          <h1
            style={{
              margin: '0 0 14px',
              fontFamily: 'var(--font-sans)',
              fontSize: 38,
              fontWeight: 600,
              lineHeight: 1.15,
            }}
          >
            {lang === 'en' ? 'Page not found' : 'Hindi nahanap ang pahina'}
          </h1>
          <p style={{ margin: '0 0 28px', fontSize: 16, lineHeight: 1.55, color: '#555' }}>
            {lang === 'en'
              ? 'The link you followed may be broken or the page may have moved.'
              : 'Maaaring sira ang link o nailipat na ang pahinang ito.'}
          </p>
          <button
            type="button"
            onClick={() => navigate({ kind: 'home' })}
            style={{
              background: '#0A44BD',
              color: '#fff',
              border: 'none',
              padding: '11px 22px',
              fontFamily: 'inherit',
              fontSize: 14,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {lang === 'en' ? 'Back to homepage' : 'Bumalik sa homepage'}
          </button>
        </main>
        <Footer
          lang={lang}
          onBackHome={() => navigate({ kind: 'home' })}
          onOpenCivicTools={() => navigate({ kind: 'civictools' })}
          onOpenSubmit={(hash) => navigate({ kind: 'submit' }, hash)}
          onOpenInfo={(slug) => navigate({ kind: 'info', slug })}
        />
      </div>
    );
  }

  return (
    <HomePage
      lang={lang}
      onLangChange={handleLangChange}
      onOpenArticle={(slug) => navigate({ kind: 'article', slug })}
      onOpenCategory={(slug) => navigate({ kind: 'category', slug })}
      onOpenAllArticles={() => navigate({ kind: 'category', slug: 'all' })}
      onOpenCivicTools={() => navigate({ kind: 'civictools' })}
      onOpenSubmit={(hash) => navigate({ kind: 'submit' }, hash)}
      onOpenInfo={(slug) => navigate({ kind: 'info', slug })}
    />
  );
}

export default App;
