/**
 * Publication identity and helpers shared by the Worker's server-rendered SEO
 * surfaces: article meta and JSON-LD, the article sitemap, and the RSS feed.
 * Mirrors `src/brand.ts` and `src/data/articles.ts` for code that can't import
 * the browser bundle.
 */

export const SITE_NAME = 'CivicTech Journal';
export const SITE_TAGLINE = 'Independent reporting on Philippine civic tech, open data, and digital government';
export const DEFAULT_SITE_URL = 'https://civictech.ph';
export const PARENT_NAME = 'BetterGov.ph';
export const CONTENT_LICENSE = 'https://creativecommons.org/licenses/by/4.0/';

/** Section labels by category slug (English), as in `CATEGORIES` in `src/data/articles.ts`. */
export const CATEGORY_LABELS: Record<string, string> = {
  'open-data': 'Open Data',
  budget: 'Budget',
  elections: 'Elections',
  policy: 'Policy',
  'digital-services': 'Digital Services',
  tools: 'Tools',
  opinion: 'Opinion',
  community: 'Community',
  videos: 'Videos',
  events: 'Events',
};

/** Canonical origin without a trailing slash. `SITE_URL` comes from wrangler.jsonc. */
export function siteOrigin(env: { SITE_URL?: string }): string {
  return (env.SITE_URL || DEFAULT_SITE_URL).replace(/\/+$/, '');
}

/** Same rule as `slugifyAuthor` in `src/pages/AuthorPage.tsx`, so author URLs match the app's router. */
export function authorSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** D1 `datetime('now')` values are UTC `YYYY-MM-DD HH:MM:SS`; returns ISO 8601, or undefined if unparseable. */
export function isoDate(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(value) ? `${value.replace(' ', 'T')}Z` : value;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

const DIRECT_VIDEO_RE = /\.(mp4|webm|ogg|mov)(\?.*)?$/i;
const FALLBACK_IMAGE = '/images/congress-session.jpg';

/** Absolute image URL for an article's cover, preferring an uploaded video poster or YouTube thumbnail. */
export function resolveArticleImage(
  rawPhoto: string | null | undefined,
  origin: string,
  rawVideoPoster?: string | null
): string {
  const poster = (rawVideoPoster || '').trim();
  if (poster) {
    if (/^https?:\/\//i.test(poster)) return poster;
    return `${origin}${poster.startsWith('/') ? poster : `/${poster}`}`;
  }

  const trimmed = (rawPhoto || FALLBACK_IMAGE).trim();
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();

    if (host === 'youtu.be') {
      const id = parsed.pathname.split('/').filter(Boolean)[0];
      if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) return `https://img.youtube.com/vi/${id}/hqdefault.jpg`;
    }

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const parts = parsed.pathname.split('/').filter(Boolean);
      const pathId = parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live' ? parts[1] : undefined;
      const id = parsed.searchParams.get('v') || pathId;
      if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) return `https://img.youtube.com/vi/${id}/hqdefault.jpg`;
    }

    if (host === 'vimeo.com' || host === 'player.vimeo.com' || DIRECT_VIDEO_RE.test(parsed.pathname)) {
      return `${origin}${FALLBACK_IMAGE}`;
    }

    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return trimmed;
  } catch {
    // Relative path: resolved against the site origin below.
  }
  if (DIRECT_VIDEO_RE.test(trimmed)) {
    return `${origin}${FALLBACK_IMAGE}`;
  }
  return `${origin}${trimmed.startsWith('/') ? trimmed : `/${trimmed}`}`;
}

/** Escapes text for XML element content and attribute values. */
export function xmlEscape(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Serializes JSON-LD for an inline <script>, escaping characters that could close the element. */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

/** Plain-text approximation of a Markdown body, for word counts. */
export function countWords(markdown: string | null | undefined): number {
  if (!markdown) return 0;
  const text = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[#>*_`~|-]/g, ' ');
  return text.split(/\s+/).filter(Boolean).length;
}

/** Publisher node shared by every page; defined in full in `index.html` (`#organization`). */
export function publisherRef(origin: string) {
  return {
    '@type': 'NewsMediaOrganization',
    '@id': `${origin}/#organization`,
    name: SITE_NAME,
    url: `${origin}/`,
    logo: { '@type': 'ImageObject', url: `${origin}/icon-512.png`, width: 512, height: 512 },
  };
}
