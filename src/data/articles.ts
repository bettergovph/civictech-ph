import type { Localized } from './i18n';

export type CategorySlug =
  | 'open-data'
  | 'budget'
  | 'elections'
  | 'policy'
  | 'digital-services'
  | 'tools'
  | 'opinion'
  | 'community'
  | 'videos'
  | 'events';

export const ARTICLE_SUBCATEGORIES: CategorySlug[] = [
  'open-data',
  'budget',
  'elections',
  'policy',
  'digital-services',
  'tools',
  'opinion',
  'community',
];

export const TOP_NAV_CATEGORIES: CategorySlug[] = [
  'videos',
  'events',
];

export interface CategoryMeta {
  slug: CategorySlug;
  label: Localized;
  description: Localized;
}

export const CATEGORIES: CategoryMeta[] = [
  {
    slug: 'open-data',
    label: { en: 'Open Data', fil: 'Bukas na Datos', ceb: 'Bukas nga Datos', ilo: 'Nalukatan a Datos' },
    description: {
      en: 'Public datasets, machine-readable records, and volunteer data pipelines across the Philippines.',
      fil: 'Mga pampublikong dataset, rekord na madaling basahin ng makina, at mga proyektong datos ng boluntaryo.',
      ceb: 'Mga pampublikong dataset, rekord nga mabasa sa makina, ug mga proyekto sa datos sa mga boluntaryo sa Pilipinas.',
      ilo: 'Dagiti publiko a dataset, rekord a mabalin a basaen ti makina, ken dagiti proyekto ti datos dagiti boluntario.',
    },
  },
  {
    slug: 'budget',
    label: { en: 'Budget', fil: 'Badyet', ceb: 'Badyet', ilo: 'Badyet' },
    description: {
      en: 'Tracking the General Appropriations Act, bicam insertions, and local public spending.',
      fil: 'Pagsubaybay sa General Appropriations Act, mga pagbabago sa bicam, at lokal na paggastos ng pondo.',
      ceb: 'Pagsubay sa General Appropriations Act, mga kausaban sa bicam, ug lokal nga paggasto sa pondo.',
      ilo: 'Panagsiput iti General Appropriations Act, dagiti panagbalbaliw iti bicam, ken lokal a panaggasto ti pondo.',
    },
  },
  {
    slug: 'elections',
    label: { en: 'Elections', fil: 'Halalan', ceb: 'Eleksyon', ilo: 'Eleksion' },
    description: {
      en: 'Election transparency, canvassing dashboards, campaign finance, and citizen monitoring.',
      fil: 'Transparency sa halalan, dashboard ng canvassing, pondo sa kampanya, at pagbabantay ng mamamayan.',
      ceb: 'Transparency sa eleksyon, dashboard sa canvassing, pondo sa kampanya, ug pagbantay sa katawhan.',
      ilo: 'Transparency iti eleksion, dashboard ti canvassing, pondo ti kampania, ken panagbantay dagiti umili.',
    },
  },
  {
    slug: 'policy',
    label: { en: 'Policy', fil: 'Patakaran', ceb: 'Palisiya', ilo: 'Pagannurotan' },
    description: {
      en: 'Freedom of Information, digital governance policy, and legislative analysis.',
      fil: 'Freedom of Information, patakaran sa digital na pamamahala, at pagsusuri ng mga batas.',
      ceb: 'Freedom of Information, palisiya sa digital nga pangagamhanan, ug pagtuki sa mga balaod.',
      ilo: 'Freedom of Information, pagannurotan iti digital a panagturay, ken panagsukimat kadagiti linteg.',
    },
  },
  {
    slug: 'digital-services',
    label: { en: 'Digital Services', fil: 'Serbisyong Digital', ceb: 'Serbisyong Digital', ilo: 'Serbisio a Digital' },
    description: {
      en: 'Evaluating .gov.ph portals, mobile accessibility, digital ID, and e-government.',
      fil: 'Pagsusuri sa mga .gov.ph portal, access sa mobile, digital ID, at e-government.',
      ceb: 'Pagtimbang-timbang sa mga .gov.ph portal, access sa mobile, digital ID, ug e-government.',
      ilo: 'Panagtingiting kadagiti .gov.ph portal, panagserrek iti mobile, digital ID, ken e-government.',
    },
  },
  {
    slug: 'tools',
    label: { en: 'Tools', fil: 'Mga Kasangkapan', ceb: 'Mga Himan', ilo: 'Dagiti Ramit' },
    description: {
      en: 'Guides, field manuals, and practical civic technology tools built for everyday citizens.',
      fil: 'Mga gabay, manwal, at praktikal na kasangkapang civic tech para sa pang-araw-araw na mamamayan.',
      ceb: 'Mga giya, manwal, ug praktikal nga himang civic tech alang sa adlaw-adlaw nga lungsoranon.',
      ilo: 'Dagiti giya, manwal, ken praktikal a ramit ti civic tech para kadagiti umili.',
    },
  },
  {
    slug: 'opinion',
    label: { en: 'Opinion', fil: 'Opinyon', ceb: 'Opinyon', ilo: 'Opinyon' },
    description: {
      en: 'Essays and commentary from civic technologists, researchers, and public-interest builders.',
      fil: 'Mga sanaysay at komentaryo mula sa mga civic technologist, mananaliksik, at tagapagtaguyod.',
      ceb: 'Mga sanaysay ug komentaryo gikan sa mga civic technologist, tigdukiduki, ug tigpasiugda.',
      ilo: 'Dagiti salaysay ken komento manipud kadagiti civic technologist ken agsuksukisok.',
    },
  },
  {
    slug: 'community',
    label: { en: 'Community', fil: 'Komunidad', ceb: 'Komunidad', ilo: 'Komunidad' },
    description: {
      en: 'Stories from barangays, volunteer hackathons, and grassroots transparency movements.',
      fil: 'Mga kuwento mula sa barangay, hackathon ng mga boluntaryo, at kilusang pangkomunidad.',
      ceb: 'Mga estorya gikan sa barangay, hackathon sa mga boluntaryo, ug kalihokan sa komunidad.',
      ilo: 'Dagiti pakasaritaan manipud iti barangay, hackathon dagiti boluntario, ken tignay ti komunidad.',
    },
  },
  {
    slug: 'videos',
    label: { en: 'Videos', fil: 'Mga Bidyo', ceb: 'Bidyo', ilo: 'Video' },
    description: {
      en: 'Explainers, interviews, civic tech demos, and recorded public forums.',
      fil: 'Mga paliwanag, panayam, demo ng civic tech, at mga nakarekord na pampublikong talakayan.',
      ceb: 'Mga pagpasabot, pakighinabi, demo sa civic tech, ug mga narekord nga pampublikong panaghisgot.',
      ilo: 'Dagiti panangilawlawag, interbiu, demo ti civic tech, ken nairekord a publiko a panagsasarita.',
    },
  },
  {
    slug: 'events',
    label: { en: 'Events', fil: 'Mga Kaganapan', ceb: 'Hitabo', ilo: 'Pasamak' },
    description: {
      en: 'Upcoming civic hackathons, open-data workshops, and public-interest community gatherings.',
      fil: 'Mga nalalapit na civic hackathon, workshop sa bukas na datos, at pagtitipon ng komunidad.',
      ceb: 'Umaabot nga mga civic hackathon, workshop sa bukas nga datos, ug panagtapok sa komunidad.',
      ilo: 'Sumarsaruno a civic hackathon, workshop iti nalukatan a datos, ken panagtitipon ti komunidad.',
    },
  },
];

export interface ArticleItem {
  slug: string;
  category: CategorySlug;
  kicker: Localized;
  title: Localized;
  deck: Localized;
  author: Localized;
  date: Localized;
  readTime: Localized;
  photoLabel: Localized;
  body: Localized<string[]>;
  quote?: {
    text: Localized;
    source: Localized;
  };
}

export const ARTICLES: ArticleItem[] = [];

export const ARTICLE_PHOTOS: Record<string, string> = {};

export function getArticlePhoto(slug: string): string {
  return ARTICLE_PHOTOS[slug] ?? '/images/congress-session.jpg';
}

export function getArticleBySlug(slug: string): ArticleItem | undefined {
  return ARTICLES.find((a) => a.slug === slug);
}

export function getCategoryBySlug(slug: string): CategoryMeta | undefined {
  return CATEGORIES.find((c) => c.slug === slug);
}
