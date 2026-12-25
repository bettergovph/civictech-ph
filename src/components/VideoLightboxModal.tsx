import { useEffect, useState, type MouseEvent } from 'react';
import type { CachedArticleItem } from '../data/articlesCache';
import { pickLang, type Lang } from '../data/i18n';
import { parseVideoEmbed, resolveArticleImage } from '../data/videoEmbed';

interface VideoLightboxModalProps {
  story: CachedArticleItem | null;
  lang: Lang;
  onClose: () => void;
  onOpenArticle: (slug: string) => void;
}

const ACCENT = '#0A44BD';

function withAutoplay(embedUrl: string): string {
  if (/[?&]autoplay=/.test(embedUrl)) return embedUrl;
  return embedUrl.includes('?') ? `${embedUrl}&autoplay=1` : `${embedUrl}?autoplay=1`;
}

export function VideoLightboxModal({
  story,
  lang,
  onClose,
  onOpenArticle,
}: VideoLightboxModalProps) {
  const [detectedPortrait, setDetectedPortrait] = useState(false);

  useEffect(() => {
    setDetectedPortrait(false);
  }, [story?.slug]);

  useEffect(() => {
    if (!story) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [story, onClose]);

  if (!story) return null;

  const video = parseVideoEmbed(story.photoUrl);
  if (!video) return null;

  const isPortrait =
    story.videoAspect === '9:16' ||
    (story.videoAspect !== '16:9' && (Boolean(video.isPortrait) || detectedPortrait));

  const posterUrl = resolveArticleImage(story.photoUrl, story.slug, story.videoPoster);

  const handleReadArticle = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    const slug = story.slug;
    onClose();
    onOpenArticle(slug);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={story.title[lang]}
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1200,
        background: 'rgba(7, 15, 28, 0.88)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px 16px max(16px, env(safe-area-inset-bottom))',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: isPortrait ? 460 : 940,
          maxHeight: '92dvh',
          background: '#0D131D',
          color: '#FFFFFF',
          border: '1px solid rgba(255, 255, 255, 0.14)',
          borderRadius: 6,
          boxShadow: '0 24px 70px rgba(0, 0, 0, 0.65)',
          display: 'flex',
          flexDirection: 'column',
          overflowY: 'auto',
          overflowX: 'hidden',
          fontFamily: 'var(--font-sans)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: '12px 16px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
          }}
        >
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              color: '#8DB4FF',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {story.kicker[lang] || pickLang({ en: 'Video', fil: 'Video', ceb: 'Video', ilo: 'Video' }, lang)}
            {story.date[lang] ? ` · ${story.date[lang]}` : ''}
            {story.videoDuration ? ` · ${story.videoDuration}` : ''}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label={pickLang(
              { en: 'Close video', fil: 'Isara ang video', ceb: 'Isira ang video', ilo: 'Iserra ti video' },
              lang
            )}
            style={{
              appearance: 'none',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              background: 'rgba(255, 255, 255, 0.08)',
              color: '#FFFFFF',
              width: 32,
              height: 32,
              borderRadius: 4,
              fontSize: 18,
              lineHeight: 1,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            ×
          </button>
        </div>

        <div
          style={{
            background: '#000000',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: isPortrait ? 'min(100%, calc((90dvh - 150px) * 9 / 16))' : '100%',
            aspectRatio: isPortrait ? '9 / 16' : '16 / 9',
            maxHeight: 'calc(90dvh - 150px)',
            flex: '0 1 auto',
            minHeight: 180,
            margin: '0 auto',
          }}
        >
          {video.provider === 'direct' ? (
            <video
              key={video.embedUrl}
              src={video.embedUrl}
              poster={posterUrl}
              controls
              autoPlay
              playsInline
              preload="auto"
              onLoadedMetadata={(e) => {
                const el = e.currentTarget;
                if (el.videoHeight > el.videoWidth) {
                  setDetectedPortrait(true);
                }
              }}
              style={{
                width: '100%',
                height: '100%',
                display: 'block',
                background: '#000',
                objectFit: 'contain',
              }}
            />
          ) : (
            <iframe
              key={video.embedUrl}
              src={withAutoplay(video.embedUrl)}
              title={story.title[lang]}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              style={{
                width: '100%',
                height: '100%',
                border: 0,
                display: 'block',
              }}
            />
          )}
        </div>

        <div
          style={{
            padding: '14px 16px 16px',
            borderTop: '1px solid rgba(255, 255, 255, 0.1)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <h2
            style={{
              margin: 0,
              fontSize: 16,
              fontWeight: 700,
              lineHeight: 1.35,
              color: '#FFFFFF',
              flex: '1 1 240px',
            }}
          >
            {story.title[lang]}
          </h2>
          <a
            href={`/article/${story.slug}`}
            onClick={handleReadArticle}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '8px 14px',
              background: ACCENT,
              color: '#FFFFFF',
              fontSize: 12,
              fontWeight: 700,
              letterSpacing: '0.04em',
              textDecoration: 'none',
              borderRadius: 4,
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            {pickLang(
              {
                en: 'Read full article →',
                fil: 'Basahin ang buong artikulo →',
                ceb: 'Basaha ang tibuok artikulo →',
                ilo: 'Basaen ti sibubukel nga artikulo →',
              },
              lang
            )}
          </a>
        </div>
      </div>
    </div>
  );
}
