import { useEffect, useState, type MouseEvent } from 'react';
import { BRAND } from '../brand';
import { BudgetWatchBanner } from '../components/BudgetWatchBanner';
import { Footer } from '../components/Footer';
import { NewsletterBand } from '../components/NewsletterBand';
import { SiteHeader } from '../components/SiteHeader';
import { VideoLightboxModal } from '../components/VideoLightboxModal';
import {
  getCategoryBySlug,
  type CategorySlug,
} from '../data/articles';
import { handleVideoThumbError, parseVideoEmbed, resolveArticleImage } from '../data/videoEmbed';
import {
  mapD1RowToArticle,
  readCachedD1Articles,
  writeCachedD1Articles,
  type CachedArticleItem,
  type D1ApiArticle,
} from '../data/articlesCache';
import { DIRECTORY_ENTRIES } from '../data/directory';
import { getLocalizedSummary } from '../data/directoryI18n';
import {
  formatTodayDate,
  pickLang,
  SECTOR_LABELS,
  STATUS_LABELS,
  TRANSLATIONS,
  type Lang,
} from '../data/i18n';
import type { InfoPageSlug } from '../data/infoPages';

const ACCENT = '#0A44BD';

const probedVideoDurationCache = new Map<string, string>();

function formatDurationSeconds(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '';
  const total = Math.round(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function isDirectVideoSrc(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  return /^\/media\/videos\//i.test(trimmed) || /\.(mp4|webm|mov|ogg)(\?|$)/i.test(trimmed);
}

function useVideoDuration(story: CachedArticleItem): string {
  const saved = (story.videoDuration || '').trim();
  const src = (story.photoUrl || '').trim();
  const [detected, setDetected] = useState<string>(() =>
    saved || (src ? probedVideoDurationCache.get(src) || '' : '')
  );

  useEffect(() => {
    if (saved) {
      setDetected(saved);
      return;
    }
    if (!src || !isDirectVideoSrc(src)) return;
    const cached = probedVideoDurationCache.get(src);
    if (cached !== undefined) {
      setDetected(cached);
      return;
    }
    let cancelled = false;
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    const cleanup = () => {
      video.onloadedmetadata = null;
      video.onerror = null;
      video.removeAttribute('src');
      video.load();
    };
    video.onloadedmetadata = () => {
      const formatted = formatDurationSeconds(video.duration);
      probedVideoDurationCache.set(src, formatted);
      if (!cancelled && formatted) setDetected(formatted);
      cleanup();
    };
    video.onerror = () => {
      probedVideoDurationCache.set(src, '');
      cleanup();
    };
    video.src = src;
    return () => {
      cancelled = true;
      cleanup();
    };
  }, [saved, src]);

  return saved || detected;
}

function VideoDurationInline({ story }: { story: CachedArticleItem }) {
  const duration = useVideoDuration(story);
  if (!duration) return null;
  return <> · {duration}</>;
}

function VideoWatchBadge({ story, fallback }: { story: CachedArticleItem; fallback: string }) {
  const duration = useVideoDuration(story);
  return <>▶ {duration || fallback}</>;
}

interface HomePageProps {
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  onOpenArticle: (slug: string) => void;
  onOpenCategory: (slug: CategorySlug) => void;
  onOpenAllArticles?: () => void;
  onOpenCivicTools: () => void;
  onOpenSubmit: (hash?: string) => void;
  onOpenInfo: (slug: InfoPageSlug) => void;
}

export function HomePage({
  lang,
  onLangChange,
  onOpenArticle,
  onOpenCategory,
  onOpenAllArticles,
  onOpenCivicTools,
  onOpenSubmit,
  onOpenInfo,
}: HomePageProps) {
  const t = TRANSLATIONS[lang];
  const initialCached = readCachedD1Articles();
  const [d1Stories, setD1Stories] = useState<CachedArticleItem[]>(initialCached ?? []);
  const [loadingFeed, setLoadingFeed] = useState(initialCached === null);
  const [activeVideoStory, setActiveVideoStory] = useState<CachedArticleItem | null>(null);
  useEffect(() => {
    fetch('/api/articles')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { ok?: boolean; articles?: D1ApiArticle[] } | null) => {
        if (!data?.ok || !data.articles) return;
        const mapped = data.articles.map(mapD1RowToArticle);
        setD1Stories(mapped);
        writeCachedD1Articles(mapped);
      })
      .catch(() => {
        // fallback to static articles in plain Vite dev
      })
      .finally(() => {
        setLoadingFeed(false);
      });
  }, []);

  const feedStories: CachedArticleItem[] = d1Stories;
  const articleFeed = feedStories.filter(
    (s) => s.category !== 'videos' && s.category !== 'events'
  );
  const leadStory: CachedArticleItem | undefined = articleFeed[0];
  const topStories = articleFeed.slice(1, 6);
  const topSlugs = new Set(
    [leadStory?.slug, ...topStories.map((s) => s.slug)].filter(Boolean) as string[]
  );
  const latestStories = articleFeed
    .filter((s) => !topSlugs.has(s.slug))
    .slice(0, 8);
  const longReadStory: CachedArticleItem | undefined =
    articleFeed.find((s) => s.isLongRead) ?? leadStory;
  const allVideoStories = feedStories.filter((s) => s.category === 'videos');
  const allEventStories = feedStories.filter((s) => s.category === 'events');
  const featuredVideoStories = allVideoStories
    .filter((s) => (s.videoType || 'featured') === 'featured')
    .slice(0, 3);
  const explainerVideoStories = allVideoStories
    .filter((s) => s.videoType === 'explainer')
    .slice(0, 3);
  const shownVideoSlugs = new Set([
    ...featuredVideoStories.map((s) => s.slug),
    ...explainerVideoStories.map((s) => s.slug),
  ]);
  const eventStories = allEventStories.slice(0, 3);
  const moreVideoStories = allVideoStories
    .filter((s) => !shownVideoSlugs.has(s.slug))
    .slice(0, 4);
  const moreEventStories = allEventStories.slice(3, 6);
  const opinionStories = feedStories.filter((s) => s.category === 'opinion').slice(0, 3);

  const featuredTools = [
    ...DIRECTORY_ENTRIES.filter((e) => e.kind === 'project' && e.website).slice(0, 3),
    ...DIRECTORY_ENTRIES.filter((e) => e.kind === 'cso' && e.website).slice(0, 1),
  ];

  const handleOpenArticle = (slug: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    onOpenArticle(slug);
  };

  const handleOpenVideo = (story: CachedArticleItem) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (parseVideoEmbed(story.photoUrl)) {
      setActiveVideoStory(story);
    } else {
      onOpenArticle(story.slug);
    }
  };

  const handleOpenCivicTools = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    onOpenCivicTools();
  };

  const handleOpenAll = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    onOpenAllArticles?.();
  };

  return (
    <div style={{ fontFamily: 'var(--font-sans)', color: '#111', background: '#fff' }}>
      <SiteHeader
        lang={lang}
        onLangChange={onLangChange}
        onBackHome={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        onOpenCategory={onOpenCategory}
        onOpenCivicTools={onOpenCivicTools}
        onSubscribe={() =>
          document.getElementById('newsletter')?.scrollIntoView({ behavior: 'smooth' })
        }
      />

      {/* Edition utility strip */}
      <div className="edition-strip">
        <div className="edition-strip-inner">
          <span>{formatTodayDate(lang)}</span>
          <div className="edition-strip-right">
            <span>
              {pickLang(
                {
                  en: 'Philippine Civic Tech & Digital Government',
                  fil: 'Civic Tech at Digital na Pamahalaan ng Pilipinas',
                  ceb: 'Civic Tech ug Digital nga Pangagamhanan sa Pilipinas',
                  ilo: 'Civic Tech ken Digital a Panagturay iti Pilipinas',
                },
                lang
              )}
            </span>
          </div>
        </div>
      </div>

      <main id="main-content" className="home-main" style={{ maxWidth: 1380, margin: '0 auto', padding: '24px 24px 0' }}>
        <section className="home-masthead" aria-labelledby="home-title">
          <div>
            <p className="home-masthead-kicker">
              {pickLang(
                {
                  en: 'Technology for the people.',
                  fil: 'Teknolohiya para sa mamamayan.',
                  ceb: 'Teknolohiya alang sa katawhan.',
                  ilo: 'Teknolohiya para kadagiti umili.',
                },
                lang
              )}
            </p>
            <h1 id="home-title" className="home-masthead-title">{BRAND.name}</h1>
          </div>
          <p className="home-masthead-blurb">
            {pickLang(
              {
                en: 'Independent reporting on the ideas, tools, and people making Philippine government more open, accountable, and responsive.',
                fil: 'Mga ulat tungkol sa mga ideya, kasangkapan, at taong nagsusulong ng bukas, may pananagutan, at tumutugong pamahalaan sa Pilipinas.',
                ceb: 'Independenteng pagtaho bahin sa mga ideya, himan, ug tawo nga nagpalambo sa mas bukas, may tulubagon, ug matinud-anong pangagamhanan sa Pilipinas.',
                ilo: 'Independiente a panagipadamag maipapan kadagiti kapanunotan, ramit, ken tattao a mangitantandudo iti nalukatan ken mapagtalkan a panagturay idiay Pilipinas.',
              },
              lang
            )}
          </p>
        </section>

        <BudgetWatchBanner />

        {/* Lead + rail */}
        <section
          className="home-lead-section"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 32,
            paddingBottom: 32,
            borderBottom: '1px solid #E5E5E5',
          }}
        >
          <article className="story-card" style={{ flex: '999 1 560px', minWidth: 0 }}>
            <p
              style={{
                margin: '0 0 18px',
                fontSize: 12,
                fontWeight: 600,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                borderBottom: `2px solid ${ACCENT}`,
                paddingBottom: 10,
              }}
            >
              {pickLang({ en: 'Headlines', fil: 'Mga Balita', ceb: 'Mga Pangulong Balita', ilo: 'Dagiti Kangrunaan a Damag' }, lang)}
            </p>
            {loadingFeed || !leadStory ? (
              <div aria-busy="true" aria-label="Loading lead story">
                <div style={{ aspectRatio: '16 / 9', width: '100%', background: '#F4F6FA' }} />
                <div style={{ height: 14, width: 90, background: '#F4F6FA', margin: '20px 0 12px' }} />
                <div style={{ height: 42, width: '90%', background: '#F4F6FA', marginBottom: 10 }} />
                <div style={{ height: 42, width: '65%', background: '#F4F6FA', marginBottom: 16 }} />
                <div style={{ height: 22, width: '80%', background: '#F4F6FA' }} />
              </div>
            ) : (
              <>
                <a
                  href={`/article/${leadStory.slug}`}
                  onClick={handleOpenArticle(leadStory.slug)}
                  style={{ display: 'block' }}
                >
                  <div
                    className="ph ph--photo"
                    style={{
                      aspectRatio: '16 / 9',
                      width: '100%',
                    }}
                  >
                    <img
                      src={resolveArticleImage(leadStory.photoUrl, leadStory.slug, leadStory.videoPoster)}
                      alt={leadStory.title[lang]}
                    />
                  </div>
                </a>
                {leadStory.photoLabel[lang] && (
                  <p style={{ margin: '8px 0 0', fontSize: 12, color: '#666', lineHeight: 1.4 }}>
                    {leadStory.photoLabel[lang]}
                  </p>
                )}
                <p
                  style={{
                    margin: '16px 0 8px',
                    fontSize: 12,
                    fontWeight: 600,
                    letterSpacing: '0.12em',
                    textTransform: 'uppercase',
                    color: ACCENT,
                  }}
                >
                  {getCategoryBySlug(leadStory.category)?.label[lang] ?? leadStory.kicker[lang]}
                </p>
                <h2
                  className="hero-title story-title"
                  style={{
                    margin: 0,
                    fontFamily: 'var(--font-sans)',
                    fontWeight: 700,
                    fontSize: 44,
                    lineHeight: 1.08,
                    letterSpacing: '-0.015em',
                  }}
                >
                  <a href={`/article/${leadStory.slug}`} onClick={handleOpenArticle(leadStory.slug)}>
                    {leadStory.title[lang]}
                  </a>
                </h2>
                <p
                  className="home-lead-deck"
                  style={{
                    margin: '14px 0 0',
                    fontFamily: 'var(--font-sans)',
                    fontSize: 18,
                    lineHeight: 1.45,
                    color: '#333',
                    maxWidth: 720,
                  }}
                >
                  {leadStory.deck[lang]}
                </p>
                <p style={{ margin: '16px 0 0', fontSize: 13, color: '#555' }}>
                  {leadStory.date[lang]} · {leadStory.readTime[lang]}
                </p>
              </>
            )}
          </article>

          <aside
            aria-label={pickLang({ en: 'Latest Stories', fil: 'Mga Pinakabagong Balita', ceb: 'Pinakabag-ong Balita', ilo: 'Kabaruanan a Damag' }, lang)}
            className="home-top-rail"
            style={{
              flex: '1 1 320px',
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <p
              style={{
                margin: '0 0 4px',
                fontSize: 12,
                fontWeight: 600,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                borderBottom: `2px solid ${ACCENT}`,
                paddingBottom: 10,
              }}
            >
              {pickLang({ en: 'Latest Stories', fil: 'Mga Pinakabagong Balita', ceb: 'Pinakabag-ong Balita', ilo: 'Kabaruanan a Damag' }, lang)}
            </p>
            {topStories.map((story, idx) => (
              <a
                key={story.slug}
                href={`/article/${story.slug}`}
                onClick={handleOpenArticle(story.slug)}
                className="story-card"
                style={{
                  display: 'flex',
                  gap: 16,
                  padding: '18px 0',
                  borderBottom: idx < topStories.length - 1 ? '1px solid #E5E5E5' : 'none',
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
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
                    {getCategoryBySlug(story.category)?.label[lang] ?? story.kicker[lang]}
                  </p>
                  <p
                    className="story-title"
                    style={{
                      margin: 0,
                      fontFamily: 'var(--font-sans)',
                      fontSize: 17,
                      lineHeight: 1.3,
                      fontWeight: 700,
                    }}
                  >
                    {story.title[lang]}
                  </p>
                  <p style={{ margin: '6px 0 0', fontSize: 12, color: '#666' }}>
                    {story.date[lang]} · {story.readTime[lang]}
                  </p>
                </div>
                <div className="ph ph--photo top-story-thumb">
                  <img
                    src={resolveArticleImage(story.photoUrl, story.slug, story.videoPoster)}
                    alt={story.title[lang]}
                    loading="lazy"
                  />
                </div>
              </a>
            ))}
          </aside>
        </section>

        {/* Latest */}
        <section
          aria-labelledby="latest"
          className="home-section"
          style={{ padding: '32px 0', borderBottom: '1px solid #E5E5E5' }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              borderBottom: '2px solid #111',
              paddingBottom: 10,
              marginBottom: 24,
            }}
          >
            <h2
              id="latest"
              style={{
                margin: 0,
                fontSize: 12,
                fontWeight: 600,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
              }}
            >
              {t.home.topStories}
            </h2>
            <a href="/category" onClick={handleOpenAll} className="section-more-link"
                style={{ fontSize: 13, fontWeight: 600, color: ACCENT }}>
              {t.home.viewAll}
            </a>
          </div>
          <div
            className="home-latest-grid home-top-stories-grid"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))',
              gap: 32,
            }}
          >
            {latestStories.map((story) => (
              <article key={story.slug} style={{ display: 'flex' }}>
                <a
                  href={`/article/${story.slug}`}
                  onClick={handleOpenArticle(story.slug)}
                  className="story-card"
                  style={{ display: 'flex', flexDirection: 'column', width: '100%' }}
                >
                  <div className="ph ph--photo home-compact-card-thumb" style={{ aspectRatio: '3 / 2' }}>
                    <img
                      src={resolveArticleImage(story.photoUrl, story.slug, story.videoPoster)}
                      alt={story.title[lang]}
                      loading="lazy"
                    />
                  </div>
                  <div className="home-compact-card-body">
                    <p
                      style={{
                        margin: '14px 0 6px',
                        fontSize: 11,
                        fontWeight: 600,
                        letterSpacing: '0.12em',
                        textTransform: 'uppercase',
                        color: ACCENT,
                      }}
                    >
                      {getCategoryBySlug(story.category)?.label[lang] ?? story.kicker[lang]}
                    </p>
                    <h3
                      className="story-title"
                      style={{
                        margin: 0,
                        fontFamily: 'var(--font-sans)',
                        fontSize: 20,
                        lineHeight: 1.2,
                        fontWeight: 700,
                      }}
                    >
                      {story.title[lang]}
                    </h3>
                    <p style={{ margin: 'auto 0 0', paddingTop: 12, fontSize: 12, color: '#666' }}>
                      {story.date[lang]} · {story.readTime[lang]}
                    </p>
                  </div>
                </a>
              </article>
            ))}
          </div>
        </section>

        {/* Featured Videos & Explainer Videos */}
        {[
          {
            id: 'featured-videos',
            heading: pickLang(
              { en: 'Featured Videos', fil: 'Mga Tampok na Video', ceb: 'Mga Piniling Bidyo', ilo: 'Dagiti Tampok a Video' },
              lang
            ),
            items: featuredVideoStories,
            viewAllHref: '/category/videos?type=featured',
          },
          {
            id: 'explainer-videos',
            heading: pickLang(
              { en: 'Explainer Videos', fil: 'Mga Explainer Video', ceb: 'Mga Explainer Bidyo', ilo: 'Dagiti Explainer Video' },
              lang
            ),
            items: explainerVideoStories,
            viewAllHref: '/category/videos?type=explainer',
          },
        ].map(
          (section) =>
            section.items.length > 0 && (
              <section
                key={section.id}
                aria-labelledby={section.id}
                className="home-section"
                style={{ padding: '32px 0', borderBottom: '1px solid #E5E5E5' }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'baseline',
                    justifyContent: 'space-between',
                    borderBottom: '2px solid #111',
                    paddingBottom: 10,
                    marginBottom: 24,
                  }}
                >
                  <h2
                    id={section.id}
                    style={{
                      margin: 0,
                      fontSize: 12,
                      fontWeight: 600,
                      letterSpacing: '0.12em',
                      textTransform: 'uppercase',
                    }}
                  >
                    {section.heading}
                  </h2>
                  <a
                    href={section.viewAllHref}
                    onClick={(e) => {
                      e.preventDefault();
                      window.history.pushState(null, '', section.viewAllHref);
                      window.dispatchEvent(new PopStateEvent('popstate'));
                      window.scrollTo({ top: 0 });
                    }}
                    className="section-more-link"
                    style={{ fontSize: 13, fontWeight: 600, color: ACCENT }}
                  >
                    {t.home.viewAll}
                  </a>
                </div>
                <div
                  className="home-latest-grid home-media-grid home-videos-grid"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
                    gap: 32,
                  }}
                >
                  {section.items.map((story) => (
                    <article key={story.slug} style={{ display: 'flex' }}>
                      <a
                        href={`/article/${story.slug}`}
                        onClick={handleOpenVideo(story)}
                        className="story-card"
                        style={{ display: 'flex', flexDirection: 'column', width: '100%' }}
                      >
                        <div
                          className="ph ph--photo home-compact-card-thumb"
                          style={{ aspectRatio: '16 / 9', position: 'relative' }}
                        >
                          <img
                            src={resolveArticleImage(story.photoUrl, story.slug, story.videoPoster)}
                            alt={story.title[lang]}
                            loading="lazy"
                            onError={handleVideoThumbError}
                          />
                          <span
                            className="home-video-badge"
                            aria-hidden="true"
                            style={{
                              position: 'absolute',
                              left: 10,
                              bottom: 10,
                              background: 'rgba(13, 27, 42, 0.9)',
                              color: '#fff',
                              fontSize: 10,
                              fontWeight: 700,
                              letterSpacing: '0.1em',
                              padding: '5px 9px',
                              textTransform: 'uppercase',
                            }}
                          >
                            <VideoWatchBadge
                              story={story}
                              fallback={pickLang({ en: 'Watch', fil: 'Panoorin', ceb: 'Tan-awa', ilo: 'Buyaen' }, lang)}
                            />
                          </span>
                        </div>
                        <div className="home-compact-card-body">
                          <p
                            style={{
                              margin: '14px 0 6px',
                              fontSize: 11,
                              fontWeight: 600,
                              letterSpacing: '0.12em',
                              textTransform: 'uppercase',
                              color: ACCENT,
                            }}
                          >
                            {story.kicker[lang]}
                          </p>
                          <h3
                            className="story-title"
                            style={{
                              margin: 0,
                              fontFamily: 'var(--font-sans)',
                              fontSize: 20,
                              lineHeight: 1.2,
                              fontWeight: 700,
                            }}
                          >
                            {story.title[lang]}
                          </h3>
                          <p style={{ margin: 'auto 0 0', paddingTop: 12, fontSize: 12, color: '#666' }}>
                            {story.date[lang]}
                            <VideoDurationInline story={story} />
                          </p>
                        </div>
                      </a>
                    </article>
                  ))}
                </div>
              </section>
            )
        )}

        {/* Latest Events */}
        {eventStories.length > 0 && (
          <section
            aria-labelledby="latest-events"
            className="home-section"
            style={{ padding: '32px 0', borderBottom: '1px solid #E5E5E5' }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                borderBottom: '2px solid #111',
                paddingBottom: 10,
                marginBottom: 24,
              }}
            >
              <h2
                id="latest-events"
                style={{
                  margin: 0,
                  fontSize: 12,
                  fontWeight: 600,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                }}
              >
                {pickLang({ en: 'Latest Events', fil: 'Mga Pinakabagong Event', ceb: 'Pinakabag-ong Hitabo', ilo: 'Kabaruanan a Pasamak' }, lang)}
              </h2>
              <a
                href="/category/events"
                onClick={(e) => {
                  e.preventDefault();
                  onOpenCategory('events');
                }}
                className="section-more-link"
                style={{ fontSize: 13, fontWeight: 600, color: ACCENT }}
              >
                {t.home.viewAll}
              </a>
            </div>
            <div
              className="home-latest-grid home-media-grid home-events-grid"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
                gap: 32,
              }}
            >
              {eventStories.map((story) => {
                const meta = [story.eventDate, story.eventLocation].filter(Boolean).join(' · ');
                return (
                  <article key={story.slug} style={{ display: 'flex' }}>
                    <a
                      href={`/article/${story.slug}`}
                      onClick={handleOpenArticle(story.slug)}
                      className="story-card"
                      style={{ display: 'flex', flexDirection: 'column', width: '100%' }}
                    >
                      <div className="ph ph--photo home-compact-card-thumb" style={{ aspectRatio: '3 / 2' }}>
                        <img
                          src={resolveArticleImage(story.photoUrl, story.slug, story.videoPoster)}
                          alt={story.title[lang]}
                          loading="lazy"
                          onError={handleVideoThumbError}
                        />
                      </div>
                      <div className="home-compact-card-body">
                        <p
                          style={{
                            margin: '14px 0 6px',
                            fontSize: 11,
                            fontWeight: 600,
                            letterSpacing: '0.12em',
                            textTransform: 'uppercase',
                            color: ACCENT,
                          }}
                        >
                          {meta || story.kicker[lang]}
                        </p>
                        <h3
                          className="story-title"
                          style={{
                            margin: 0,
                            fontFamily: 'var(--font-sans)',
                            fontSize: 20,
                            lineHeight: 1.2,
                            fontWeight: 700,
                          }}
                        >
                          {story.title[lang]}
                        </h3>
                        <p style={{ margin: 'auto 0 0', paddingTop: 12, fontSize: 12, color: '#666' }}>
                          {story.date[lang]} · {story.readTime[lang]}
                        </p>
                      </div>
                    </a>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* Feature band */}
        {longReadStory && (
        <section aria-labelledby="feature" className="long-read-band">
          <a
            href={`/article/${longReadStory.slug}`}
            onClick={handleOpenArticle(longReadStory.slug)}
            className="ph ph--photo"
            style={{ flex: '999 1 520px', minWidth: 0, aspectRatio: '21 / 9', display: 'block' }}
          >
            <img
              src={resolveArticleImage(longReadStory.photoUrl, longReadStory.slug, longReadStory.videoPoster)}
              alt={longReadStory.title[lang]}
              loading="lazy"
            />
          </a>
          <div style={{ flex: '1 1 340px', minWidth: 0 }}>
            <p
              style={{
                margin: '0 0 10px',
                fontSize: 12,
                fontWeight: 600,
                letterSpacing: '0.14em',
                textTransform: 'uppercase',
                color: '#8AB4FF',
              }}
            >
              {t.home.longRead}
            </p>
            <h2
              id="feature"
              className="feature-title"
              style={{
                margin: 0,
                fontFamily: 'var(--font-sans)',
                fontSize: 32,
                lineHeight: 1.12,
                fontWeight: 700,
              }}
            >
              <a
                href={`/article/${longReadStory.slug}`}
                onClick={handleOpenArticle(longReadStory.slug)}
              >
                {longReadStory.title[lang]}
              </a>
            </h2>
            <p
              className="home-longread-deck"
              style={{
                margin: '14px 0 0',
                fontFamily: 'var(--font-sans)',
                fontSize: 17,
                lineHeight: 1.5,
                color: '#D7E0EC',
              }}
            >
              {longReadStory.deck[lang]}
            </p>
            <p style={{ margin: '16px 0 0', fontSize: 13, color: '#9FB1C8' }}>
              {longReadStory.date[lang]} · {longReadStory.readTime[lang]}
            </p>
          </div>
        </section>
        )}

        {/* Older Videos + Events (#4 onwards) */}
        {(moreVideoStories.length > 0 || moreEventStories.length > 0) && (
          <section
            className="home-section home-opinion-section"
            style={{
              padding: '32px 0',
              display: 'flex',
              flexWrap: 'wrap',
              gap: 48,
              borderBottom: '1px solid #E5E5E5',
            }}
          >
            {moreVideoStories.length > 0 && (
              <div style={{ flex: '999 1 560px', minWidth: 0 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                    borderBottom: '2px solid #111',
                    paddingBottom: 10,
                    marginBottom: 20,
                  }}
                >
                  <h2
                    style={{
                      margin: 0,
                      fontSize: 12,
                      fontWeight: 600,
                      letterSpacing: '0.12em',
                      textTransform: 'uppercase',
                    }}
                  >
                    {pickLang({ en: 'Videos', fil: 'Mga Bidyo', ceb: 'Mga Bidyo', ilo: 'Dagiti Video' }, lang)}
                  </h2>
                  <a
                    href="/category/videos"
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenCategory('videos');
                    }}
                    className="section-more-link"
                style={{ fontSize: 12, fontWeight: 600, color: ACCENT }}
                  >
                    {t.home.viewAll}
                  </a>
                </div>
                <div className="videos-2x2-grid">
                  {moreVideoStories.map((story) => (
                    <a
                      key={story.slug}
                      href={`/article/${story.slug}`}
                      onClick={handleOpenVideo(story)}
                      className="story-card"
                      style={{ display: 'block' }}
                    >
                      <div
                        className="ph ph--photo"
                        style={{ aspectRatio: '16 / 9', position: 'relative' }}
                      >
                        <img
                          src={resolveArticleImage(story.photoUrl, story.slug, story.videoPoster)}
                          alt={story.title[lang]}
                          loading="lazy"
                          onError={handleVideoThumbError}
                        />
                        <span
                          aria-hidden="true"
                          style={{
                            position: 'absolute',
                            left: 10,
                            bottom: 10,
                            background: 'rgba(13, 27, 42, 0.9)',
                            color: '#fff',
                            fontSize: 10,
                            fontWeight: 700,
                            letterSpacing: '0.1em',
                            padding: '5px 9px',
                            textTransform: 'uppercase',
                          }}
                        >
                          <VideoWatchBadge
                            story={story}
                            fallback={pickLang({ en: 'Watch', fil: 'Panoorin', ceb: 'Tan-awa', ilo: 'Buyaen' }, lang)}
                          />
                        </span>
                      </div>
                      <p
                        style={{
                          margin: '9px 0 4px',
                          fontSize: 11,
                          fontWeight: 600,
                          letterSpacing: '0.1em',
                          textTransform: 'uppercase',
                          color: ACCENT,
                        }}
                      >
                        {story.kicker[lang]}
                        <span style={{ color: '#666', fontWeight: 500, letterSpacing: '0.02em' }}>
                          {' · '}
                          {story.date[lang]}
                          <VideoDurationInline story={story} />
                        </span>
                      </p>
                      <h3
                        className="story-title"
                        style={{
                          margin: 0,
                          fontFamily: 'var(--font-sans)',
                          fontSize: 16,
                          lineHeight: 1.24,
                          fontWeight: 700,
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                        }}
                      >
                        {story.title[lang]}
                      </h3>
                    </a>
                  ))}
                </div>
              </div>
            )}

            {moreEventStories.length > 0 && (
              <aside style={{ flex: '1 1 320px', minWidth: 0 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                    borderBottom: '2px solid #111',
                    paddingBottom: 10,
                    marginBottom: 20,
                  }}
                >
                  <h2
                    style={{
                      margin: 0,
                      fontSize: 12,
                      fontWeight: 600,
                      letterSpacing: '0.12em',
                      textTransform: 'uppercase',
                    }}
                  >
                    {pickLang({ en: 'Events', fil: 'Mga Event', ceb: 'Mga Hitabo', ilo: 'Dagiti Pasamak' }, lang)}
                  </h2>
                  <a
                    href="/category/events"
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenCategory('events');
                    }}
                    className="section-more-link"
                style={{ fontSize: 12, fontWeight: 600, color: ACCENT }}
                  >
                    {t.home.viewAll}
                  </a>
                </div>
                <div style={{ background: '#F4F6FA', padding: '4px 20px 8px' }}>
                  {moreEventStories.map((story, idx) => {
                    const meta = [story.eventDate, story.eventLocation].filter(Boolean).join(' · ');
                    return (
                      <a
                        key={story.slug}
                        href={`/article/${story.slug}`}
                        onClick={handleOpenArticle(story.slug)}
                        className="story-card"
                        style={{
                          display: 'block',
                          padding: '16px 0',
                          borderBottom:
                            idx === moreEventStories.length - 1 ? 'none' : '1px solid #E2E5EC',
                        }}
                      >
                        <p
                          style={{
                            margin: '0 0 6px',
                            fontSize: 11,
                            fontWeight: 700,
                            letterSpacing: '0.1em',
                            textTransform: 'uppercase',
                            color: ACCENT,
                          }}
                        >
                          {meta || story.kicker[lang]}
                        </p>
                        <h3
                          className="story-title"
                          style={{
                            margin: 0,
                            fontFamily: 'var(--font-sans)',
                            fontSize: 17,
                            lineHeight: 1.25,
                            fontWeight: 700,
                          }}
                        >
                          {story.title[lang]}
                        </h3>
                        <p
                          style={{
                            margin: '6px 0 8px',
                            fontSize: 13,
                            lineHeight: 1.45,
                            color: '#555',
                          }}
                        >
                          {story.deck[lang]}
                        </p>
                        <span style={{ fontSize: 12, fontWeight: 600, color: ACCENT }}>
                          {pickLang({ en: 'Event details →', fil: 'Detalye ng event →', ceb: 'Detalye sa hitabo →', ilo: 'Detalye ti pasamak →' }, lang)}
                        </span>
                      </a>
                    );
                  })}
                </div>
              </aside>
            )}
          </section>
        )}

        {/* Opinion + Tools */}
        <section
          className="home-section home-opinion-section"
          style={{
            padding: '32px 0',
            display: 'flex',
            flexWrap: 'wrap',
            gap: 48,
            borderBottom: '1px solid #E5E5E5',
          }}
        >
          <div style={{ flex: '999 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column' }}>
            <h2
              style={{
                margin: '0 0 24px',
                fontSize: 12,
                fontWeight: 600,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                borderBottom: '2px solid #111',
                paddingBottom: 10,
              }}
            >
              {t.nav.opinion}
            </h2>
            <div
              className="home-opinion-grid"
              style={{
                flex: 1,
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))',
                gap: 28,
              }}
            >
              {opinionStories.map((story) => (
                  <a
                    key={story.slug}
                    href={`/article/${story.slug}`}
                    onClick={handleOpenArticle(story.slug)}
                    className="story-card opinion-card"
                    style={{ display: 'flex', flexDirection: 'column' }}
                  >
                    <p
                      className="story-title"
                      style={{
                        margin: 0,
                        fontFamily: 'var(--font-sans)',
                        fontStyle: 'italic',
                        fontSize: 22,
                        lineHeight: 1.24,
                        textWrap: 'wrap',
                      }}
                    >
                      {story.title[lang]}
                    </p>
                    <p
                      style={{
                        margin: 'auto 0',
                        padding: '12px 0',
                        fontSize: 14,
                        lineHeight: 1.5,
                        color: '#444',
                      }}
                    >
                      {story.deck[lang]}
                    </p>
                    <div
                      style={{
                        paddingTop: 10,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        flexWrap: 'wrap',
                      }}
                    >
                      <span style={{ fontSize: 12, color: '#666' }}>
                        {story.date[lang]}
                      </span>
                      <span style={{ fontSize: 12, color: '#666' }}>
                        {story.readTime[lang]}
                      </span>
                    </div>
                  </a>
              ))}
            </div>
          </div>
          <aside
            aria-labelledby="tools"
            style={{ flex: '1 1 320px', minWidth: 0, display: 'flex', flexDirection: 'column' }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'baseline',
                borderBottom: '2px solid #111',
                paddingBottom: 10,
                marginBottom: 24,
              }}
            >
              <h2
                id="tools"
                style={{
                  margin: 0,
                  fontSize: 12,
                  fontWeight: 600,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                }}
              >
                {t.home.civicTools}
              </h2>
              <a
                href="/civictools"
                onClick={handleOpenCivicTools}
                className="section-more-link"
                style={{ fontSize: 12, fontWeight: 600, color: ACCENT }}
              >
                {DIRECTORY_ENTRIES.length} {pickLang({ en: 'entries →', fil: 'nakalista →', ceb: 'nakalista →', ilo: 'nailista →' }, lang)}
              </a>
            </div>
            <ul
              className="civic-tools-panel"
              style={{
                listStyle: 'none',
                margin: 0,
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              {featuredTools.map((entry, idx) => (
                <li
                  key={entry.slug}
                  className={idx >= 2 ? 'civic-tool-mobile-only' : undefined}
                  style={{ borderBottom: '1px solid #E5E5E5' }}
                >
                  <a
                    href={entry.website || '/civictools'}
                    target={entry.website ? '_blank' : undefined}
                    rel={entry.website ? 'noreferrer' : undefined}
                    style={{
                      display: 'block',
                      padding: '14px 0',
                    }}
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
                    <p
                      style={{
                        margin: 0,
                        fontSize: 13,
                        lineHeight: 1.45,
                        color: '#555',
                      }}
                    >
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
              <li style={{ marginTop: 'auto' }}>
                <a
                  href="/civictools"
                  onClick={handleOpenCivicTools}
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
          </aside>
        </section>

      </main>

      <NewsletterBand lang={lang} fullBleed />

      <Footer
        lang={lang}
        onBackHome={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        onOpenCivicTools={onOpenCivicTools}
        onOpenSubmit={onOpenSubmit}
        onOpenInfo={onOpenInfo}
      />

      <VideoLightboxModal
        story={activeVideoStory}
        lang={lang}
        onClose={() => setActiveVideoStory(null)}
        onOpenArticle={onOpenArticle}
      />
    </div>
  );
}
