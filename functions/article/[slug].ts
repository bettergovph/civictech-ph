import {
  CATEGORY_LABELS,
  CONTENT_LICENSE,
  SITE_NAME,
  authorSlug,
  countWords,
  isoDate,
  jsonLd,
  publisherRef,
  resolveArticleImage,
  siteOrigin,
} from '../_lib/site';
import { resolveRedirectSlug, type RedirectD1Database } from '../_lib/articleRedirects';
import { ensureReviewColumns } from '../api/articles';

interface Env {
  DB?: D1Database;
  ASSETS: { fetch: (req: Request) => Promise<Response> };
  SITE_URL?: string;
}

interface PagesContext {
  request: Request;
  env: Env;
  params: { slug?: string | string[] };
  next: () => Promise<Response>;
}

interface ArticleRow {
  slug: string;
  category: string;
  kicker_en: string;
  title_en: string;
  deck_en: string;
  body_en: string;
  author_name: string;
  photo_url: string;
  video_poster?: string;
  created_at: string;
  updated_at: string | null;
}

const escapeAttr = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Serves `/article/:slug` with the article's own title, description, canonical
 * URL, Open Graph/X tags, and `NewsArticle` + `BreadcrumbList` JSON-LD, so
 * crawlers, social previews, and answer engines see the story without running
 * JavaScript. Falls through to the SPA shell for drafts and unknown slugs.
 */
export async function onRequestGet(context: PagesContext) {
  const { request, env, params, next } = context;
  const rawSlug = Array.isArray(params.slug) ? params.slug[0] : params.slug;
  const slug = (rawSlug || '').trim();

  if (!slug || !env.DB) return next();

  let article: ArticleRow | null = null;
  try {
    await ensureReviewColumns(env.DB as Parameters<typeof ensureReviewColumns>[0]);
    article = await env.DB.prepare(
      `SELECT slug, category, kicker_en, title_en, deck_en, body_en, author_name, photo_url, video_poster, created_at, updated_at
       FROM articles
       WHERE slug = ? AND status = 'published'`
    )
      .bind(slug)
      .first<ArticleRow>();
  } catch {
    return next();
  }
  if (!article) {
    try {
      const redirectedSlug = await resolveRedirectSlug(
        env.DB as unknown as RedirectD1Database,
        slug
      );
      if (redirectedSlug) {
        const target = await env.DB.prepare(
          `SELECT slug FROM articles WHERE slug = ? AND status = 'published'`
        )
          .bind(redirectedSlug)
          .first<{ slug: string }>();
        if (target) {
          const reqUrl = new URL(request.url);
          return Response.redirect(
            `${reqUrl.origin}/article/${encodeURIComponent(target.slug)}${reqUrl.search}`,
            301
          );
        }
      }
    } catch {
      // Ignore redirect lookup errors and fall through to SPA
    }
    return next();
  }

  const origin = siteOrigin(env);
  const canonicalUrl = `${origin}/article/${encodeURIComponent(article.slug)}`;
  const image = resolveArticleImage(article.photo_url, origin, article.video_poster);
  const pageTitle = `${article.title_en} — ${SITE_NAME}`;
  const section = CATEGORY_LABELS[article.category];
  const published = isoDate(article.created_at);
  const modified = isoDate(article.updated_at) || published;
  const author = article.author_name.trim();
  const authorUrl = author ? `${origin}/author/${authorSlug(author)}` : undefined;
  const words = countWords(article.body_en);

  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': article.category === 'opinion' ? 'OpinionNewsArticle' : 'NewsArticle',
        '@id': `${canonicalUrl}#article`,
        mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl },
        url: canonicalUrl,
        headline: article.title_en.slice(0, 110),
        description: article.deck_en,
        image: [image],
        ...(published ? { datePublished: published } : {}),
        ...(modified ? { dateModified: modified } : {}),
        ...(author
          ? { author: [{ '@type': 'Person', name: author, ...(authorUrl ? { url: authorUrl } : {}) }] }
          : { author: [{ '@id': `${origin}/#organization` }] }),
        publisher: publisherRef(origin),
        ...(section ? { articleSection: section } : {}),
        ...(article.kicker_en ? { keywords: article.kicker_en } : {}),
        ...(words ? { wordCount: words } : {}),
        inLanguage: 'en',
        isAccessibleForFree: true,
        license: CONTENT_LICENSE,
        copyrightHolder: { '@id': `${origin}/#organization` },
        isPartOf: { '@id': `${origin}/#website` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
          ...(section
            ? [{ '@type': 'ListItem', position: 2, name: section, item: `${origin}/category/${article.category}` }]
            : []),
          { '@type': 'ListItem', position: section ? 3 : 2, name: article.title_en, item: canonicalUrl },
        ],
      },
    ],
  };

  const articleMeta = [
    published && `<meta property="article:published_time" content="${published}" />`,
    modified && `<meta property="article:modified_time" content="${modified}" />`,
    section && `<meta property="article:section" content="${escapeAttr(section)}" />`,
    authorUrl && `<meta property="article:author" content="${escapeAttr(authorUrl)}" />`,
    author && `<meta name="author" content="${escapeAttr(author)}" />`,
  ]
    .filter(Boolean)
    .join('\n    ');

  const setContent = (content: string) => ({
    element(el: Element) {
      el.setAttribute('content', content);
    },
  });
  const remove = { element: (el: Element) => void el.remove() };

  const assetRes = await env.ASSETS.fetch(new Request(new URL('/', new URL(request.url).origin)));

  return new HTMLRewriter()
    .on('title', { element: (el) => void el.setInnerContent(pageTitle) })
    .on('link[rel="canonical"]', { element: (el) => void el.setAttribute('href', canonicalUrl) })
    .on('meta[name="description"]', setContent(article.deck_en))
    .on('meta[property="og:type"]', setContent('article'))
    .on('meta[property="og:url"]', setContent(canonicalUrl))
    .on('meta[property="og:title"]', setContent(article.title_en))
    .on('meta[property="og:description"]', setContent(article.deck_en))
    .on('meta[property="og:image"]', setContent(image))
    .on('meta[property="og:image:alt"]', setContent(article.title_en))
    // The default card's type and size don't describe the article's cover image.
    .on('meta[property="og:image:type"]', remove)
    .on('meta[property="og:image:width"]', remove)
    .on('meta[property="og:image:height"]', remove)
    .on('meta[name="twitter:card"]', setContent('summary_large_image'))
    .on('meta[name="twitter:title"]', setContent(article.title_en))
    .on('meta[name="twitter:description"]', setContent(article.deck_en))
    .on('meta[name="twitter:image"]', setContent(image))
    .on('meta[name="twitter:image:alt"]', setContent(article.title_en))
    .on('script#ld-page', {
      element(el) {
        el.setAttribute('data-path', `/article/${article.slug}`);
        el.setInnerContent(jsonLd(structuredData), { html: true });
      },
    })
    .on('head', {
      element(el) {
        if (articleMeta) el.append(`  ${articleMeta}\n  `, { html: true });
      },
    })
    .transform(assetRes);
}
