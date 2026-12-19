import { useAuth, useUser } from '@clerk/react';
import { useCallback, useEffect, useMemo, useState, type MouseEvent } from 'react';
import { DirectoryAdminPanel } from '../components/DirectoryAdminPanel';
import { Footer } from '../components/Footer';
import { SiteHeader } from '../components/SiteHeader';
import { type CategorySlug } from '../data/articles';
import { DIRECTORY_ENTRIES } from '../data/directory';
import { getLocalizedSummary } from '../data/directoryI18n';
import {
  SECTOR_LABELS,
  STATUS_LABELS,
  TRANSLATIONS,
  pickLang,
  type Lang,
} from '../data/i18n';
import type { DirectoryEntry, EntryKind } from '../data/schema';
import type { InfoPageSlug } from '../data/infoPages';
import { SECTORS, type Sector } from '../data/sectors';

const ACCENT = '#0A44BD';
const PAGE_SIZE = 24;
const HAS_CLERK = Boolean(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY);

function ClerkDirectoryAuthBridge({
  onAuthChange,
}: {
  onAuthChange: (info: { role: string; getToken: () => Promise<string | null> }) => void;
}) {
  const { getToken } = useAuth();
  const { user } = useUser();
  const role = String((user?.publicMetadata as { role?: string } | undefined)?.role || '').toLowerCase();
  useEffect(() => {
    onAuthChange({ role, getToken });
  }, [role, getToken, onAuthChange]);
  return null;
}

interface DirectoryPageProps {
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  onBackHome: () => void;
  onOpenSubmit: (hash?: string) => void;
  onOpenCategory: (slug: CategorySlug) => void;
  onOpenInfo: (slug: InfoPageSlug) => void;
}

