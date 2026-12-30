/**
 * Post-build SEO pass. For every public route it writes a static HTML copy of
 * the app shell with that page's title, description, canonical URL, Open
 * Graph/X tags, robots directive, and `WebPage` JSON-LD, so crawlers, social
 * previews, and answer engines get accurate metadata without running
 * JavaScript. It also writes the sitemap index, the static-page sitemap, and
 * robots.txt.
 *
 * Articles are handled at request time by the Worker: `/article/:slug`
 * (functions/article/[slug].ts), `/sitemap-articles.xml`, and `/feed.xml`
 * (functions/feeds.ts).
 *
 * `/budgetwatch` and its source page are finished pages rather than copies of the shell:
 * build-budgetwatch.mjs supplies their HTML, and this script adds the metadata as for other routes.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
import { buildBudgetwatch } from './build-budgetwatch.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const baseHtmlPath = path.join(distDir, 'index.html');

const SITE_URL = (process.env.VITE_SITE_URL || loadEnv('production', rootDir, 'VITE_').VITE_SITE_URL || 'https://civictech.ph').replace(/\/+$/, '');
const SITE_NAME = 'CivicTech Journal';
const OG_IMAGE = `${SITE_URL}/civictech-opengraph.png`;
/** Must match the default robots meta in index.html and DEFAULT_ROBOTS in src/data/seo.ts. */
const DEFAULT_ROBOTS = 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

const HOME_DESCRIPTION =
  'Independent reporting on Philippine civic tech, open data, and digital government, plus a directory of 200+ civic tech projects and CSOs. By BetterGov.ph.';

/** Section descriptions mirror `CATEGORIES` in src/data/articles.ts so server and client metadata agree. */
const SECTIONS = [
  ['open-data', 'Open Data', 'Public datasets, machine-readable records, and volunteer data pipelines across the Philippines.'],
  ['budget', 'Budget', 'Tracking the General Appropriations Act, bicam insertions, and local public spending.'],
  ['elections', 'Elections', 'Election transparency, canvassing dashboards, campaign finance, and citizen monitoring.'],
  ['policy', 'Policy', 'Freedom of Information, digital governance policy, and legislative analysis.'],
  ['digital-services', 'Digital Services', 'Evaluating .gov.ph portals, mobile accessibility, digital ID, and e-government.'],
  ['tools', 'Tools', 'Guides, field manuals, and practical civic technology tools built for everyday citizens.'],
  ['opinion', 'Opinion', 'Essays and commentary from civic technologists, researchers, and public-interest builders.'],
  ['community', 'Community', 'Stories from barangays, volunteer hackathons, and grassroots transparency movements.'],
  ['videos', 'Videos', 'Explainers, interviews, civic tech demos, and recorded public forums.'],
  ['events', 'Events', 'Upcoming civic hackathons, open-data workshops, and public-interest community gatherings.'],
];

