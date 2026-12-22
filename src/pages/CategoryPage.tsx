import { useEffect, useMemo, useState, type MouseEvent } from 'react';
import { Footer } from '../components/Footer';
import { SiteHeader } from '../components/SiteHeader';
import {
  ARTICLE_SUBCATEGORIES,
  ARTICLES,
  CATEGORIES,
  getCategoryBySlug,
  type CategorySlug,
} from '../data/articles';
import { handleVideoThumbError, resolveArticleImage } from '../data/videoEmbed';
import {
  mapD1RowToArticle,
  readCachedD1Articles,
  writeCachedD1Articles,
  type CachedArticleItem,
  type D1ApiArticle,
} from '../data/articlesCache';
import { DIRECTORY_ENTRIES } from '../data/directory';
import { getLocalizedSummary } from '../data/directoryI18n';
import { SECTOR_LABELS, STATUS_LABELS, TRANSLATIONS, pickLang, type Lang } from '../data/i18n';
import type { InfoPageSlug } from '../data/infoPages';

const ACCENT = '#0A44BD';

interface CategoryPageProps {
  categorySlug: CategorySlug | 'all';
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  onBackHome: () => void;
  onOpenCivicTools: () => void;
  onOpenSubmit: (hash?: string) => void;
  onOpenCategory: (slug: CategorySlug) => void;
  onOpenArticle: (slug: string) => void;
  onOpenInfo: (slug: InfoPageSlug) => void;
}

