import { useCallback, useEffect, useMemo, useState } from 'react';
import { CATEGORIES, type CategorySlug } from '../data/articles';
import type { Lang } from '../data/i18n';

interface BookmarkedTopic {
  storyId: string;
  headline: string;
  category: string;
  outlets: string[];
  outletCount: number;
  lastSeenAt: string;
  reasons: string[];
  bookmarkedById: string;
  bookmarkedByName: string;
  createdAt: string;
}

interface SeederStoryArticle {
  title: string;
  url: string;
  outlet: string;
  publishedAt: string;
  excerpt: string;
}

interface SeederStoryDetail {
  storyId: string;
  headline: string;
  articles: SeederStoryArticle[];
}

interface BookmarksPanelProps {
  lang: Lang;
  getToken: () => Promise<string | null>;
}

const ACCENT = '#14415A';

export function BookmarksPanel({ lang, getToken }: BookmarksPanelProps) {
  const isEn = lang === 'en';
  const [bookmarks, setBookmarks] = useState<BookmarkedTopic[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [removingId, setRemovingId] = useState<string | null>(null);

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [storyDetails, setStoryDetails] = useState<Record<string, SeederStoryDetail>>({});
  const [outletNames, setOutletNames] = useState<Record<string, string>>({});
  const [loadingDetailId, setLoadingDetailId] = useState<string | null>(null);
  const [detailError, setDetailError] = useState('');

  const loadBookmarks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const token = await getToken();
      const res = await fetch('/api/bookmarks', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        bookmarks?: BookmarkedTopic[];
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      setBookmarks(data.bookmarks ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load bookmarked topics.');
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    void loadBookmarks();
  }, [loadBookmarks]);

  const handleRemove = async (storyId: string) => {
    setRemovingId(storyId);
    try {
      const token = await getToken();
      const res = await fetch(`/api/bookmarks?storyId=${encodeURIComponent(storyId)}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      setBookmarks((prev) => prev.filter((b) => b.storyId !== storyId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove bookmark.');
    } finally {
      setRemovingId(null);
    }
  };

  const handleToggleSources = async (storyId: string) => {
    if (expandedId === storyId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(storyId);
    setDetailError('');
    if (storyDetails[storyId]) return;

    setLoadingDetailId(storyId);
    try {
      const token = await getToken();
      const res = await fetch(`/api/seeder?storyId=${encodeURIComponent(storyId)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        story?: SeederStoryDetail;
        outletNames?: Record<string, string>;
      };
      if (!res.ok || !data.ok || !data.story) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      setStoryDetails((prev) => ({ ...prev, [storyId]: data.story! }));
      if (data.outletNames) {
        setOutletNames((prev) => ({ ...prev, ...data.outletNames }));
      }
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : 'Could not load source articles.');
    } finally {
      setLoadingDetailId(null);
    }
  };

  const categoryLabel = (slug: string) => {
    const meta = CATEGORIES.find((c) => c.slug === (slug as CategorySlug));
    return meta ? meta.label[lang] : slug;
  };

  const visible = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return bookmarks;
    return bookmarks.filter((b) =>
      `${b.headline} ${b.category} ${b.bookmarkedByName} ${b.reasons.join(' ')}`.toLowerCase().includes(q)
    );
  }, [bookmarks, searchQuery]);

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '0 24px 72px' }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          paddingBottom: 14,
          borderBottom: '2px solid #111',
          marginBottom: 16,
        }}
      >
        <div>
          <h2
            style={{
              margin: 0,
              fontSize: 12,
              fontWeight: 600,
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
            }}
          >
            {isEn ? `Staff Topic Bookmarks (${bookmarks.length})` : `Mga Naka-bookmark na Paksa (${bookmarks.length})`}
          </h2>
          <p style={{ margin: '6px 0 0', fontSize: 13, color: '#555' }}>
            {isEn
              ? 'Topics saved by the newsroom team as writing leads—use them as guides and write in your own angle.'
              : 'Mga paksang naka-save ng newsroom team bilang gabay sa pagsusulat.'}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={isEn ? 'Search bookmarks...' : 'Maghanap ng bookmark...'}
            aria-label={isEn ? 'Search bookmarks' : 'Maghanap ng bookmark'}
            style={{
              minWidth: 210,
              minHeight: 38,
              padding: '0 10px',
              border: '1px solid #D4D4D4',
              fontFamily: 'inherit',
              fontSize: 13,
            }}
          />
          <button
            type="button"
            onClick={() => void loadBookmarks()}
            disabled={loading}
            style={{
              minHeight: 38,
              padding: '0 16px',
              border: '1px solid #111',
              background: '#fff',
              color: '#111',
              fontFamily: 'inherit',
              fontSize: 12,
              fontWeight: 600,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              cursor: loading ? 'wait' : 'pointer',
            }}
          >
            {loading ? (isEn ? 'Loading...' : 'Kinukuha...') : isEn ? 'Refresh' : 'I-refresh'}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            padding: 14,
            border: '1px solid #991B1B',
            background: '#FEF2F2',
            color: '#991B1B',
            fontSize: 13,
            marginBottom: 16,
          }}
        >
          {error}
        </div>
      )}

      {loading && bookmarks.length === 0 ? (
        <p style={{ fontSize: 14, color: '#555' }}>
          {isEn ? 'Loading bookmarked topics...' : 'Kinukuha ang mga naka-bookmark na paksa...'}
        </p>
      ) : visible.length === 0 ? (
        <div style={{ padding: 28, border: '1px solid #E5E5E5', background: '#FAFAFA', textAlign: 'center' }}>
          <p style={{ margin: 0, fontSize: 14, color: '#444' }}>
            {isEn
              ? 'No bookmarked topics yet. Bookmark leads from the Seeder tab to track them here.'
              : 'Wala pang naka-bookmark na paksa. Mag-bookmark mula sa Seeder tab.'}
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {visible.map((item) => {
            const isExpanded = expandedId === item.storyId;
            const detail = storyDetails[item.storyId];
            return (
              <article
                key={item.storyId}
                style={{
                  border: '1px solid #D4D4D4',
                  background: '#fff',
                  padding: 18,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    marginBottom: 8,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {item.category && (
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          letterSpacing: '0.06em',
                          textTransform: 'uppercase',
                          padding: '3px 8px',
                          background: ACCENT,
                          color: '#fff',
                        }}
                      >
                        {categoryLabel(item.category)}
                      </span>
                    )}
                    <span style={{ fontSize: 12, color: '#666' }}>
                      {isEn ? 'Bookmarked by' : 'Na-bookmark ni'} <strong>{item.bookmarkedByName || 'Staff'}</strong>
                    </span>
                  </div>
                  <span style={{ fontSize: 12, color: '#666' }}>
                    {item.outletCount} {item.outletCount === 1 ? 'outlet' : 'outlets'}
                  </span>
                </div>

                <h3 style={{ margin: '0 0 8px', fontSize: 18, lineHeight: 1.35, color: '#111' }}>
                  {item.headline}
                </h3>

                {item.reasons.length > 0 && (
                  <p style={{ margin: '0 0 10px', fontSize: 12, color: '#555' }}>
                    <strong>{isEn ? 'Topic signals:' : 'Mga signal:'}</strong> {item.reasons.join(' · ')}
                  </p>
                )}

                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => void handleToggleSources(item.storyId)}
                    style={{
                      minHeight: 32,
                      padding: '0 12px',
                      border: '1px solid #111',
                      background: isExpanded ? '#111' : '#fff',
                      color: isExpanded ? '#fff' : '#111',
                      fontFamily: 'inherit',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {isExpanded
                      ? isEn
                        ? 'Hide sources'
                        : 'Itago ang mga source'
                      : isEn
                        ? 'Inspect sources'
                        : 'Tingnan ang mga source'}
                  </button>
                  <button
                    type="button"
                    disabled={removingId === item.storyId}
                    onClick={() => void handleRemove(item.storyId)}
                    style={{
                      minHeight: 32,
                      padding: '0 12px',
                      border: '1px solid #D4D4D4',
                      background: '#fff',
                      color: '#991B1B',
                      fontFamily: 'inherit',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: removingId === item.storyId ? 'wait' : 'pointer',
                    }}
                  >
                    {removingId === item.storyId
                      ? isEn
                        ? 'Removing...'
                        : 'Tinatanggal...'
                      : isEn
                        ? 'Remove'
                        : 'Alisin'}
                  </button>
                </div>

                {isExpanded && (
                  <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid #E5E5E5' }}>
                    {loadingDetailId === item.storyId ? (
                      <p style={{ margin: 0, fontSize: 12, color: '#666' }}>
                        {isEn ? 'Loading source articles...' : 'Kinukuha ang mga source...'}
                      </p>
                    ) : detailError && !detail ? (
                      <p style={{ margin: 0, fontSize: 12, color: '#991B1B' }}>{detailError}</p>
                    ) : detail && detail.articles.length > 0 ? (
                      <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {detail.articles.map((art, idx) => (
                          <li key={`${art.url}-${idx}`} style={{ fontSize: 13 }}>
                            <a
                              href={art.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ color: ACCENT, fontWeight: 600, textDecoration: 'underline' }}
                            >
                              {art.title}
                            </a>{' '}
                            <span style={{ fontSize: 12, color: '#666' }}>
                              ({outletNames[art.outlet] || art.outlet})
                            </span>
                            {art.excerpt && (
                              <p style={{ margin: '4px 0 0', fontSize: 12, color: '#444', lineHeight: 1.5 }}>
                                {art.excerpt}
                              </p>
                            )}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p style={{ margin: 0, fontSize: 12, color: '#666' }}>
                        {isEn ? 'No source links returned for this story.' : 'Walang naibalik na source link.'}
                      </p>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
