import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import {
  mapD1RowToArticle,
  readCachedD1Articles,
  writeCachedD1Articles,
  type CachedArticleItem,
  type D1ApiArticle,
} from '../data/articlesCache';
import { DIRECTORY_ENTRIES } from '../data/directory';
import { getLocalizedSummary } from '../data/directoryI18n';
import { SECTOR_LABELS, STATUS_LABELS, pickLang, type Lang } from '../data/i18n';
import { useDialogFocus } from '../lib/useDialogFocus';

const ACCENT = '#0A44BD';

interface SearchModalProps {
  open: boolean;
  lang: Lang;
  onClose: () => void;
  onOpenArticle: (slug: string) => void;
  onOpenCivicTools: () => void;
}

export function SearchModal({
  open,
  lang,
  onClose,
  onOpenArticle,
  onOpenCivicTools,
}: SearchModalProps) {
  const [query, setQuery] = useState('');
  const [d1Articles, setD1Articles] = useState<CachedArticleItem[]>(
    () => readCachedD1Articles() ?? []
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useDialogFocus(open, dialogRef, inputRef);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    fetch('/api/articles')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { ok?: boolean; articles?: D1ApiArticle[] } | null) => {
        if (!data?.ok || !data.articles) return;
        const mapped = data.articles.map(mapD1RowToArticle);
        setD1Articles(mapped);
        writeCachedD1Articles(mapped);
      })
      .catch(() => {});
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const timer = requestAnimationFrame(() => inputRef.current?.focus());
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(timer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const trimmed = query.trim().toLowerCase();

  const matchingArticles = useMemo(() => {
    if (!trimmed) return d1Articles.slice(0, 3);
    return d1Articles
      .filter((a) => {
        const hay = `${a.title[lang]} ${a.deck[lang]} ${a.kicker[lang]} ${a.title.en} ${a.deck.en}`.toLowerCase();
        return hay.includes(trimmed);
      })
      .slice(0, 4);
  }, [trimmed, lang, d1Articles]);

  const matchingDirectory = useMemo(() => {
    if (!trimmed) return DIRECTORY_ENTRIES.slice(0, 4);
    return DIRECTORY_ENTRIES.filter((entry) => {
      const summary = getLocalizedSummary(entry.slug, entry.summary, lang, entry.summaryFil);
      const sectors = entry.sectors.map((s) => `${s} ${SECTOR_LABELS[s][lang]}`).join(' ');
      const hay = `${entry.title} ${summary} ${entry.summary} ${sectors}`.toLowerCase();
      return hay.includes(trimmed);
    }).slice(0, 5);
  }, [trimmed, lang]);

  if (!open) return null;

  const handleArticle = (slug: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    onClose();
    onOpenArticle(slug);
  };

  const handleBrowseDirectory = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    onClose();
    onOpenCivicTools();
  };

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={pickLang({ en: 'Search CivicTech Journal', fil: 'Maghanap sa CivicTech Journal', ceb: 'Pangitaa sa CivicTech Journal', ilo: 'Agbirok iti CivicTech Journal' }, lang)}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1100,
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        padding: '48px 16px 24px',
        boxSizing: 'border-box',
      }}
    >
      <div
        onClick={onClose}
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(17, 17, 17, 0.45)',
        }}
      />

      <div
        style={{
          position: 'relative',
          zIndex: 1101,
          width: '100%',
          maxWidth: 680,
          maxHeight: 'calc(100vh - 72px)',
          background: '#fff',
          border: '1px solid #E5E5E5',
          boxShadow: '0 16px 48px rgba(0, 0, 0, 0.16)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Search bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '12px 16px',
            borderBottom: '1px solid #E5E5E5',
          }}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#555"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            style={{ flex: 'none' }}
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={pickLang(
              {
                en: 'Search articles, civic tools, or CSOs…',
                fil: 'Maghanap ng mga artikulo, civic tool, o CSO…',
                ceb: 'Pangitaa ang mga artikulo, civic tool, o CSO…',
                ilo: 'Agbirok kadagiti artikulo, civic tool, wenno CSO…',
              },
              lang
            )}
            aria-label={pickLang(
              {
                en: 'Search articles, civic tools, or CSOs',
                fil: 'Maghanap ng mga artikulo, civic tool, o CSO',
                ceb: 'Pangitaa ang mga artikulo, civic tool, o CSO',
                ilo: 'Agbirok kadagiti artikulo, civic tool, wenno CSO',
              },
              lang
            )}
            style={{
              flex: 1,
              minWidth: 0,
              border: 'none',
              outline: 'none',
              fontFamily: 'var(--font-sans)',
              fontSize: 16,
              color: '#111',
              background: 'transparent',
            }}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={pickLang({ en: 'Close search', fil: 'Isara ang paghahanap', ceb: 'Isira ang pagpangita', ilo: 'Iserra ti panagbirok' }, lang)}
            style={{
              width: 36,
              height: 36,
              border: 'none',
              background: 'transparent',
              color: '#555',
              fontSize: 19,
              lineHeight: 1,
              cursor: 'pointer',
              flex: 'none',
            }}
          >
            ×
          </button>
        </div>

        {/* Results */}
        <div style={{ overflowY: 'auto', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Articles */}
          <div>
            <p
              style={{
                margin: '0 0 8px',
                fontSize: 11,
                fontWeight: 600,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                color: '#555',
              }}
            >
              {trimmed
                ? pickLang(
                    {
                      en: `Articles (${matchingArticles.length})`,
                      fil: `Mga Artikulo (${matchingArticles.length})`,
                      ceb: `Mga Artikulo (${matchingArticles.length})`,
                      ilo: `Dagiti Artikulo (${matchingArticles.length})`,
                    },
                    lang
                  )
                : pickLang(
                    {
                      en: 'Featured Articles',
                      fil: 'Mga Tampok na Artikulo',
                      ceb: 'Mga Panguna nga Artikulo',
                      ilo: 'Dagiti Kangrunaan nga Artikulo',
                    },
                    lang
                  )}
            </p>
            {matchingArticles.length === 0 ? (
              <p style={{ margin: 0, fontSize: 14, color: '#666' }}>
                {pickLang({ en: 'No matching articles.', fil: 'Walang tugmang artikulo.', ceb: 'Walay nitakdo nga artikulo.', ilo: 'Awan ti maitutop nga artikulo.' }, lang)}
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {matchingArticles.map((art) => (
                  <a
                    key={art.slug}
                    href={`/article/${art.slug}`}
                    onClick={handleArticle(art.slug)}
                    style={{
                      padding: '10px 0',
                      borderBottom: '1px solid #F0F0F0',
                      display: 'block',
                    }}
                  >
                    <p
                      style={{
                        margin: '0 0 3px',
                        fontSize: 11,
                        fontWeight: 600,
                        letterSpacing: '0.1em',
                        textTransform: 'uppercase',
                        color: ACCENT,
                      }}
                    >
                      {art.kicker[lang]}
                    </p>
                    <p
                      style={{
                        margin: 0,
                        fontFamily: 'var(--font-sans)',
                        fontSize: 16,
                        fontWeight: 600,
                        lineHeight: 1.25,
                        color: '#111',
                      }}
                    >
                      {art.title[lang]}
                    </p>
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* Directory */}
          <div>
            <p
              style={{
                margin: '0 0 8px',
                fontSize: 11,
                fontWeight: 600,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                color: '#555',
              }}
            >
              {trimmed
                ? pickLang(
                    {
                      en: `Civic Tools & CSOs (${matchingDirectory.length})`,
                      fil: `Mga Civic Tool at CSO (${matchingDirectory.length})`,
                      ceb: `Mga Civic Tool ug CSO (${matchingDirectory.length})`,
                      ilo: `Dagiti Civic Tool ken CSO (${matchingDirectory.length})`,
                    },
                    lang
                  )
                : pickLang(
                    {
                      en: 'Civic Tools & CSOs Directory',
                      fil: 'Direktoryo ng mga Civic Tool at CSO',
                      ceb: 'Direktoryo sa mga Civic Tool ug CSO',
                      ilo: 'Direktorio dagiti Civic Tool ken CSO',
                    },
                    lang
                  )}
            </p>
            {matchingDirectory.length === 0 ? (
              <p style={{ margin: 0, fontSize: 14, color: '#666' }}>
                {pickLang({ en: 'No matching directory entries.', fil: 'Walang tugmang tool o CSO.', ceb: 'Walay nitakdo nga tool o CSO.', ilo: 'Awan ti maitutop a tool wenno CSO.' }, lang)}
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {matchingDirectory.map((entry) => (
                  <a
                    key={entry.slug}
                    href={entry.website || '/civictools'}
                    target={entry.website ? '_blank' : undefined}
                    rel={entry.website ? 'noreferrer' : undefined}
                    onClick={
                      entry.website
                        ? undefined
                        : (e) => {
                            e.preventDefault();
                            onClose();
                            onOpenCivicTools();
                          }
                    }
                    style={{
                      padding: '10px 0',
                      borderBottom: '1px solid #F0F0F0',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: 12,
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#111' }}>
                        {entry.title}
                      </p>
                      <p
                        style={{
                          margin: '3px 0 0',
                          fontSize: 13,
                          lineHeight: 1.4,
                          color: '#555',
                        }}
                      >
                        {getLocalizedSummary(entry.slug, entry.summary, lang, entry.summaryFil)}
                      </p>
                    </div>
                    <span
                      style={{
                        flex: 'none',
                        fontSize: 11,
                        fontWeight: 600,
                        padding: '3px 8px',
                        background: '#F4F6FA',
                        color: ACCENT,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {STATUS_LABELS[entry.status]?.[lang] ?? entry.status}
                    </span>
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer link */}
        <div
          style={{
            padding: '12px 20px',
            borderTop: '1px solid #E5E5E5',
            background: '#FAFAFA',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <span style={{ fontSize: 12, color: '#666' }}>
            {DIRECTORY_ENTRIES.length}{' '}
            {pickLang({ en: 'civic tools & CSOs indexed', fil: 'nakalistang civic tool at CSO', ceb: 'nakalista nga civic tool ug CSO', ilo: 'nailista a civic tool ken CSO' }, lang)}
          </span>
          <a
            href="/civictools"
            onClick={handleBrowseDirectory}
            style={{ fontSize: 13, fontWeight: 600, color: ACCENT }}
          >
            {pickLang({ en: 'Browse full directory →', fil: 'Tingnan ang buong direktoryo →', ceb: 'Tan-awa ang tibuok direktoryo →', ilo: 'Kitaen ti sibubukel a direktorio →' }, lang)}
          </a>
        </div>
      </div>
    </div>
  );
}