export function DirectoryPage({
  lang,
  onLangChange,
  onBackHome,
  onOpenSubmit,
  onOpenCategory,
  onOpenInfo,
}: DirectoryPageProps) {
  const t = TRANSLATIONS[lang];
  const isEn = lang === 'en';
  const [entries, setEntries] = useState<DirectoryEntry[]>(DIRECTORY_ENTRIES);
  const [authInfo, setAuthInfo] = useState<{ role: string; getToken: () => Promise<string | null> }>({
    role: '',
    getToken: async () => null,
  });
  const isPrivileged = authInfo.role === 'admin' || authInfo.role === 'editor';
  const [editingEntry, setEditingEntry] = useState<DirectoryEntry | null>(null);
  const [deletingSlug, setDeletingSlug] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<EntryKind | 'all'>(() => {
    const k = new URLSearchParams(window.location.search).get('kind');
    return k === 'project' || k === 'cso' ? k : 'all';
  });
  const [sectorFilter, setSectorFilter] = useState<Sector | 'all'>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const reloadDirectory = useCallback(async () => {
    try {
      const res = await fetch('/api/directory');
      if (!res.ok) return;
      const data = (await res.json()) as { ok?: boolean; entries?: DirectoryEntry[] };
      if (data.ok && Array.isArray(data.entries)) {
        setEntries(data.entries);
      }
    } catch {
      // keep static fallback
    }
  }, []);

  useEffect(() => {
    void reloadDirectory();
  }, [reloadDirectory]);

  const handleDeleteEntry = async (entry: DirectoryEntry) => {
    if (!window.confirm(isEn ? `Delete "${entry.title}" from the directory?` : `Tanggalin ang "${entry.title}"?`)) {
      return;
    }
    setDeletingSlug(entry.slug);
    try {
      const token = await authInfo.getToken();
      const res = await fetch(`/api/directory?slug=${encodeURIComponent(entry.slug)}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) {
        await reloadDirectory();
      }
    } finally {
      setDeletingSlug(null);
    }
  };

  useEffect(() => {
    const syncKindFromUrl = () => {
      const k = new URLSearchParams(window.location.search).get('kind');
      setKindFilter(k === 'project' || k === 'cso' ? k : 'all');
    };
    window.addEventListener('popstate', syncKindFromUrl);
    return () => window.removeEventListener('popstate', syncKindFromUrl);
  }, []);

  const handleOpenSubmit = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    onOpenSubmit();
  };

  const sectorCounts = useMemo(() => {
    const map = new Map<Sector, number>();
    for (const s of SECTORS) map.set(s, 0);
    for (const entry of entries) {
      if (kindFilter !== 'all' && entry.kind !== kindFilter) continue;
      for (const s of entry.sectors) {
        map.set(s, (map.get(s) ?? 0) + 1);
      }
    }
    return map;
  }, [entries, kindFilter]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((entry) => {
      if (kindFilter !== 'all' && entry.kind !== kindFilter) return false;
      if (sectorFilter !== 'all' && !entry.sectors.includes(sectorFilter)) return false;
      if (!q) return true;
      const localizedSummary = getLocalizedSummary(
        entry.slug,
        entry.summary,
        lang,
        entry.summaryFil
      ).toLowerCase();
      return (
        entry.title.toLowerCase().includes(q) ||
        localizedSummary.includes(q) ||
        (entry.owner?.toLowerCase().includes(q) ?? false) ||
        entry.sectors.some(
          (s) => s.toLowerCase().includes(q) || pickLang(SECTOR_LABELS[s], lang).toLowerCase().includes(q)
        ) ||
        entry.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    });
  }, [entries, search, kindFilter, sectorFilter, lang]);

  const visibleEntries = filtered.slice(0, visibleCount);
  const projectCount = entries.filter((e) => e.kind === 'project').length;
  const csoCount = entries.filter((e) => e.kind === 'cso').length;

  return (
    <div style={{ fontFamily: 'var(--font-sans)', color: '#111', background: '#fff' }}>
      {HAS_CLERK && <ClerkDirectoryAuthBridge onAuthChange={setAuthInfo} />}
      <SiteHeader
        lang={lang}
        onLangChange={onLangChange}
        onBackHome={onBackHome}
        onOpenCategory={onOpenCategory}
        onOpenCivicTools={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      />

      <main id="main-content" className="directory-main" style={{ maxWidth: 1380, margin: '0 auto', padding: '40px 24px 64px' }}>
        {/* Header block */}
        <div
          className="category-desk-band"
          style={{
            marginBottom: 28,
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            gap: 20,
          }}
        >
          <div>
            <p
              style={{
                margin: '0 0 10px',
                fontSize: 12,
                fontWeight: 600,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                color: ACCENT,
              }}
            >
              {t.directory.kicker}
            </p>
            <h1
              className="directory-title"
              style={{
                margin: 0,
                fontFamily: 'var(--font-sans)',
                fontWeight: 600,
                fontSize: 35,
                lineHeight: 1.1,
              }}
            >
              {t.directory.title}
            </h1>
            <p
              style={{
                margin: '12px 0 0',
                maxWidth: 680,
                fontSize: 16,
                lineHeight: 1.5,
                color: '#444',
              }}
            >
              {entries.length} {t.directory.subtitleSuffix}
            </p>
          </div>

          <a
            href="/civictools/submit"
            className="btn-press"
            onClick={handleOpenSubmit}
            style={{
              background: ACCENT,
              color: '#fff',
              padding: '0 18px',
              minHeight: 44,
              display: 'inline-flex',
              alignItems: 'center',
              fontWeight: 600,
              fontSize: 13,
            }}
          >
            {pickLang({ en: 'Submit Tool or CSO', fil: 'Isumite ang Tool o CSO', ceb: 'Isumiter ang Tool o CSO', ilo: 'Isumite ti Tool wenno CSO' }, lang)}
          </a>
        </div>

        {isPrivileged && editingEntry && (
          <DirectoryAdminPanel
            lang={lang}
            role={authInfo.role}
            getToken={authInfo.getToken}
            editingEntry={editingEntry}
            showCreateForm={false}
            onCloseForm={() => {
              setEditingEntry(null);
            }}
            onReloadDirectory={reloadDirectory}
          />
        )}

        {/* Inline Sentence Filter + Search */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 16,
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingBottom: 20,
            borderBottom: '1px solid #E5E5E5',
            marginBottom: 24,
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'nowrap',
              alignItems: 'center',
              gap: 8,
              fontSize: 16,
              color: '#333',
              maxWidth: '100%',
              minWidth: 0,
            }}
          >
            <span className="filter-show-label">{t.directory.showWord}</span>
            <select
              aria-label="Filter by type"
              value={kindFilter}
              onChange={(e) => {
                setKindFilter(e.target.value as EntryKind | 'all');
                setVisibleCount(PAGE_SIZE);
              }}
              style={{
                border: 'none',
                borderBottom: '1px solid #DADADA',
                background: 'transparent',
                padding: '4px 4px 4px 0',
                fontFamily: 'var(--font-sans)',
                fontSize: 16,
                fontWeight: 600,
                color: '#111',
                cursor: 'pointer',
                minWidth: 0,
                flexShrink: 1,
                textOverflow: 'ellipsis',
              }}
            >
              <option value="all">
                {t.directory.allEntries} ({DIRECTORY_ENTRIES.length})
              </option>
              <option value="project">
                {t.directory.civicTechProjects} ({projectCount})
              </option>
              <option value="cso">
                {t.directory.csos} ({csoCount})
              </option>
            </select>

            <span style={{ flexShrink: 0 }}>{t.directory.inWord}</span>
            <select
              aria-label="Filter by sector"
              value={sectorFilter}
              onChange={(e) => {
                setSectorFilter(e.target.value as Sector | 'all');
                setVisibleCount(PAGE_SIZE);
              }}
              style={{
                border: 'none',
                borderBottom: '1px solid #DADADA',
                background: 'transparent',
                padding: '4px 4px 4px 0',
                fontFamily: 'var(--font-sans)',
                fontSize: 16,
                fontWeight: 600,
                color: '#111',
                cursor: 'pointer',
                minWidth: 0,
                flexShrink: 1,
                textOverflow: 'ellipsis',
              }}
            >
              <option value="all">{t.directory.everySector}</option>
              {SECTORS.map((sector) => (
                <option key={sector} value={sector}>
                  {SECTOR_LABELS[sector][lang]} ({sectorCounts.get(sector) ?? 0})
                </option>
              ))}
            </select>
          </div>

          <input
            type="search"
            className="directory-search"
            aria-label={t.directory.searchPlaceholder}
            placeholder={t.directory.searchPlaceholder}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
            style={{
              flex: '1 1 260px',
              maxWidth: 360,
              minHeight: 40,
              padding: '0 12px',
              border: '1px solid #DADADA',
              font: '400 14px var(--font-sans)',
              boxSizing: 'border-box',
            }}
          />
        </div>

        {/* Results Grid */}
        {filtered.length === 0 ? (
          <div
            style={{
              padding: '56px 24px',
              textAlign: 'center',
              border: '1px solid #E5E5E5',
            }}
          >
            <p
              style={{
                margin: '0 0 12px',
                fontFamily: 'var(--font-sans)',
                fontSize: 19,
              }}
            >
              {t.directory.noResults}
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setKindFilter('all');
                setSectorFilter('all');
              }}
              style={{
                padding: '10px 18px',
                border: '1px solid #111',
                background: '#fff',
                font: '500 13px var(--font-sans)',
                cursor: 'pointer',
              }}
            >
              {t.directory.resetFilters}
            </button>
          </div>
        ) : (
          <>
            <p style={{ margin: '0 0 16px', fontSize: 13, color: '#555' }}>
              {t.directory.showing} {visibleEntries.length} {t.directory.ofWord} {filtered.length}{' '}
              {t.directory.entriesWord}
            </p>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))',
                gap: 24,
              }}
            >
              {visibleEntries.map((entry) => (
                <article
                  key={entry.slug}
                  style={{
                    border: '1px solid #E5E5E5',
                    padding: 24,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 16,
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 8,
                        gap: 8,
                      }}
                    >
                      <p
                        style={{
                          margin: 0,
                          fontSize: 11,
                          fontWeight: 600,
                          letterSpacing: '0.12em',
                          textTransform: 'uppercase',
                          color: ACCENT,
                        }}
                      >
                        {entry.sectors.map((s) => SECTOR_LABELS[s][lang]).join(' · ')}
                      </p>
                      <span
                        style={{
                          fontSize: 12,
                          color: '#555',
                          flexShrink: 0,
                        }}
                      >
                        {STATUS_LABELS[entry.status]?.[lang] ?? entry.status}
                      </span>
                    </div>
                    <h2
                      style={{
                        margin: '0 0 8px',
                        fontFamily: 'var(--font-sans)',
                        fontWeight: 600,
                        fontSize: 21,
                        lineHeight: 1.2,
                      }}
                    >
                      {entry.title}
                    </h2>
                    <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: '#444' }}>
                      {getLocalizedSummary(entry.slug, entry.summary, lang, entry.summaryFil)}
                    </p>
                  </div>

                  <div
                    style={{
                      paddingTop: 14,
                      borderTop: '1px solid #E5E5E5',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12,
                      fontSize: 13,
                      color: '#555',
                    }}
                  >
                    <span
                      style={{
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {entry.owner || entry.maintainers[0] || 'BetterGov.ph'}
                    </span>
                    <div style={{ display: 'flex', gap: 12, flexShrink: 0, alignItems: 'center' }}>
                      {isPrivileged && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingEntry(entry);
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            style={{
                              border: 'none',
                              background: 'transparent',
                              padding: 0,
                              color: ACCENT,
                              fontWeight: 600,
                              fontSize: 12,
                              cursor: 'pointer',
                            }}
                          >
                            {isEn ? 'Edit' : 'I-edit'}
                          </button>
                          <button
                            type="button"
                            disabled={deletingSlug === entry.slug}
                            onClick={() => void handleDeleteEntry(entry)}
                            style={{
                              border: 'none',
                              background: 'transparent',
                              padding: 0,
                              color: '#991B1B',
                              fontWeight: 600,
                              fontSize: 12,
                              cursor: deletingSlug === entry.slug ? 'wait' : 'pointer',
                            }}
                          >
                            {deletingSlug === entry.slug ? '...' : isEn ? 'Delete' : 'Tanggalin'}
                          </button>
                        </>
                      )}
                      {entry.repoUrl && (
                        <a
                          href={entry.repoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="directory-card-link"
                          style={{ color: '#555', fontWeight: 500 }}
                        >
                          GitHub
                        </a>
                      )}
                      {(entry.website || entry.demo || entry.repoUrl) && (
                        <a
                          href={entry.website || entry.demo || entry.repoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="directory-card-link"
                          style={{ color: ACCENT, fontWeight: 600 }}
                        >
                          {t.directory.visit}
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>

            {visibleCount < filtered.length && (
              <div style={{ marginTop: 32, textAlign: 'center' }}>
                <button
                  type="button"
                  onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                  style={{
                    minHeight: 44,
                    padding: '0 24px',
                    border: '1px solid #111',
                    background: '#fff',
                    color: '#111',
                    font: '600 14px var(--font-sans)',
                    cursor: 'pointer',
                  }}
                >
                  {t.directory.showMore} ({filtered.length - visibleCount} {t.directory.remaining})
                </button>
              </div>
            )}
          </>
        )}
      </main>

      <Footer
        lang={lang}
        onBackHome={onBackHome}
        onOpenCivicTools={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        onOpenSubmit={onOpenSubmit}
        onOpenInfo={onOpenInfo}
      />
    </div>
  );
}
