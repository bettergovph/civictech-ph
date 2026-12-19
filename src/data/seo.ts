import type { Lang, Localized } from './i18n';

export interface PageSeo {
  path: string;
  title: Localized;
  description: Localized;
  type: 'website' | 'article';
  /** Keep the page out of search results (404s, sign-in, account, and editor views). */
  noindex?: boolean;
}

export const SITE_URL = (import.meta.env.VITE_SITE_URL || 'https://civictech.ph').replace(/\/+$/, '');
export const DEFAULT_OG_IMAGE = `${SITE_URL}/civictech-opengraph.png`;

/** Robots directive for indexable pages; must match the default in `index.html`. */
export const DEFAULT_ROBOTS = 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

export const ROUTE_SEO: Record<'home' | 'civictools' | 'submit' | 'article', PageSeo> = {
  home: {
    path: '/',
    title: {
      en: 'CivicTech Journal — An Independent Newsroom by BetterGov.ph',
      fil: 'CivicTech Journal — Malayang Newsroom ng BetterGov.ph',
    },
    description: {
      en: 'Independent reporting on Philippine civic tech, open data, and digital government, plus a directory of 200+ civic tech projects and CSOs. By BetterGov.ph.',
      fil: 'Malayang pag-uulat tungkol sa civic tech, bukas na datos, at digital na pamahalaan sa Pilipinas, kasama ang direktoryo ng 200+ proyektong civic tech at CSO. Ng BetterGov.ph.',
    },
    type: 'website',
  },
  civictools: {
    path: '/civictools',
    title: {
      en: 'Civic Tech & CSO Directory — CivicTech Journal',
      fil: 'Direktoryo ng Civic Tech at CSO — CivicTech Journal',
    },
    description: {
      en: 'Explore 200+ Philippine civic tech projects and Civil Society Organizations (CSOs) across 15 public-interest sectors.',
      fil: 'Tuklasin ang 200+ proyektong civic tech at Civil Society Organization (CSO) sa 15 sektor sa Pilipinas.',
    },
    type: 'website',
  },
  submit: {
    path: '/civictools/submit',
    title: {
      en: 'Submit a Project or CSO — CivicTech Journal',
      fil: 'Magsumite ng Proyekto o CSO — CivicTech Journal',
    },
    description: {
      en: 'Share a Philippine civic tech project or Civil Society Organization (CSO) for the CivicTech Journal directory.',
      fil: 'Magbahagi ng proyektong civic tech o Civil Society Organization (CSO) para sa direktoryo ng CivicTech Journal.',
    },
    type: 'website',
  },
  article: {
    path: '/article',
    title: {
      en: 'The volunteers rebuilding how Filipinos read the national budget — CivicTech Journal',
      fil: 'Ang mga boluntaryong nagbabago kung paano binabasa ng Pilipino ang pambansang badyet — CivicTech Journal',
    },
    description: {
      en: 'A loose network of engineers, researchers and students is turning thousands of pages of appropriations into something anyone can search, compare and question.',
      fil: 'Isang grupo ng mga inhinyero, mananaliksik at estudyante ang nagpapalit sa libu-libong pahina ng badyet upang madaling mahanap, maikumpara at mausisa ng sinuman.',
    },
    type: 'article',
  },
};

export function applyDocumentSeo(seo: PageSeo, lang: Lang = 'en') {
  const title = seo.title[lang] ?? seo.title.en;
  const description = seo.description[lang] ?? seo.description.en;
  document.documentElement.lang =
    lang === 'fil' ? 'tl' : lang === 'ceb' ? 'ceb' : lang === 'ilo' ? 'ilo' : 'en';
  document.title = title;

  const setMeta = (selector: string, attr: 'name' | 'property', key: string, content: string) => {
    let el = document.head.querySelector<HTMLMetaElement>(selector);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attr, key);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };

  setMeta('meta[name="description"]', 'name', 'description', description);
  setMeta('meta[property="og:type"]', 'property', 'og:type', seo.type);
  setMeta('meta[property="og:url"]', 'property', 'og:url', `${SITE_URL}${seo.path}`);
  setMeta('meta[property="og:title"]', 'property', 'og:title', title);
  setMeta('meta[property="og:description"]', 'property', 'og:description', description);
  setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', title);
  setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', description);

  let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.setAttribute('rel', 'canonical');
    document.head.appendChild(canonical);
  }
  canonical.setAttribute('href', `${SITE_URL}${seo.path}`);

  setMeta('meta[name="robots"]', 'name', 'robots', seo.noindex ? 'noindex' : DEFAULT_ROBOTS);

  // Per-page JSON-LD from the build step or the Worker describes the URL that was first
  // loaded. Drop it once the app shows a different path so it never mislabels a page.
  const pageLd = document.getElementById('ld-page');
  if (pageLd && pageLd.dataset.path !== seo.path) pageLd.remove();
}
