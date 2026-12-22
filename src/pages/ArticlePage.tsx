import { useAuth, useUser } from '@clerk/react';
import { useEffect, useState, type MouseEvent } from 'react';
import { Footer } from '../components/Footer';
import { NewsletterBand } from '../components/NewsletterBand';
import { extractHeadings, RichBody } from '../components/RichBody';
import { SiteHeader } from '../components/SiteHeader';
import { slugifyAuthor } from './AuthorPage';
import {
  ARTICLES,
  type CategorySlug,
} from '../data/articles';
import { handleVideoThumbError, parseVideoEmbed, resolveArticleImage } from '../data/videoEmbed';
import { WATERMARK_SVG_URI } from '../lib/imageToWebp';
import {
  mapD1RowToArticle,
  readCachedD1Articles,
  writeCachedD1Articles,
  type CachedArticleItem,
  type D1ApiArticle,
} from '../data/articlesCache';
import { LANG_OPTIONS, TRANSLATIONS, pickLang, type Lang } from '../data/i18n';
import type { InfoPageSlug } from '../data/infoPages';

const ACCENT = '#0A44BD';
const HAS_CLERK = Boolean(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY);

function ClerkArticleSlugFetcher({
  articleSlug,
  setD1Article,
  setD1Status,
  setLoading,
}: {
  articleSlug: string;
  setD1Article: (article: CachedArticleItem) => void;
  setD1Status: (status: string) => void;
  setLoading: (loading: boolean) => void;
}) {
  const { isLoaded, isSignedIn, getToken } = useAuth();

  useEffect(() => {
    if (!isLoaded) return;
    let ignore = false;
    (async () => {
      try {
        const token = isSignedIn ? await getToken() : null;
        const res = await fetch(`/api/articles?slug=${encodeURIComponent(articleSlug)}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const data = (res.ok ? await res.json() : null) as {
          ok?: boolean;
          article?: (D1ApiArticle & { status?: string }) | null;
        } | null;
        if (!ignore && data?.article) {
          setD1Article(mapD1RowToArticle(data.article));
          setD1Status(data.article.status || 'published');
        }
      } catch {
        // ignore in local Vite dev
      } finally {
        if (!ignore) setLoading(false);
      }
    })();
    return () => {
      ignore = true;
    };
  }, [articleSlug, isLoaded, isSignedIn, getToken, setD1Article, setD1Status, setLoading]);

  return null;
}

function AdminArticleEditButton({ slug, lang }: { slug: string; lang: Lang }) {
  const { user } = useUser();
  const role = String(
    (user?.publicMetadata as { role?: string } | undefined)?.role || ''
  ).toLowerCase();
  if (role !== 'admin') return null;

  const target = `/write?edit=${encodeURIComponent(slug)}`;
  return (
    <a
      href={target}
      className="btn-press"
      onClick={(e) => {
        e.preventDefault();
        window.history.pushState(null, '', target);
        window.dispatchEvent(new PopStateEvent('popstate'));
        window.scrollTo({ top: 0 });
      }}
      style={{
        height: 34,
        padding: '0 12px',
        border: `1px solid ${ACCENT}`,
        background: '#F4F6FA',
        color: ACCENT,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        fontSize: 12,
        fontWeight: 600,
        whiteSpace: 'nowrap',
      }}
    >
      <svg
        width="13"
        height="13"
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
      <span>{pickLang({ en: 'Edit article', fil: 'I-edit', ceb: 'Usba', ilo: 'Baliwan' }, lang)}</span>
    </a>
  );
}

interface ArticlePageProps {
  articleSlug: string;
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  onBackHome: () => void;
  onOpenCivicTools: () => void;
  onOpenSubmit: (hash?: string) => void;
  onOpenCategory: (slug: CategorySlug) => void;
  onOpenArticle: (slug: string) => void;
  onOpenInfo: (slug: InfoPageSlug) => void;
}

export function ArticlePage({
  articleSlug,
  lang,
  onLangChange,
  onBackHome,
  onOpenCivicTools,
  onOpenSubmit,
  onOpenCategory,
  onOpenArticle,
  onOpenInfo,
}: ArticlePageProps) {
  const t = TRANSLATIONS[lang];
  const staticArticle = ARTICLES.find((a) => a.slug === articleSlug) ?? null;
  const [d1Article, setD1Article] = useState<CachedArticleItem | null>(
    () => readCachedD1Articles()?.find((a) => a.slug === articleSlug) ?? null
  );
  const [d1Status, setD1Status] = useState<string | null>(null);
  const [d1List, setD1List] = useState<CachedArticleItem[]>(() => readCachedD1Articles() ?? []);
  const [loading, setLoading] = useState<boolean>(() => !staticArticle && !d1Article);
  const [readProgress, setReadProgress] = useState(0);
  const [copied, setCopied] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [detectedPortrait, setDetectedPortrait] = useState(false);
  const [articleLang, setArticleLang] = useState<Lang>(lang);

  useEffect(() => {
    setArticleLang(lang);
  }, [lang, articleSlug]);

  useEffect(() => {
    let ignore = false;
    fetch('/api/articles')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { ok?: boolean; articles?: D1ApiArticle[] } | null) => {
        if (ignore || !Array.isArray(data?.articles)) return;
        const mapped = data.articles.map(mapD1RowToArticle);
        setD1List(mapped);
        writeCachedD1Articles(mapped);
      })
      .catch(() => {
        // ignore in local Vite dev
      });
    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    let ignore = false;
    const cached = readCachedD1Articles()?.find((a) => a.slug === articleSlug) ?? null;
    setD1Article(cached);
    setD1Status(null);
    setLoading(!staticArticle && !cached);

    if (HAS_CLERK) {
      return () => {
        ignore = true;
      };
    }

    fetch(`/api/articles?slug=${encodeURIComponent(articleSlug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { ok?: boolean; article?: (D1ApiArticle & { status?: string }) | null } | null) => {
        if (ignore) return;
        const a = data?.article;
        if (a) {
          setD1Article(mapD1RowToArticle(a));
          setD1Status(a.status || 'published');
        }
      })
      .catch(() => {
        // ignore in local Vite dev
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [articleSlug, staticArticle]);

  const matchedD1 = d1Article?.slug === articleSlug ? d1Article : null;
  const article: CachedArticleItem | null = matchedD1 ?? staticArticle;

  useEffect(() => {
    setAvatarError(false);
    setDetectedPortrait(false);
  }, [articleSlug, article?.authorAvatar]);

  useEffect(() => {
    if (d1Article) {
      document.title = `${d1Article.title[lang]} — CivicTech Journal`;
    }
  }, [d1Article, lang]);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const scrollTop = window.scrollY || doc.scrollTop;
      const total = doc.scrollHeight - window.innerHeight;
      if (total <= 0) {
        setReadProgress(0);
        return;
      }
      setReadProgress(Math.min(100, Math.max(0, (scrollTop / total) * 100)));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [articleSlug]);

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleShareFb = () => {
    const url = encodeURIComponent(window.location.href);
    window.open(`https://www.facebook.com/sharer/sharer.php?u=${url}`, '_blank', 'noopener,noreferrer');
  };

  const handleShareX = () => {
    const url = encodeURIComponent(window.location.href);
    const text = encodeURIComponent(article?.title[articleLang] ?? '');
    window.open(`https://twitter.com/intent/tweet?url=${url}&text=${text}`, '_blank', 'noopener,noreferrer');
  };

  const clerkFetcher = HAS_CLERK ? (
    <ClerkArticleSlugFetcher
      articleSlug={articleSlug}
      setD1Article={setD1Article}
      setD1Status={setD1Status}
      setLoading={setLoading}
    />
  ) : null;

  if (!article) {
    return (
      <div style={{ fontFamily: 'var(--font-sans)', color: '#111', background: '#fff' }}>
        <SiteHeader
          lang={lang}
          onLangChange={onLangChange}
          onBackHome={onBackHome}
          onOpenCategory={onOpenCategory}
          onOpenCivicTools={onOpenCivicTools}
        />
        <main id="main-content" className="article-container" style={{ minHeight: '50vh', paddingBottom: 72 }}>
          {clerkFetcher}
          {loading ? (
            // Mirrors the loaded hero (headline beside media on wide screens) to avoid a layout jump.
            <div aria-busy="true" aria-label="Loading article" className="article-hero">
              <div className="article-hero-text">
                <div style={{ height: 14, width: 120, background: '#F4F6FA', marginBottom: 16 }} />
                <div style={{ height: 40, width: '92%', background: '#F4F6FA', marginBottom: 12 }} />
                <div style={{ height: 40, width: '70%', background: '#F4F6FA', marginBottom: 20 }} />
                <div style={{ height: 20, width: '84%', background: '#F4F6FA', marginBottom: 28 }} />
                <div style={{ height: 44, width: '60%', background: '#F4F6FA' }} />
              </div>
              <div style={{ width: '100%', aspectRatio: '16 / 9', background: '#F4F6FA' }} />
            </div>
          ) : (
            <div style={{ maxWidth: 720, margin: '0 auto', padding: '88px 0 40px', textAlign: 'center' }}>
              <h1
                style={{
                  fontFamily: 'var(--font-sans)',
                  fontSize: 28,
                  fontWeight: 600,
                  margin: '0 0 12px',
                }}
              >
                {pickLang({ en: 'Article not found', fil: 'Hindi nahanap ang artikulo', ceb: 'Wala makit-i ang artikulo', ilo: 'Saan a nasarakan ti artikulo' }, lang)}
              </h1>
              <p style={{ color: '#555', fontSize: 16, margin: '0 0 24px' }}>
                {pickLang(
                  {
                    en: 'This story may have been moved or removed.',
                    fil: 'Maaaring nailipat o nabura na ang artikulong ito.',
                    ceb: 'Mahimong gibalhin o gitangtang na kini nga estorya.',
                    ilo: 'Mabalin a naiyakar wenno naikkat daytoy a sarita.',
                  },
                  lang
                )}
              </p>
              <button
                type="button"
                onClick={onBackHome}
                style={{
                  background: ACCENT,
                  color: '#fff',
                  border: 'none',
                  padding: '10px 20px',
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {pickLang({ en: 'Back to home', fil: 'Bumalik sa homepage', ceb: 'Balik sa balay', ilo: 'Agsubli iti home' }, lang)}
              </button>
            </div>
          )}
        </main>
        <NewsletterBand lang={lang} fullBleed />
        <Footer
          lang={lang}
          onBackHome={onBackHome}
          onOpenCivicTools={onOpenCivicTools}
          onOpenSubmit={onOpenSubmit}
          onOpenInfo={onOpenInfo}
        />
      </div>
    );
  }

  const isLead = false;
  const d1Slugs = new Set(d1List.map((a) => a.slug));
  const allPool: CachedArticleItem[] = [
    ...d1List,
    ...ARTICLES.filter((a) => !d1Slugs.has(a.slug)),
  ];
  const otherArticles = allPool.filter((a) => a.slug !== article.slug);
  const sameCategory = otherArticles.filter((a) => a.category === article.category);
  const diffCategory = otherArticles.filter((a) => a.category !== article.category);
  const relatedStories = [...sameCategory, ...diffCategory].slice(0, 4);
  const relatedSlugs = new Set(relatedStories.map((a) => a.slug));
  // Rail list: the newest stories that aren't already in "Related".
  const latestStories = otherArticles.filter((a) => !relatedSlugs.has(a.slug)).slice(0, 4);
  const articleBody = pickLang(article.body, articleLang);
  const articleAuthor = pickLang(article.author, lang);
  const availableLangs: Lang[] = article.availableLangs ?? ['en', 'fil'];
  const renderArticleLangSwitcher = () => {
    if (availableLangs.length <= 1) return null;
    const options = LANG_OPTIONS.filter((opt) => availableLangs.includes(opt.code));
    if (options.length <= 1) return null;
    return (
      <div
        role="group"
        aria-label={pickLang({ en: 'Article language', fil: 'Wika ng artikulo', ceb: 'Pinulongan sa artikulo', ilo: 'Pagsasao ti artikulo' }, lang)}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          border: '1px solid #D4D4D4',
          flexShrink: 0,
        }}
      >
        {options.map((opt, idx) => {
          const active = articleLang === opt.code;
          return (
            <button
              key={opt.code}
              type="button"
              aria-pressed={active}
              aria-label={opt.label}
              title={opt.label}
              onClick={() => setArticleLang(opt.code)}
              style={{
                minHeight: 26,
                padding: '0 9px',
                border: 'none',
                borderLeft: idx > 0 ? '1px solid #D4D4D4' : 'none',
                background: active ? ACCENT : '#fff',
                color: active ? '#fff' : '#333',
                fontFamily: 'inherit',
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: '0.06em',
                cursor: 'pointer',
              }}
            >
              {opt.shortLabel}
            </button>
          );
        })}
      </div>
    );
  };
  const renderKickerRow = () => (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '8px 12px',
        marginBottom: 12,
      }}
    >
      <p className="article-kicker" style={{ margin: 0 }}>
        {article.kicker[articleLang]}
      </p>
      {renderArticleLangSwitcher()}
    </div>
  );
  const toc = extractHeadings(articleBody);
  const tocLabel = pickLang({ en: 'In this story', fil: 'Sa artikulong ito', ceb: 'Niining estorya', ilo: 'Iti daytoy a sarita' }, lang);
  const authorInitials = articleAuthor
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  const authorSlug = slugifyAuthor(articleAuthor);
  const handleAuthorClick = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    window.history.pushState(null, '', `/author/${authorSlug}`);
    window.dispatchEvent(new PopStateEvent('popstate'));
    window.scrollTo({ top: 0 });
  };

  const handleOpenCivicTools = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    onOpenCivicTools();
  };

  const handleArticleClick = (slug: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    onOpenArticle(slug);
  };

  // Share controls render twice: in the byline below 1280px, and in the sticky left rail above it.
  // CSS shows exactly one, so assistive tech only ever meets one set.
  const renderShare = (variant: 'inline' | 'rail') => (
    <div
      className={`article-share article-share--${variant}`}
      role="group"
      aria-label={pickLang({ en: 'Share this story', fil: 'Ibahagi ang artikulong ito', ceb: 'Ipaambit kini nga estorya', ilo: 'Ibingay daytoy a sarita' }, lang)}
    >
      {variant === 'rail' && (
        <p className="article-rail-label" aria-hidden="true">
          {pickLang({ en: 'Share', fil: 'Ibahagi', ceb: 'Ipaambit', ilo: 'Ibingay' }, lang)}
        </p>
      )}
      <div className="article-share-buttons">
        <button type="button" className="article-share-btn" aria-label={t.article.shareFb} onClick={handleShareFb}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <path d="M15 3h-2.5A3.5 3.5 0 0 0 9 6.5V10H6.5v3.5H9V21h3.5v-7.5H15l.5-3.5h-3V7a1 1 0 0 1 1-1H15z" />
          </svg>
        </button>
        <button type="button" className="article-share-btn" aria-label={t.article.shareX} onClick={handleShareX}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M4 4l16 16M20 4L4 20" />
          </svg>
        </button>
        <button
          type="button"
          className={`article-share-btn${copied ? ' is-copied' : ''}`}
          aria-label={t.article.shareCopy}
          onClick={handleCopyLink}
          title={copied ? pickLang({ en: 'Link copied', fil: 'Nakopya ang link', ceb: 'Nakopya ang link', ilo: 'Nakopia ti link' }, lang) : t.article.shareCopy}
        >
          {copied ? (
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
          ) : (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="M10 14a4 4 0 0 0 5.6 0l3-3a4 4 0 0 0-5.6-5.6l-1 1" />
              <path d="M14 10a4 4 0 0 0-5.6 0l-3 3a4 4 0 0 0 5.6 5.6l1-1" />
            </svg>
          )}
        </button>
      </div>
      {copied && (
        <span role="status" className="article-share-status">
          {pickLang({ en: 'Copied', fil: 'Nakopya', ceb: 'Nakopya', ilo: 'Nakopia' }, lang)}
        </span>
      )}
    </div>
  );

  // Table of contents: inline above the body below 1280px, in the sticky left rail above it.
  const renderToc = (variant: 'inline' | 'rail') =>
    toc.length < 2 ? null : (
      <nav className={`article-toc article-toc--${variant}`} aria-label={tocLabel}>
        <p className="article-rail-label">{tocLabel}</p>
        <ol>
          {toc.map((h) => (
            <li key={h.id}>
              <a href={`#${h.id}`}>{h.text}</a>
            </li>
          ))}
        </ol>
      </nav>
    );

  const parsedVideo = parseVideoEmbed(article.photoUrl);
  const isVideoEntry = article.category === 'videos' && Boolean(parsedVideo);
  const isPortraitVideo =
    isVideoEntry &&
    (article.videoAspect === '9:16' ||
      (article.videoAspect !== '16:9' && (Boolean(parsedVideo?.isPortrait) || detectedPortrait)));

  const heroMedia = (() => {
    const video = parsedVideo;
    if (video?.provider === 'direct') {
      return (
        <div className="video-player-wrap">
          <video
            controls
            playsInline
            preload="metadata"
            src={video.embedUrl}
            onLoadedMetadata={(e) => {
              const el = e.currentTarget;
              if (el.videoHeight > el.videoWidth) setDetectedPortrait(true);
            }}
            style={{ width: '100%', height: '100%', display: 'block', background: '#000', objectFit: 'contain' }}
          />
          <img
            src={WATERMARK_SVG_URI}
            alt=""
            aria-hidden="true"
            className="video-player-watermark"
          />
        </div>
      );
    }
    if (video) {
      return (
        <iframe
          src={video.embedUrl}
          title={article.title[lang]}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          style={{ width: '100%', height: '100%', border: 0, display: 'block' }}
        />
      );
    }
    return <img src={resolveArticleImage(article.photoUrl, article.slug)} alt={article.photoLabel[lang]} />;
  })();

  const showsBudgetCta = isLead || article.category === 'budget';

  return (
    <div style={{ fontFamily: 'var(--font-sans)', color: '#111', background: '#fff' }}>
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: `${readProgress}%`,
          height: 3,
          background: ACCENT,
          zIndex: 1050,
          transition: 'width 80ms linear',
          pointerEvents: 'none',
        }}
      />
      <SiteHeader
        lang={lang}
        onLangChange={onLangChange}
        onBackHome={onBackHome}
        onOpenCategory={onOpenCategory}
        onOpenCivicTools={onOpenCivicTools}
        activeCategory={article.category}
      />

      <main id="main-content" className="article-container">
        {clerkFetcher}
        <article>
          {d1Status && d1Status !== 'published' && (
            <div
              role="status"
              style={{
                marginBottom: 20,
                padding: '12px 16px',
                border:
                  d1Status === 'ready_to_publish'
                    ? '1px solid #15803D'
                    : d1Status === 'pending_review'
                      ? '1px solid #F59E0B'
                      : '1px solid #D4D4D4',
                borderLeft:
                  d1Status === 'ready_to_publish'
                    ? '4px solid #15803D'
                    : d1Status === 'pending_review'
                      ? '4px solid #B45309'
                      : '4px solid #666',
                background:
                  d1Status === 'ready_to_publish'
                    ? '#F0FDF4'
                    : d1Status === 'pending_review'
                      ? '#FFFBEB'
                      : '#F8F9FA',
                color:
                  d1Status === 'ready_to_publish'
                    ? '#166534'
                    : d1Status === 'pending_review'
                      ? '#78350F'
                      : '#333',
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              {d1Status === 'ready_to_publish'
                ? lang === 'en'
                  ? 'EDITORIAL PREVIEW · READY TO PUBLISH — Tagged by reviewer, awaiting final publish.'
                  : 'PREVIEW NG EDITOR · HANDA NANG I-PUBLISH — Nasuri na at naghihintay ng pag-publish.'
                : d1Status === 'pending_review'
                  ? lang === 'en'
                    ? 'EDITORIAL PREVIEW · PENDING REVIEW — Not yet published publicly.'
                    : 'PREVIEW NG EDITOR · NAGHIHINTAY NG REVIEW — Hindi pa naka-publish.'
                  : lang === 'en'
                    ? 'EDITORIAL PREVIEW · DRAFT — Not yet published publicly.'
                    : 'PREVIEW NG EDITOR · DRAFT — Hindi pa naka-publish.'}
            </div>
          )}
          {isVideoEntry ? (
            <div className={`video-watch ${isPortraitVideo ? 'video-watch--portrait' : 'video-watch--widescreen'}`}>
              {isPortraitVideo ? (
                <div className="video-portrait-grid">
                  <div className="video-stage video-stage--portrait">
                    <div className="video-frame video-frame--portrait">{heroMedia}</div>
                  </div>
                  <div className="video-portrait-info">
                    {renderKickerRow()}
                    <h1 className="article-title">{article.title[articleLang]}</h1>
                    <p className="article-deck">{article.deck[articleLang]}</p>
                    <div className="article-byline">
                      <div className="article-byline-meta">
                        <span className="article-avatar" aria-hidden="true">
                          {article.authorAvatar && !avatarError ? (
                            <img src={article.authorAvatar} alt="" onError={() => setAvatarError(true)} />
                          ) : (
                            authorInitials || 'CT'
                          )}
                        </span>
                        <div>
                          <p className="article-byline-author">
                            {t.home.byWord}{' '}
                            <a href={`/author/${authorSlug}`} onClick={handleAuthorClick}>
                              {article.author[lang]}
                            </a>
                          </p>
                          <p className="article-byline-date">{article.date[lang]}</p>
                        </div>
                      </div>
                      <div className="article-byline-actions">
                        {HAS_CLERK && <AdminArticleEditButton slug={article.slug} lang={lang} />}
                        {renderShare('inline')}
                      </div>
                    </div>

                    {articleBody.some((b) => b.trim()) && (
                      <div className="video-notes">
                        <RichBody blocks={articleBody} />
                      </div>
                    )}
                    {sameCategory.length > 0 && (
                      <section className="video-up-next" aria-labelledby="video-up-next-heading">
                        <h2 id="video-up-next-heading" className="article-rail-heading">
                          {pickLang({ en: 'More videos', fil: 'Iba pang video', ceb: 'Uban pang bidyo', ilo: 'Dadduma pay a video' }, lang)}
                        </h2>
                        <ol className="article-latest-list">
                          {sameCategory.slice(0, 3).map((story) => (
                            <li key={story.slug}>
                              <a
                                href={`/article/${story.slug}`}
                                onClick={handleArticleClick(story.slug)}
                                className="article-latest-item story-card"
                              >
                                <span className="article-latest-text">
                                  <span className="article-latest-kicker">{story.kicker[lang]}</span>
                                  <span className="article-latest-title story-title">{story.title[lang]}</span>
                                  <span className="article-latest-date">{story.date[lang]}</span>
                                </span>
                                <span className="ph ph--photo article-latest-thumb">
                                  <img
                                    src={resolveArticleImage(story.photoUrl, story.slug, story.videoPoster)}
                                    alt=""
                                    loading="lazy"
                                    onError={handleVideoThumbError}
                                  />
                                </span>
                              </a>
                            </li>
                          ))}
                        </ol>
                      </section>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  <div className="video-stage video-stage--widescreen">
                    <div className="video-frame video-frame--widescreen">{heroMedia}</div>
                  </div>
                  <header className="video-header">
                    {renderKickerRow()}
                    <h1 className="article-title">{article.title[articleLang]}</h1>
                    <p className="article-deck">{article.deck[articleLang]}</p>
                    <div className="article-byline">
                      <div className="article-byline-meta">
                        <span className="article-avatar" aria-hidden="true">
                          {article.authorAvatar && !avatarError ? (
                            <img src={article.authorAvatar} alt="" onError={() => setAvatarError(true)} />
                          ) : (
                            authorInitials || 'CT'
                          )}
                        </span>
                        <div>
                          <p className="article-byline-author">
                            {t.home.byWord}{' '}
                            <a href={`/author/${authorSlug}`} onClick={handleAuthorClick}>
                              {article.author[lang]}
                            </a>
                          </p>
                          <p className="article-byline-date">{article.date[lang]}</p>
                        </div>
                      </div>
                      <div className="article-byline-actions">
                        {HAS_CLERK && <AdminArticleEditButton slug={article.slug} lang={lang} />}
                        {renderShare('inline')}
                      </div>
                    </div>

                  </header>
                  {(articleBody.some((b) => b.trim()) || sameCategory.length > 0) && (
                    <div className="video-body-grid">
                      {articleBody.some((b) => b.trim()) ? (
                        <div className="article-main">
                          <RichBody blocks={articleBody} />
                        </div>
                      ) : (
                        <div />
                      )}
                      {sameCategory.length > 0 && (
                        <aside className="article-rail article-rail--end">
                          <section className="article-latest" aria-labelledby="video-more-heading">
                            <h2 id="video-more-heading" className="article-rail-heading">
                              {pickLang({ en: 'More videos', fil: 'Iba pang video', ceb: 'Uban pang bidyo', ilo: 'Dadduma pay a video' }, lang)}
                            </h2>
                            <ol className="article-latest-list">
                              {sameCategory.slice(0, 4).map((story) => (
                                <li key={story.slug}>
                                  <a
                                    href={`/article/${story.slug}`}
                                    onClick={handleArticleClick(story.slug)}
                                    className="article-latest-item story-card"
                                  >
                                    <span className="article-latest-text">
                                      <span className="article-latest-kicker">{story.kicker[lang]}</span>
                                      <span className="article-latest-title story-title">{story.title[lang]}</span>
                                      <span className="article-latest-date">{story.date[lang]}</span>
                                    </span>
                                    <span className="ph ph--photo article-latest-thumb">
                                      <img
                                        src={resolveArticleImage(story.photoUrl, story.slug, story.videoPoster)}
                                        alt=""
                                        loading="lazy"
                                        onError={handleVideoThumbError}
                                      />
                                    </span>
                                  </a>
                                </li>
                              ))}
                            </ol>
                          </section>
                        </aside>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          ) : (
          <>
          {/* Hero: headline block beside 16:9 media on wide screens, stacked below 1100px */}
          <header className="article-hero">
            <div className="article-hero-text">
              {renderKickerRow()}
              <h1 className="article-title">{article.title[articleLang]}</h1>
              <p className="article-deck">{article.deck[articleLang]}</p>

              <div className="article-byline">
                <div className="article-byline-meta">
                  <span className="article-avatar" aria-hidden="true">
                    {article.authorAvatar && !avatarError ? (
                      <img src={article.authorAvatar} alt="" onError={() => setAvatarError(true)} />
                    ) : (
                      authorInitials || 'CT'
                    )}
                  </span>
                  <div>
                    <p className="article-byline-author">
                      {t.home.byWord}{' '}
                      <a href={`/author/${authorSlug}`} onClick={handleAuthorClick}>
                        {article.author[lang]}
                      </a>
                    </p>
                    <p className="article-byline-date">
                      {article.date[lang]}
                      <span aria-hidden="true"> · </span>
                      <span className="sr-only">, </span>
                      {article.readTime[articleLang]}
                    </p>
                  </div>
                </div>
                <div className="article-byline-actions">
                  {HAS_CLERK && <AdminArticleEditButton slug={article.slug} lang={lang} />}
                  {renderShare('inline')}
                </div>
              </div>
            </div>

            <figure className="article-hero-media">
              <div className="ph ph--photo" style={{ aspectRatio: '16 / 9', width: '100%' }}>
                {heroMedia}
              </div>
              {(article.photoCaption || isLead || article.photoLabel[lang]) && (
                <figcaption>
                  {article.photoCaption || (isLead ? t.article.heroCaption : article.photoLabel[lang])}
                </figcaption>
              )}
            </figure>
          </header>

          {/* Body grid: share + contents rail | ~72-character reading column | author, directory, latest */}
          <div className="article-layout">
            <aside
              className="article-rail article-rail--start"
              aria-label={pickLang({ en: 'Share and contents', fil: 'Ibahagi at nilalaman', ceb: 'Ipaambit ug sulod', ilo: 'Ibingay ken linaon' }, lang)}
            >
              <div className="article-rail-sticky">
                {renderShare('rail')}
                {renderToc('rail')}
              </div>
            </aside>

            <div className="article-main body">
              {(article.eventDate || article.eventLocation || article.eventUrl) && (
                <div
                  style={{
                    margin: '0 0 28px',
                    padding: '18px 20px',
                    background: '#F4F6FA',
                    border: '1px solid #D9E2F2',
                    borderLeft: `4px solid ${ACCENT}`,
                    fontFamily: 'var(--font-sans)',
                  }}
                >
                  <p
                    style={{
                      margin: '0 0 8px',
                      fontSize: 11,
                      fontWeight: 700,
                      letterSpacing: '0.12em',
                      textTransform: 'uppercase',
                      color: ACCENT,
                    }}
                  >
                    {pickLang({ en: 'Event Details', fil: 'Detalye ng Kaganapan', ceb: 'Detalye sa Hitabo', ilo: 'Detalye ti Pasamak' }, lang)}
                  </p>
                  {article.eventDate && (
                    <p style={{ margin: '0 0 4px', fontSize: 14, color: '#111' }}>
                      <strong>{pickLang({ en: 'When:', fil: 'Kailan:', ceb: 'Kanus-a:', ilo: 'Kaano:' }, lang)}</strong> {article.eventDate}
                    </p>
                  )}
                  {article.eventLocation && (
                    <p style={{ margin: '0 0 10px', fontSize: 14, color: '#111' }}>
                      <strong>{pickLang({ en: 'Where:', fil: 'Saan:', ceb: 'Asa:', ilo: 'Sadino:' }, lang)}</strong> {article.eventLocation}
                    </p>
                  )}
                  {article.eventUrl && /^https?:\/\//i.test(article.eventUrl.trim()) && (
                    <a
                      href={article.eventUrl.trim()}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        display: 'inline-block',
                        padding: '8px 16px',
                        background: ACCENT,
                        color: '#fff',
                        fontSize: 13,
                        fontWeight: 600,
                      }}
                    >
                      {pickLang({ en: 'Register / RSVP →', fil: 'Magparehistro →', ceb: 'Magparehistro →', ilo: 'Agparehistro →' }, lang)}
                    </a>
                  )}
                </div>
              )}

              {renderToc('inline')}

              <RichBody blocks={articleBody} dropCap />

              {article.quote && (
                <blockquote
                  style={{
                    margin: '40px 0',
                    padding: '28px 0',
                    borderTop: '2px solid #111',
                    borderBottom: '1px solid #E5E5E5',
                  }}
                >
                  <p
                    className="article-quote"
                    style={{
                      margin: 0,
                      fontSize: 26,
                      lineHeight: 1.3,
                      fontStyle: 'italic',
                      fontWeight: 500,
                    }}
                  >
                    {article.quote.text[lang]}
                  </p>
                  <footer
                    style={{
                      marginTop: 14,
                      fontFamily: 'var(--font-sans)',
                      fontSize: 14,
                      color: '#555',
                      fontStyle: 'normal',
                    }}
                  >
                    {article.quote.source[lang]}
                  </footer>
                </blockquote>
              )}

              {isLead && (
                <>
                  <h2 style={{ margin: '0 0 16px', fontSize: 26, lineHeight: 1.2, fontWeight: 600 }}>
                    {t.article.subhead}
                  </h2>
                  <p>{t.article.p4}</p>

                  <figure style={{ margin: '36px 0' }}>
                    <div className="ph ph--photo" style={{ aspectRatio: '3 / 2' }}>
                      <img src="/images/election-observers.jpg" alt={t.article.inlinePhoto} loading="lazy" />
                    </div>
                    <figcaption
                      style={{
                        marginTop: 10,
                        fontFamily: 'var(--font-sans)',
                        fontSize: 13,
                        lineHeight: 1.5,
                        color: '#555',
                      }}
                    >
                      {t.article.inlineCaption}{' '}
                      <span style={{ color: '#666' }}>
                        {t.article.heroCreditPrefix} {t.home.photographerPlaceholder}
                      </span>
                    </figcaption>
                  </figure>

                  <p>{t.article.p5}</p>
                </>
              )}
            </div>

            <aside
              className="article-rail article-rail--end"
              aria-label={pickLang({ en: 'About this story', fil: 'Tungkol sa artikulong ito', ceb: 'Mahitungod niini nga estorya', ilo: 'Maipapan iti daytoy a sarita' }, lang)}
            >
              <section className="article-author-card" aria-labelledby="article-author-heading">
                <h2 id="article-author-heading" className="article-rail-heading">
                  {pickLang({ en: 'About the author', fil: 'Tungkol sa may-akda', ceb: 'Mahitungod sa awtor', ilo: 'Maipapan iti mannurat' }, lang)}
                </h2>
                <div className="article-author-row">
                  <span className="article-avatar article-avatar--lg" aria-hidden="true">
                    {article.authorAvatar && !avatarError ? (
                      <img src={article.authorAvatar} alt="" onError={() => setAvatarError(true)} />
                    ) : (
                      authorInitials || 'CT'
                    )}
                  </span>
                  <p className="article-author-name">
                    <a href={`/author/${authorSlug}`} onClick={handleAuthorClick}>
                      {article.author[lang]}
                    </a>
                  </p>
                </div>
                <p className="article-author-bio">
                  {article.authorBio ||
                    pickLang(
                      {
                        en: 'Independent reporting on open data, digital government, and civic technology in the Philippines.',
                        fil: 'Malayang pag-uulat tungkol sa open data, digital na gobyerno, at civic technology sa Pilipinas.',
                        ceb: 'Independenteng pagtaho bahin sa open data, digital nga pangagamhanan, ug civic technology sa Pilipinas.',
                        ilo: 'Independiente a panagipadamag maipapan iti open data, digital a gobierno, ken civic technology.',
                      },
                      lang
                    )}
                </p>
              </section>

              <div className="article-rail-end-sticky">
                {latestStories.length > 0 && (
                  <section className="article-latest" aria-labelledby="article-latest-heading">
                    <h2 id="article-latest-heading" className="article-rail-heading">
                      {pickLang({ en: 'Latest stories', fil: 'Pinakabagong balita', ceb: 'Pinakabag-ong balita', ilo: 'Kabaruanan a damag' }, lang)}
                    </h2>
                    <ol className="article-latest-list">
                      {latestStories.map((story) => (
                        <li key={story.slug}>
                          <a
                            href={`/article/${story.slug}`}
                            onClick={handleArticleClick(story.slug)}
                            className="article-latest-item story-card"
                          >
                            <span className="article-latest-text">
                              <span className="article-latest-kicker">{story.kicker[lang]}</span>
                              <span className="article-latest-title story-title">{story.title[lang]}</span>
                              <span className="article-latest-date">{story.date[lang]}</span>
                            </span>
                            <span className="ph ph--photo article-latest-thumb">
                              <img
                                src={resolveArticleImage(story.photoUrl, story.slug, story.videoPoster)}
                                alt=""
                                loading="lazy"
                                onError={handleVideoThumbError}
                              />
                            </span>
                          </a>
                        </li>
                      ))}
                    </ol>
                  </section>
                )}

                <section className="article-cta" aria-labelledby="article-cta-heading">
                  <h2 id="article-cta-heading" className="article-cta-eyebrow">
                    {showsBudgetCta
                      ? t.article.exploreEyebrow
                      : pickLang(
                          {
                            en: 'Civic Tech & CSO Directory',
                            fil: 'Direktoryo ng Civic Tech at CSO',
                            ceb: 'Direktoryo sa Civic Tech ug CSO',
                            ilo: 'Direktorio ti Civic Tech ken CSO',
                          },
                          lang
                        )}
                  </h2>
                  <p className="article-cta-desc">
                    {showsBudgetCta
                      ? t.article.exploreDesc
                      : pickLang(
                          {
                            en: 'Explore civic technology projects and civil society organizations across the Philippines.',
                            fil: 'Tuklasin ang mga proyekto ng civic technology at mga CSO sa buong Pilipinas.',
                            ceb: 'Susiha ang mga proyekto sa civic technology ug mga CSO sa tibuok Pilipinas.',
                            ilo: 'Sukimaten dagiti proyekto ti civic technology ken dagiti CSO iti intero a Pilipinas.',
                          },
                          lang
                        )}
                  </p>
                  <a href="/civictools" onClick={handleOpenCivicTools} className="article-cta-link">
                    {showsBudgetCta
                      ? t.article.exploreCta
                      : pickLang(
                          {
                            en: 'Browse the directory →',
                            fil: 'Tingnan ang direktoryo →',
                            ceb: 'Tan-awa ang direktoryo →',
                            ilo: 'Kitaen ti direktorio →',
                          },
                          lang
                        )}
                  </a>
                </section>
              </div>
            </aside>
          </div>
          </>
          )}
        </article>

        {/* Related stories: full container width, 4 across on desktop */}
        <section aria-labelledby="related" className="article-related">
          <h2 id="related" className="article-related-heading">
            {t.article.related}
          </h2>
          <div className="article-related-grid">
            {relatedStories.map((story) => (
              <a
                key={story.slug}
                href={`/article/${story.slug}`}
                onClick={handleArticleClick(story.slug)}
                className="story-card"
                style={{ display: 'block' }}
              >
                <div className="ph ph--photo" style={{ aspectRatio: '16 / 9' }}>
                  <img
                    src={resolveArticleImage(story.photoUrl, story.slug, story.videoPoster)}
                    alt={story.photoLabel[lang]}
                    loading="lazy"
                    onError={handleVideoThumbError}
                  />
                </div>
                <p
                  style={{
                    margin: '12px 0 6px',
                    fontSize: 11,
                    fontWeight: 600,
                    letterSpacing: '0.12em',
                    textTransform: 'uppercase',
                    color: ACCENT,
                  }}
                >
                  {story.kicker[lang]}
                </p>
                <p
                  className="story-title"
                  style={{
                    margin: 0,
                    fontFamily: 'var(--font-sans)',
                    fontSize: 17,
                    lineHeight: 1.28,
                    fontWeight: 700,
                  }}
                >
                  {story.title[lang]}
                </p>
                <p style={{ margin: '8px 0 0', fontSize: 12, color: '#666' }}>{story.date[lang]}</p>
              </a>
            ))}
          </div>
        </section>
      </main>

      <NewsletterBand lang={lang} fullBleed />

      <Footer
        lang={lang}
        onBackHome={onBackHome}
        onOpenCivicTools={onOpenCivicTools}
        onOpenSubmit={onOpenSubmit}
        onOpenInfo={onOpenInfo}
      />
    </div>
  );
}