const ROUTES = [
  {
    path: '/',
    title: `${SITE_NAME} — An Independent Newsroom by BetterGov.ph`,
    description: HOME_DESCRIPTION,
    schema: 'WebPage',
  },
  {
    path: '/newsletter',
    title: `Newsletter & About — ${SITE_NAME}`,
    description:
      'Subscribe to The CivicTech Journal Weekly and learn about the mission and vision of CivicTech Journal by BetterGov.ph.',
    schema: 'AboutPage',
    crumb: 'Newsletter & About',
  },
  {
    path: '/civictools',
    title: `Civic Tech & CSO Directory — ${SITE_NAME}`,
    description:
      'Explore 200+ Philippine civic tech projects and Civil Society Organizations (CSOs) across 15 public-interest sectors.',
    schema: 'CollectionPage',
    crumb: 'Civic Tech & CSO Directory',
  },
  {
    path: '/civictools/submit',
    title: `Submit a Project or CSO — ${SITE_NAME}`,
    description:
      'Share a Philippine civic tech project or Civil Society Organization (CSO) for the CivicTech Journal directory.',
    schema: 'WebPage',
    crumb: 'Submit a Project or CSO',
    parent: { path: '/civictools', name: 'Civic Tech & CSO Directory' },
  },
  {
    path: '/category',
    title: `All Articles — ${SITE_NAME}`,
    description: 'All published reporting, explainers, and analysis across every CivicTech Journal section.',
    schema: 'CollectionPage',
    crumb: 'All Articles',
  },
  ...SECTIONS.map(([slug, label, description]) => ({
    path: `/category/${slug}`,
    title: `${label} — ${SITE_NAME}`,
    description,
    schema: 'CollectionPage',
    crumb: label,
    about: label,
  })),
  ...[
    ['login', 'Login', 'Sign in to your CivicTech Journal reader account.', 'WebPage'],
    ['signup', 'Sign up', 'Create a CivicTech Journal reader account.', 'WebPage'],
    ['profile', 'Account Profile', 'Manage your CivicTech Journal reader account.', 'WebPage'],
    ['contact', 'Contact & News Tips', 'Send a story tip, correction, or inquiry to the CivicTech Journal editorial team.', 'ContactPage'],
    ['mission', 'Our mission', 'An open, volunteer-run hub connecting Filipinos with civic technology, civil society organizations, and independent reporting on public data.', 'AboutPage'],
    ['editorial-standards', 'Editorial standards', 'How we report, verify data, separate opinion from reporting, and maintain independence across CivicTech Journal.', 'WebPage'],
    ['corrections', 'Corrections', 'When we get a fact, link, or directory detail wrong, we fix it promptly and note the change openly.', 'WebPage'],
    ['volunteer', 'Volunteer', 'Help build, curate, and document Philippine civic technology with BetterGov.ph.', 'WebPage'],
    ['privacy', 'Privacy Policy', 'How CivicTech Journal collects, uses, and protects your information with zero third-party ad tracking under the Philippine Data Privacy Act (RA 10173).', 'WebPage'],
    ['terms', 'Terms of Use', 'Terms governing access to CivicTech Journal at civictech.ph, copyright and open licensing, directory submissions, and public-interest disclaimers.', 'WebPage'],
  ].map(([slug, title, description, schema]) => ({
    path: `/${slug}`,
    title: `${title} — ${SITE_NAME}`,
    description,
    schema,
    crumb: title,
    // Sign-in and account pages carry no public content: keep them out of search.
    noindex: ['login', 'signup', 'profile'].includes(slug),
  })),
];

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** JSON for an inline <script>: escapes characters that could end the element. */
function jsonLd(data) {
  return JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

function pageStructuredData(route) {
  const url = `${SITE_URL}${route.path}`;
  const crumbs = [{ name: 'Home', path: '/' }];
  if (route.path.startsWith('/category/')) crumbs.push({ name: 'All Articles', path: '/category' });
  if (route.parent) crumbs.push({ name: route.parent.name, path: route.parent.path });
  if (route.path !== '/') crumbs.push({ name: route.crumb, path: route.path });

  const page = {
    '@type': route.schema,
    '@id': `${url}#webpage`,
    url,
    name: route.title,
    description: route.description,
    inLanguage: 'en',
    isPartOf: { '@id': `${SITE_URL}/#website` },
    publisher: { '@id': `${SITE_URL}/#organization` },
    primaryImageOfPage: { '@type': 'ImageObject', url: route.image ? `${SITE_URL}${route.image}` : OG_IMAGE, width: 1200, height: 630 },
    ...(route.about ? { about: { '@type': 'Thing', name: route.about } } : {}),
    ...(route.path === '/' ? { about: { '@id': `${SITE_URL}/#organization` } } : {}),
  };
  const graph = [page];
  if (crumbs.length > 1) {
    page.breadcrumb = { '@id': `${url}#breadcrumb` };
    graph.push({
      '@type': 'BreadcrumbList',
      '@id': `${url}#breadcrumb`,
      itemListElement: crumbs.map((c, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: c.name,
        item: `${SITE_URL}${c.path}`,
      })),
    });
  }
  return { '@context': 'https://schema.org', '@graph': graph };
}

function replaceTag(html, pattern, replacement) {
  if (!pattern.test(html)) throw new Error(`prerender-seo: index.html is missing ${pattern}`);
  return html.replace(pattern, replacement);
}

