import { useCallback, useEffect, useMemo, useState } from 'react';
import { CATEGORIES, type CategorySlug } from '../data/articles';
import type { Lang } from '../data/i18n';

interface SeederTopic {
  storyId: string;
  headline: string;
  biasdCategory: string;
  outlets: string[];
  outletCount: number;
  lastSeenAt: string;
  entities: string[];
  category: CategorySlug;
  matchedCategories: CategorySlug[];
  score: number;
  reasons: string[];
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

interface SeederPanelProps {
  lang: Lang;
  getToken: () => Promise<string | null>;
}

const ACCENT = '#14415A';

function formatRelativeTime(iso: string, isEn: boolean): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return iso;
  const diffMins = Math.max(0, Math.round((Date.now() - ts) / 60_000));
  if (diffMins < 60) return isEn ? `${diffMins}m ago` : `${diffMins}m ang nakalipas`;
  const diffHours = Math.round(diffMins / 60);
  if (diffHours < 48) return isEn ? `${diffHours}h ago` : `${diffHours}h ang nakalipas`;
  return new Date(ts).toLocaleString();
}

export function SeederPanel({ lang, getToken }: SeederPanelProps) {
  const isEn = lang === 'en';
  const [topics, setTopics] = useState<SeederTopic[]>([]);
  const [outletNames, setOutletNames] = useState<Record<string, string>>({});
  const [scannedCount, setScannedCount] = useState(0);
  const [rejectedCount, setRejectedCount] = useState(0);
  const [fetchedAt, setFetchedAt] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CategorySlug>(CATEGORIES[0].slug);
  const [searchQuery, setSearchQuery] = useState('');

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [storyDetails, setStoryDetails] = useState<Record<string, SeederStoryDetail>>({});
  const [loadingDetailId, setLoadingDetailId] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<string>('');
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(() => new Set());
  const [togglingBookmarkId, setTogglingBookmarkId] = useState<string | null>(null);

  const loadTopics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const token = await getToken();
      const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
      const [res, bmRes] = await Promise.all([
        fetch('/api/seeder', { headers }),
        fetch('/api/bookmarks', { headers }).catch(() => null),
      ]);
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        topics?: SeederTopic[];
        outletNames?: Record<string, string>;
        scannedCount?: number;
        rejectedCount?: number;
        fetchedAt?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      if (bmRes && bmRes.ok) {
        const bmData = (await bmRes.json().catch(() => ({}))) as {
          bookmarks?: Array<{ storyId?: string }>;
        };
        setBookmarkedIds(
          new Set((bmData.bookmarks ?? []).map((b) => b.storyId).filter((id): id is string => Boolean(id)))
        );
      }
      const loaded = data.topics ?? [];
      setTopics(loaded);
      setOutletNames(data.outletNames ?? {});
      setScannedCount(data.scannedCount ?? 0);
      setRejectedCount(data.rejectedCount ?? 0);
      setFetchedAt(data.fetchedAt ?? '');
      setSelectedCategory((current) => {
        const hasCurrent = loaded.some((t) => t.matchedCategories.includes(current));
        if (hasCurrent) return current;
        const firstWithTopics = CATEGORIES.find((c) => loaded.some((t) => t.matchedCategories.includes(c.slug)));
        return firstWithTopics ? firstWithTopics.slug : current;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch topics from biasd.news.');
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    void loadTopics();
  }, [loadTopics]);

  const handleToggleBookmark = async (topic: SeederTopic) => {
    const isSaved = bookmarkedIds.has(topic.storyId);
    setTogglingBookmarkId(topic.storyId);
    try {
      const token = await getToken();
      const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
      const res = isSaved
        ? await fetch(`/api/bookmarks?storyId=${encodeURIComponent(topic.storyId)}`, {
            method: 'DELETE',
            headers,
          })
        : await fetch('/api/bookmarks', {
            method: 'POST',
            headers: { ...headers, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              storyId: topic.storyId,
              headline: topic.headline,
              category: selectedCategory,
              outlets: topic.outlets,
              outletCount: topic.outletCount,
              lastSeenAt: topic.lastSeenAt,
              reasons: topic.reasons,
            }),
          });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      setBookmarkedIds((prev) => {
        const next = new Set(prev);
        if (isSaved) next.delete(topic.storyId);
        else next.add(topic.storyId);
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update bookmark.');
    } finally {
      setTogglingBookmarkId(null);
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

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const cat of CATEGORIES) counts[cat.slug] = 0;
    for (const t of topics) {
      for (const c of t.matchedCategories) {
        counts[c] = (counts[c] || 0) + 1;
      }
    }
    return counts;
  }, [topics]);

  const visibleTopics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return topics.filter((t) => {
      if (!t.matchedCategories.includes(selectedCategory)) {
        return false;
      }
      if (q) {
        const hay = `${t.headline} ${t.reasons.join(' ')} ${t.outlets.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [topics, selectedCategory, searchQuery]);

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
            {isEn ? 'Topic Seeder — Last 48 Hours (biasd.news)' : 'Topic Seeder — Huling 48 Oras (biasd.news)'}
          </h2>
          <p style={{ margin: '6px 0 0', fontSize: 13, color: '#555' }}>
            {isEn
              ? `Strictly filtered for CivicTech PH's 10 categories. ${scannedCount} scanned · ${rejectedCount} filtered out · ${topics.length} relevant topics.`
              : `Mahigpit na sinala para sa 10 kategorya ng CivicTech PH. ${scannedCount} sinuri · ${rejectedCount} tinanggal · ${topics.length} angkop na paksa.`}
            {fetchedAt && (
              <span style={{ marginLeft: 8, color: '#777' }}>
                ({isEn ? 'Updated' : 'Na-update'}: {formatRelativeTime(fetchedAt, isEn)})
              </span>
            )}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={isEn ? 'Search filtered topics...' : 'Maghanap ng paksa...'}
            aria-label={isEn ? 'Search filtered topics' : 'Maghanap ng paksa'}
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
            onClick={() => void loadTopics()}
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
            {loading
              ? isEn
                ? 'Scanning 48h...'
                : 'Sinusuri...'
              : isEn
                ? 'Refresh 48h feed'
                : 'I-refresh ang 48h feed'}
          </button>
        </div>
      </div>

      {/* Category filter pills — single-line horizontally scrollable tabs */}
      <div
        role="tablist"
        aria-label={isEn ? 'Filter seeded topics by category' : 'Salain ang mga paksa ayon sa kategorya'}
        style={{
          display: 'flex',
          flexWrap: 'nowrap',
          overflowX: 'auto',
          WebkitOverflowScrolling: 'touch',
          scrollbarWidth: 'thin',
          gap: 6,
          paddingBottom: 6,
          marginBottom: 18,
        }}
      >
        {CATEGORIES.map((cat) => {
          const count = categoryCounts[cat.slug] ?? 0;
          const active = selectedCategory === cat.slug;
          return (
            <button
              key={cat.slug}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedCategory(cat.slug)}
              style={{
                flexShrink: 0,
                whiteSpace: 'nowrap',
                minHeight: 34,
                padding: '0 12px',
                border: '1px solid #D4D4D4',
                background: active ? ACCENT : '#fff',
                color: active ? '#fff' : count > 0 ? '#111' : '#888',
                fontFamily: 'inherit',
                fontSize: 12,
                fontWeight: active ? 600 : 500,
                cursor: 'pointer',
              }}
            >
              {cat.label[lang]} ({count})
            </button>
          );
        })}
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

      {loading && topics.length === 0 ? (
        <p style={{ fontSize: 14, color: '#555' }}>
          {isEn ? 'Scanning the last 48 hours of biasd.news stories...' : 'Sinusuri ang huling 48 oras mula sa biasd.news...'}
        </p>
      ) : visibleTopics.length === 0 ? (
        <div style={{ padding: 28, border: '1px solid #E5E5E5', background: '#FAFAFA', textAlign: 'center' }}>
          <p style={{ margin: 0, fontSize: 14, color: '#444' }}>
            {isEn
              ? 'No stories matched this strict CivicTech PH filter in the last 48 hours.'
              : 'Walang kuwentong tumugma sa mahigpit na filter ng CivicTech PH sa huling 48 oras.'}
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {visibleTopics.map((topic) => {
            const isExpanded = expandedId === topic.storyId;
            const detail = storyDetails[topic.storyId];
            const outletList = topic.outlets.map((code) => outletNames[code] || code).join(', ');
            return (
              <article
                key={topic.storyId}
                style={{
                  border: '1px solid #D4D4D4',
                  background: '#fff',
                  padding: 18,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'flex-end',
                    alignItems: 'center',
                    marginBottom: 6,
                  }}
                >
                  <span style={{ fontSize: 12, color: '#666' }}>
                    {formatRelativeTime(topic.lastSeenAt, isEn)} · {topic.outletCount}{' '}
                    {topic.outletCount === 1 ? 'outlet' : 'outlets'}
                  </span>
                </div>

                <h3 style={{ margin: '0 0 8px', fontSize: 18, lineHeight: 1.35, color: '#111' }}>
                  {topic.headline}
                </h3>

                <p style={{ margin: '0 0 10px', fontSize: 12, color: '#555' }}>
                  <strong>{isEn ? 'Why it matched:' : 'Dahilan ng pagtugma:'}</strong>{' '}
                  {topic.reasons.join(' · ')}
                </p>

                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                  }}
                >
                  <span style={{ fontSize: 12, color: '#666' }}>
                    {isEn ? 'Outlets:' : 'Mga outlet:'} {outletList || '—'}
                  </span>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      disabled={togglingBookmarkId === topic.storyId}
                      onClick={() => void handleToggleBookmark(topic)}
                      style={{
                        minHeight: 32,
                        padding: '0 12px',
                        border: '1px solid #14415A',
                        background: bookmarkedIds.has(topic.storyId) ? ACCENT : '#fff',
                        color: bookmarkedIds.has(topic.storyId) ? '#fff' : ACCENT,
                        fontFamily: 'inherit',
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: togglingBookmarkId === topic.storyId ? 'wait' : 'pointer',
                      }}
                    >
                      {bookmarkedIds.has(topic.storyId)
                        ? isEn
                          ? 'Bookmarked'
                          : 'Naka-bookmark'
                        : isEn
                          ? 'Bookmark'
                          : 'I-bookmark'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleSources(topic.storyId)}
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
                  </div>
                </div>

                {isExpanded && (
                  <div
                    style={{
                      marginTop: 14,
                      paddingTop: 12,
                      borderTop: '1px solid #E5E5E5',
                    }}
                  >
                    {loadingDetailId === topic.storyId ? (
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