export function CategoryPage({
  categorySlug,
  lang,
  onLangChange,
  onBackHome,
  onOpenCivicTools,
  onOpenSubmit,
  onOpenCategory,
  onOpenArticle,
  onOpenInfo,
}: CategoryPageProps) {
  const isAll = categorySlug === 'all';
  const t = TRANSLATIONS[lang];
  const category = isAll ? null : getCategoryBySlug(categorySlug) ?? CATEGORIES[0];
  const [d1Stories, setD1Stories] = useState<CachedArticleItem[]>(
    () => readCachedD1Articles() ?? []
  );
  const [visibleCount, setVisibleCount] = useState(12);
  const [videoFilter, setVideoFilter] = useState<'all' | 'featured' | 'explainer'>(() => {
    const param = new URLSearchParams(window.location.search).get('type');
    return param === 'featured' || param === 'explainer' ? param : 'all';
  });

  const randomTools = useMemo(() => {
    const pool = DIRECTORY_ENTRIES.filter((e) => Boolean(e.website));
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, 16);
  }, [categorySlug]);

  useEffect(() => {
    setVisibleCount(12);
    if (categorySlug === 'videos') {
      const param = new URLSearchParams(window.location.search).get('type');
      setVideoFilter(param === 'featured' || param === 'explainer' ? param : 'all');
    } else {
      setVideoFilter('all');
    }
    fetch('/api/articles')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { ok?: boolean; articles?: D1ApiArticle[] } | null) => {
        if (!data?.ok || !data.articles) return;
        const mapped = data.articles.map(mapD1RowToArticle);
        setD1Stories(mapped);
        writeCachedD1Articles(mapped);
      })
      .catch(() => {
        // fallback to static articles in local Vite dev
      });
  }, [categorySlug]);

  const d1Slugs = new Set(d1Stories.map((s) => s.slug));
  const allStories: CachedArticleItem[] = [
    ...d1Stories,
    ...ARTICLES.filter((a) => !d1Slugs.has(a.slug)),
  ];
  const baseStories = isAll ? allStories : allStories.filter((a) => a.category === category!.slug);
  const stories =
    !isAll && category?.slug === 'videos' && videoFilter !== 'all'
      ? baseStories.filter((a) => (a.videoType || 'featured') === videoFilter)
      : baseStories;
  const visibleStories = stories.slice(0, visibleCount);
  const hasMore = stories.length > visibleCount;
  const moreStories = isAll
    ? []
    : allStories.filter((a) => a.category !== category!.slug).slice(0, 4);

  const handleArticleClick = (slug: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    onOpenArticle(slug);
  };

  const handleOpenCivicToolsClick = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    onOpenCivicTools();
  };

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
        onLangChange={onLangChange}
        onBackHome={onBackHome}
        onOpenCategory={onOpenCategory}
        onOpenCivicTools={onOpenCivicTools}
        activeCategory={category?.slug}
      />

      <main id="main-content"
        className="category-main"
        style={{
          width: '100%',
          maxWidth: 1380,
          margin: '0 auto',
          padding: '40px 24px 72px',
          flex: '1 0 auto',
          boxSizing: 'border-box',
        }}
      >
        <div
          className="category-header category-desk-band"
          style={{
            textAlign: 'center',
            marginBottom: 32,
            paddingBottom:
              isAll || categorySlug === 'videos' || ARTICLE_SUBCATEGORIES.includes(categorySlug as CategorySlug)
                ? 0
                : undefined,
          }}
        >
          <p
            style={{
              margin: '0 0 8px',
              fontSize: 12,
              fontWeight: 600,
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              color: ACCENT,
            }}
          >
            civictech.ph ·{' '}
            {isAll
              ? pickLang({ en: 'Archive', fil: 'Arkibo', ceb: 'Arkibo', ilo: 'Arkibo' }, lang)
              : pickLang({ en: 'Section', fil: 'Seksyon', ceb: 'Seksyon', ilo: 'Seksion' }, lang)}{' '}
            · {stories.length}{' '}
            {stories.length === 1
              ? pickLang({ en: 'story', fil: 'artikulo', ceb: 'artikulo', ilo: 'artikulo' }, lang)
              : pickLang({ en: 'stories', fil: 'artikulo', ceb: 'artikulo', ilo: 'artikulo' }, lang)}
          </p>
          <h1
            className="directory-title category-title"
            style={{
              margin: 0,
              fontFamily: 'var(--font-sans)',
              fontWeight: 600,
              fontSize: 35,
              lineHeight: 1.1,
            }}
          >
            {isAll ? pickLang({ en: 'Articles', fil: 'Mga Artikulo', ceb: 'Mga Artikulo', ilo: 'Dagiti Artikulo' }, lang) : pickLang(category!.label, lang)}
          </h1>
          <p
            className="category-desc"
            style={{ margin: '10px auto 0', maxWidth: 960, fontSize: 16, lineHeight: 1.5, color: '#555' }}
          >
            {isAll
              ? pickLang(
                  {
                    en: 'All published reporting, explainers, and analysis across every section.',
                    fil: 'Lahat ng nailathalang ulat, paliwanag, at pagsusuri sa bawat seksyon.',
                    ceb: 'Tanan nga namantala nga taho, pagpasabot, ug pagtuki sa matag seksyon.',
                    ilo: 'Amin a naipablaak a damag, panangilawlawag, ken panagsukimat iti tunggal seksion.',
                  },
                  lang
                )
              : pickLang(category!.description, lang)}
          </p>
          {(isAll || ARTICLE_SUBCATEGORIES.includes(categorySlug as CategorySlug)) && (
            <nav
              className="category-subnav"
              aria-label={pickLang({ en: 'Browse categories', fil: 'Pumili ng kategorya', ceb: 'Pilia ang kategorya', ilo: 'Agpili iti kategoria' }, lang)}
              style={{
                marginTop: 24,
                borderTop: '1px solid #EAEAEA',
                borderBottom: '1px solid #EAEAEA',
                padding: '0 8px',
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'center',
                gap: '4px 24px',
              }}
            >
              <a
                href="/category"
                onClick={(e) => {
                  e.preventDefault();
                  window.history.pushState(null, '', '/category');
                  window.dispatchEvent(new PopStateEvent('popstate'));
                  window.scrollTo({ top: 0 });
                }}
                aria-current={isAll ? 'page' : undefined}
                style={{
                  padding: '12px 2px',
                  fontSize: 12,
                  fontWeight: isAll ? 700 : 600,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  color: isAll ? ACCENT : '#333',
                  borderBottom: isAll ? `2px solid ${ACCENT}` : '2px solid transparent',
                  whiteSpace: 'nowrap',
                }}
              >
                {pickLang({ en: 'All', fil: 'Lahat', ceb: 'Tanan', ilo: 'Amin' }, lang)}
              </a>
              {ARTICLE_SUBCATEGORIES.map((slug) => {
                const cat = getCategoryBySlug(slug);
                if (!cat) return null;
                const active = !isAll && cat.slug === categorySlug;
                return (
                  <a
                    key={cat.slug}
                    href={`/category/${cat.slug}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenCategory(cat.slug);
                    }}
                    aria-current={active ? 'page' : undefined}
                    style={{
                      padding: '12px 2px',
                      fontSize: 12,
                      fontWeight: active ? 700 : 600,
                      letterSpacing: '0.1em',
                      textTransform: 'uppercase',
                      color: active ? ACCENT : '#333',
                      borderBottom: active ? `2px solid ${ACCENT}` : '2px solid transparent',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {cat.label[lang]}
                  </a>
                );
              })}
            </nav>
          )}
          {!isAll && categorySlug === 'videos' && (
            <nav
              className="category-subnav"
              aria-label={pickLang({ en: 'Filter videos', fil: 'Salain ang mga video', ceb: 'Salain ang mga bidyo', ilo: 'Pilien dagiti video' }, lang)}
              style={{
                marginTop: 24,
                borderTop: '1px solid #EAEAEA',
                borderBottom: '1px solid #EAEAEA',
                padding: '0 8px',
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'center',
                gap: '4px 24px',
              }}
            >
              {(
                [
                  {
                    key: 'all',
                    label: pickLang({ en: 'All', fil: 'Lahat', ceb: 'Tanan', ilo: 'Amin' }, lang),
                    href: '/category/videos',
                  },
                  {
                    key: 'featured',
                    label: pickLang({ en: 'Featured', fil: 'Tampok', ceb: 'Pinili', ilo: 'Tampok' }, lang),
                    href: '/category/videos?type=featured',
                  },
                  {
                    key: 'explainer',
                    label: pickLang({ en: 'Explainers', fil: 'Explainers', ceb: 'Explainers', ilo: 'Explainers' }, lang),
                    href: '/category/videos?type=explainer',
                  },
                ] as const
              ).map((tab) => {
                const active = videoFilter === tab.key;
                return (
                  <a
                    key={tab.key}
                    href={tab.href}
                    onClick={(e) => {
                      e.preventDefault();
                      setVideoFilter(tab.key);
                      setVisibleCount(12);
                      window.history.replaceState(null, '', tab.href);
                    }}
                    aria-current={active ? 'page' : undefined}
                    style={{
                      padding: '12px 2px',
                      fontSize: 12,
                      fontWeight: active ? 700 : 600,
                      letterSpacing: '0.1em',
                      textTransform: 'uppercase',
                      color: active ? ACCENT : '#333',
                      borderBottom: active ? `2px solid ${ACCENT}` : '2px solid transparent',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {tab.label}
                  </a>
                );
              })}
            </nav>
          )}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 40, alignItems: 'flex-start' }}>
          {/* Main section feed */}
          <div style={{ flex: '999 1 560px', minWidth: 0 }}>
            {visibleStories.length === 0 ? (
              <p style={{ margin: 0, fontSize: 15, color: '#555' }}>
                {pickLang(
                  {
                    en: 'No articles published in this section yet.',
                    fil: 'Wala pang nailathalang artikulo sa seksyong ito.',
                    ceb: 'Wala pay namantala nga artikulo niining seksyona.',
                    ilo: 'Awan pay ti naipablaak nga artikulo iti daytoy a seksion.',
                  },
                  lang
                )}
              </p>
            ) : (
              <>
                {visibleStories.map((story, idx) => (
                <article
                  key={story.slug}
                  className="category-story"
                  style={{
                    padding: idx === 0 ? '0 0 24px' : '24px 0',
                    borderBottom: '1px solid #E5E5E5',
                  }}
                >
                  <a
                    href={`/article/${story.slug}`}
                    onClick={handleArticleClick(story.slug)}
                    className="story-card category-story-link"
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 24,
                      alignItems: 'flex-start',
                    }}
                  >
                    <div
                      className="ph ph--photo category-story-thumb"
                      style={{ flex: '1 1 240px', maxWidth: 320, aspectRatio: '3 / 2' }}
                    >
                      <img
                        src={resolveArticleImage(story.photoUrl, story.slug, story.videoPoster)}
                        alt={story.photoLabel[lang]}
                        loading="lazy"
                        onError={handleVideoThumbError}
                      />
                    </div>
                    <div className="category-story-body" style={{ flex: '999 1 280px', minWidth: 0 }}>
                      <p
                        style={{
                          margin: '0 0 6px',
                          fontSize: 11,
                          fontWeight: 600,
                          letterSpacing: '0.12em',
                          textTransform: 'uppercase',
                          color: ACCENT,
                        }}
                      >
                        {story.kicker[lang]}
                      </p>
                      <h2
                        className="story-title category-story-title"
                        style={{
                          margin: 0,
                          fontFamily: 'var(--font-sans)',
                          fontSize: 23,
                          lineHeight: 1.18,
                          fontWeight: 700,
                        }}
                      >
                        {story.title[lang]}
                      </h2>
                      <p
                        className="category-story-deck"
                        style={{ margin: '10px 0 0', fontSize: 15, lineHeight: 1.5, color: '#444' }}
                      >
                        {story.deck[lang]}
                      </p>
                      {(story.eventDate || story.eventLocation) && (
                        <p
                          style={{
                            margin: '8px 0 0',
                            fontSize: 13,
                            fontWeight: 600,
                            color: ACCENT,
                          }}
                        >
                          {[story.eventDate, story.eventLocation].filter(Boolean).join(' · ')}
                        </p>
                      )}
                      <p className="category-story-meta" style={{ margin: '12px 0 0', fontSize: 13, color: '#555' }}>
                        <span style={{ fontWeight: 600, color: '#222' }}>{story.author[lang]}</span>
                        {' · '}
                        {story.date[lang]} · {story.readTime[lang]}
                      </p>
                    </div>
                  </a>
                </article>
              ))}
              {hasMore && (
                <div style={{ marginTop: 28 }}>
                  <button
                    type="button"
                    onClick={() => setVisibleCount((n) => n + 12)}
                    style={{
                      minHeight: 44,
                      padding: '0 22px',
                      border: '1px solid #111',
                      background: '#fff',
                      color: '#111',
                      fontFamily: 'inherit',
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {pickLang(
                      {
                        en: `Show more (${stories.length - visibleCount} remaining)`,
                        fil: `Magpakita pa (${stories.length - visibleCount} natitira)`,
                        ceb: `Pagpakita pa (${stories.length - visibleCount} nahibilin)`,
                        ilo: `Ipakita pay (${stories.length - visibleCount} nabati)`,
                      },
                      lang
                    )}
                  </button>
                </div>
              )}
              </>
            )}
          </div>

          {/* Right rail: Latest across CivicTech Journal + Other sections */}
          <aside className="category-sidebar" style={{ flex: '1 1 300px', minWidth: 0 }}>
            {!isAll && moreStories.length > 0 && (
              <>
                <p
                  style={{
                    margin: '0 0 4px',
                    fontSize: 12,
                    fontWeight: 600,
                    letterSpacing: '0.12em',
                    textTransform: 'uppercase',
                    borderBottom: '2px solid #111',
                    paddingBottom: 10,
                  }}
                >
                  {pickLang(
                    {
                      en: 'More from CivicTech Journal',
                      fil: 'Iba pang balita',
                      ceb: 'Uban pang balita',
                      ilo: 'Dadduma pay a damag',
                    },
                    lang
                  )}
                </p>
                <div>
                  {moreStories.map((story, idx) => (
                    <a
                      key={story.slug}
                      href={`/article/${story.slug}`}
                      onClick={handleArticleClick(story.slug)}
                      className="story-card"
                      style={{
                        display: 'flex',
                        gap: 14,
                        padding: '16px 0',
                        borderBottom: idx < moreStories.length - 1 ? '1px solid #E5E5E5' : 'none',
                      }}
                    >
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p
                          style={{
                            margin: '0 0 4px',
                            fontSize: 11,
                            fontWeight: 600,
                            letterSpacing: '0.12em',
                            textTransform: 'uppercase',
                            color: ACCENT,
                          }}
                        >
                          {getCategoryBySlug(story.category)?.label[lang] ?? story.kicker[lang]}
                        </p>
                        <p
                          className="story-title"
                          style={{
                            margin: 0,
                            fontFamily: 'var(--font-sans)',
                            fontSize: 16,
                            lineHeight: 1.25,
                            fontWeight: 700,
                          }}
                        >
                          {story.title[lang]}
                        </p>
                        <p style={{ margin: '6px 0 0', fontSize: 12, color: '#666' }}>
                          {story.date[lang]} · {story.readTime[lang]}
                        </p>
                      </div>
                      <div className="ph ph--photo" style={{ width: 96, height: 64, flex: 'none' }}>
                        <img
                          src={resolveArticleImage(story.photoUrl, story.slug, story.videoPoster)}
                          alt={story.title[lang]}
                          loading="lazy"
                          onError={handleVideoThumbError}
                        />
                      </div>
                    </a>
                  ))}
                </div>
              </>
            )}

            {isAll && (
              <div className="category-tools-rail" style={{ marginTop: 0 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                    borderBottom: '2px solid #111',
                    paddingBottom: 10,
                    marginBottom: 4,
                  }}
                >
                  <p
                    style={{
                      margin: 0,
                      fontSize: 12,
                      fontWeight: 600,
                      letterSpacing: '0.12em',
                      textTransform: 'uppercase',
                    }}
                  >
                    {t.home.civicTools}
                  </p>
                  <a
                    href="/civictools"
                    onClick={handleOpenCivicToolsClick}
                    className="section-more-link"
                    style={{ fontSize: 12, fontWeight: 600, color: ACCENT }}
                  >
                    {DIRECTORY_ENTRIES.length} {pickLang({ en: 'entries →', fil: 'nakalista →', ceb: 'nakalista →', ilo: 'nailista →' }, lang)}
                  </a>
                </div>
                <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                  {randomTools.map((entry) => (
                    <li key={entry.slug} style={{ borderBottom: '1px solid #E5E5E5' }}>
                      <a
                        href={entry.website || '/civictools'}
                        target={entry.website ? '_blank' : undefined}
                        rel={entry.website ? 'noreferrer' : undefined}
                        style={{ display: 'block', padding: '14px 0' }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 8,
                            marginBottom: 4,
                          }}
                        >
                          <span style={{ fontSize: 15, fontWeight: 600, color: '#111' }}>
                            {entry.title}
                          </span>
                          <span
                            style={{
                              flex: 'none',
                              fontSize: 11,
                              fontWeight: 600,
                              padding: '2px 7px',
                              background: '#F4F6FA',
                              color: ACCENT,
                            }}
                          >
                            {STATUS_LABELS[entry.status]?.[lang] ?? entry.status}
                          </span>
                        </div>
                        <p style={{ margin: 0, fontSize: 13, lineHeight: 1.45, color: '#555' }}>
                          {getLocalizedSummary(entry.slug, entry.summary, lang, entry.summaryFil)}
                        </p>
                        {entry.sectors[0] && (
                          <p
                            style={{
                              margin: '6px 0 0',
                              fontSize: 11,
                              fontWeight: 600,
                              letterSpacing: '0.06em',
                              textTransform: 'uppercase',
                              color: '#666',
                            }}
                          >
                            {SECTOR_LABELS[entry.sectors[0]]?.[lang] ?? entry.sectors[0]}
                          </p>
                        )}
                      </a>
                    </li>
                  ))}
                  <li>
                    <a
                      href="/civictools"
                      onClick={handleOpenCivicToolsClick}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 12,
                        padding: '14px 0',
                        fontSize: 14,
                        fontWeight: 600,
                        color: ACCENT,
                      }}
                    >
                      {t.home.tool4} <span aria-hidden="true">→</span>
                    </a>
                  </li>
                </ul>
              </div>
            )}
          </aside>
        </div>
      </main>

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