function injectRouteSeo(html, route) {
  const fullUrl = `${SITE_URL}${route.path}`;
  const title = escapeHtml(route.title);
  const desc = escapeHtml(route.description);
  const shareTitle = escapeHtml(route.shareTitle ?? route.title);
  const shareText = escapeHtml(route.shareText ?? route.description);
  const image = route.image ? `${SITE_URL}${route.image}` : OG_IMAGE;

  let out = replaceTag(html, /<title>[\s\S]*?<\/title>/i, `<title>${title}</title>`);
  out = replaceTag(out, /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${desc}" />`);
  out = replaceTag(
    out,
    /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="robots" content="${route.noindex ? 'noindex' : DEFAULT_ROBOTS}" />`
  );
  out = replaceTag(out, /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, `<link rel="canonical" href="${fullUrl}" />`);
  out = replaceTag(out, /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:type" content="website" />`);
  out = replaceTag(out, /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${fullUrl}" />`);
  out = replaceTag(out, /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${shareTitle}" />`);
  out = replaceTag(out, /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${shareText}" />`);
  out = replaceTag(out, /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:image" content="${image}" />`);
  out = replaceTag(out, /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:title" content="${shareTitle}" />`);
  out = replaceTag(out, /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:description" content="${shareText}" />`);
  out = replaceTag(out, /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:image" content="${image}" />`);
  if (route.imageAlt) {
    const alt = escapeHtml(route.imageAlt);
    out = replaceTag(out, /<meta\s+property="og:image:alt"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:image:alt" content="${alt}" />`);
    out = replaceTag(out, /<meta\s+name="twitter:image:alt"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:image:alt" content="${alt}" />`);
  }
  // Per-page structured data. The Worker swaps this block on article pages, and the app
  // drops it after client-side navigation to a different path (see applyDocumentSeo).
  out = out.replace(
    '</head>',
    `  <script type="application/ld+json" id="ld-page" data-path="${route.path}">${jsonLd(pageStructuredData(route))}</script>\n  </head>`
  );
  return out;
}

const baseHtml = fs.readFileSync(baseHtmlPath, 'utf8');
ROUTES.push(...(await buildBudgetwatch(distDir, baseHtml)));

for (const route of ROUTES) {
  const html = injectRouteSeo(route.html ?? baseHtml, route);
  if (route.path === '/') {
    fs.writeFileSync(baseHtmlPath, html, 'utf8');
  } else if (route.file) {
    fs.mkdirSync(path.dirname(path.join(distDir, route.file)), { recursive: true });
    fs.writeFileSync(path.join(distDir, route.file), html, 'utf8');
  } else {
    const routeDir = path.join(distDir, route.path.replace(/^\//, ''));
    fs.mkdirSync(routeDir, { recursive: true });
    fs.writeFileSync(path.join(routeDir, 'index.html'), html, 'utf8');
  }
}

const today = new Date().toISOString().slice(0, 10);
const indexable = ROUTES.filter((r) => !r.noindex);

// Static pages. Articles and author archives are in /sitemap-articles.xml, generated by the Worker from D1.
fs.writeFileSync(
  path.join(distDir, 'sitemap-pages.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${indexable.map((r) => `  <url>\n    <loc>${SITE_URL}${r.path}</loc>\n    <lastmod>${today}</lastmod>\n  </url>`).join('\n')}
</urlset>
`,
  'utf8'
);

fs.writeFileSync(
  path.join(distDir, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap>
    <loc>${SITE_URL}/sitemap-pages.xml</loc>
    <lastmod>${today}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${SITE_URL}/sitemap-articles.xml</loc>
  </sitemap>
</sitemapindex>
`,
  'utf8'
);

// Crawlers, including AI and answer-engine crawlers, may read all public content.
// /api/ stays crawlable: search engines render pages that load stories from it.
// Editor and account views are excluded (they also send noindex).
fs.writeFileSync(
  path.join(distDir, 'robots.txt'),
  `# ${SITE_NAME} — ${SITE_URL}/
User-agent: *
Allow: /
Disallow: /write
Disallow: /profile
Disallow: /sso-callback

Sitemap: ${SITE_URL}/sitemap.xml
`,
  'utf8'
);

console.log(
  `Pre-rendered SEO HTML for ${ROUTES.length} routes + sitemap index, sitemap-pages.xml (${indexable.length} URLs), and robots.txt`
);
