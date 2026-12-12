// Read-only client for the public biasd.news API (https://biasd.news/developer).
// The API is anonymous and keyless, allows 120 requests a minute, and warns that
// response shapes may change without notice, so every field is checked before use.

export const BIASD_API = 'https://biasd.news/api/public/v1';
const TIMEOUT_MS = 10_000;

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface StorySummary {
  storyId: string;
  headline: string;
  category: string;
  outlets: string[];
  outletCount: number;
  lastSeenAt: string;
}

export interface StoryArticle {
  title: string;
  url: string;
  outlet: string;
  publishedAt: string;
  excerpt: string;
}

export interface StoryDetail extends StorySummary {
  articles: StoryArticle[];
}

const str = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

async function getJson(fetchImpl: FetchLike, url: string): Promise<unknown> {
  const response = await fetchImpl(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`biasd.news returned HTTP ${response.status} for ${new URL(url).pathname}`);
  return response.json();
}

function toSummary(row: unknown): StorySummary | null {
  if (!row || typeof row !== 'object') return null;
  const r = row as Record<string, unknown>;
  const storyId = str(r.story_id);
  const headline = str(r.headline);
  if (!storyId || !headline) return null;
  const outlets = Array.isArray(r.outlet) ? r.outlet.map(str).filter(Boolean) : [];
  return {
    storyId,
    headline,
    category: str(r.category_code),
    outlets,
    outletCount: typeof r.outlet_count === 'number' ? r.outlet_count : outlets.length,
    lastSeenAt: str(r.last_seen_at),
  };
}

/** Stories updated within the last `hours`, newest first. */
export async function fetchRecentStories(fetchImpl: FetchLike, hours: number, now = Date.now()): Promise<StorySummary[]> {
  const data = (await getJson(fetchImpl, `${BIASD_API}/story/recent?limit=100`)) as { row?: unknown };
  if (!Array.isArray(data?.row)) throw new Error('biasd.news story list had an unexpected shape.');
  const cutoff = now - hours * 3_600_000;
  return data.row
    .map(toSummary)
    .filter((s): s is StorySummary => s !== null)
    .filter((s) => {
      const seen = Date.parse(s.lastSeenAt);
      return Number.isFinite(seen) && seen >= cutoff;
    });
}

/** Only http(s) links from the outlets are kept; anything else is dropped. */
function safeUrl(value: unknown): string {
  const raw = str(value);
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch {
    return '';
  }
}

export async function fetchStory(fetchImpl: FetchLike, storyId: string): Promise<StoryDetail> {
  const data = await getJson(fetchImpl, `${BIASD_API}/story/${encodeURIComponent(storyId)}`);
  const summary = toSummary(data);
  if (!summary) throw new Error('biasd.news story had an unexpected shape.');
  const rawArticles = (data as { article?: unknown }).article;
  const articles = (Array.isArray(rawArticles) ? rawArticles : [])
    .map((a): StoryArticle | null => {
      if (!a || typeof a !== 'object') return null;
      const r = a as Record<string, unknown>;
      const url = safeUrl(r.url);
      const title = str(r.title);
      if (!url || !title) return null;
      return { title, url, outlet: str(r.outlet_code), publishedAt: str(r.published_at), excerpt: str(r.body_excerpt) };
    })
    .filter((a): a is StoryArticle => a !== null);
  return { ...summary, articles };
}

/** Outlet code to display name, such as "gma-news" to "GMA News". Empty if the call fails. */
export async function fetchOutletNames(fetchImpl: FetchLike): Promise<Record<string, string>> {
  try {
    const data = (await getJson(fetchImpl, `${BIASD_API}/outlet`)) as { row?: unknown };
    const names: Record<string, string> = {};
    for (const row of Array.isArray(data?.row) ? data.row : []) {
      const r = (row ?? {}) as Record<string, unknown>;
      const code = str(r.outlet_code);
      const name = str(r.name);
      if (code && name) names[code] = name;
    }
    return names;
  } catch {
    return {};
  }
}
