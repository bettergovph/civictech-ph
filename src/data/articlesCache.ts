import type { ArticleItem, CategorySlug } from './articles';
import type { Lang } from './i18n';
import { toManilaDate } from '../lib/manilaTime';

export interface D1ApiArticle {
  slug: string;
  category: CategorySlug;
  kicker_en: string;
  kicker_fil?: string;
  title_en: string;
  title_fil?: string;
  deck_en: string;
  deck_fil?: string;
  body_en: string;
  body_fil?: string;
  translations_json?: string;
  author_name: string;
  author_bio?: string;
  author_avatar?: string;
  photo_url: string;
  photo_caption?: string;
  video_aspect?: string;
  video_poster?: string;
  video_duration?: string;
  video_type?: string;
  is_featured?: number;
  is_long_read?: number;
  event_date?: string;
  event_location?: string;
  event_url?: string;
  created_at: string;
}

export interface CachedArticleItem extends ArticleItem {
  photoUrl?: string;
  photoCaption?: string;
  videoAspect?: '16:9' | '9:16' | '';
  videoPoster?: string;
  videoDuration?: string;
  videoType?: 'featured' | 'explainer';
  isLongRead?: boolean;
  authorBio?: string;
  authorAvatar?: string;
  eventDate?: string;
  eventLocation?: string;
  eventUrl?: string;
  availableLangs?: Lang[];
}

const CACHE_KEY = 'civictech_d1_articles_v3';

function countWords(raw: string): number {
  const cleaned = raw
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[`*_>#~|-]+/g, ' ')
    .trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function estimateReadTime(
  enText: string,
  filText?: string,
  cebText?: string,
  iloText?: string
): { en: string; fil: string; ceb: string; ilo: string } {
  const WORDS_PER_MINUTE = 210;
  const enMins = Math.max(1, Math.round(countWords(enText) / WORDS_PER_MINUTE));
  const filMins = filText
    ? Math.max(1, Math.round(countWords(filText) / WORDS_PER_MINUTE))
    : enMins;
  const cebMins = cebText
    ? Math.max(1, Math.round(countWords(cebText) / WORDS_PER_MINUTE))
    : enMins;
  const iloMins = iloText
    ? Math.max(1, Math.round(countWords(iloText) / WORDS_PER_MINUTE))
    : enMins;
  return {
    en: `${enMins} min read`,
    fil: `${filMins} minutong pagbabasa`,
    ceb: `${cebMins} min nga pagbasa`,
    ilo: `${iloMins} min a panagbasa`,
  };
}

type TranslationFields = { kicker?: string; title?: string; deck?: string; body?: string };

export function parseArticleTranslations(raw?: string): Partial<Record<'ceb' | 'ilo', TranslationFields>> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Partial<Record<'ceb' | 'ilo', TranslationFields>> = {};
    for (const code of ['ceb', 'ilo'] as const) {
      const entry = parsed[code];
      if (entry && typeof entry === 'object') {
        const rec = entry as Record<string, unknown>;
        out[code] = {
          kicker: typeof rec.kicker === 'string' ? rec.kicker : '',
          title: typeof rec.title === 'string' ? rec.title : '',
          deck: typeof rec.deck === 'string' ? rec.deck : '',
          body: typeof rec.body === 'string' ? rec.body : '',
        };
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function mapD1RowToArticle(a: D1ApiArticle): CachedArticleItem {
  const extra = parseArticleTranslations(a.translations_json);
  const ceb = extra.ceb ?? {};
  const ilo = extra.ilo ?? {};
  const enFull = `${a.deck_en}\n\n${a.body_en}`;
  const filFull = `${a.deck_fil || a.deck_en}\n\n${a.body_fil || a.body_en}`;
  const cebFull = `${ceb.deck || a.deck_en}\n\n${ceb.body || a.body_en}`;
  const iloFull = `${ilo.deck || a.deck_en}\n\n${ilo.body || a.body_en}`;
  const dateStr = toManilaDate(a.created_at);
  const availableLangs: Lang[] = ['en'];
  if (
    (a.title_fil && a.title_fil.trim() !== a.title_en.trim()) ||
    (a.deck_fil && a.deck_fil.trim() !== a.deck_en.trim()) ||
    (a.body_fil && a.body_fil.trim() !== a.body_en.trim())
  ) {
    availableLangs.push('fil');
  }
  if (ceb.title?.trim() || ceb.deck?.trim() || ceb.body?.trim()) {
    availableLangs.push('ceb');
  }
  if (ilo.title?.trim() || ilo.deck?.trim() || ilo.body?.trim()) {
    availableLangs.push('ilo');
  }
  return {
    slug: a.slug,
    category: a.category,
    kicker: {
      en: a.kicker_en,
      fil: a.kicker_fil || a.kicker_en,
      ceb: ceb.kicker || a.kicker_en,
      ilo: ilo.kicker || a.kicker_en,
    },
    title: {
      en: a.title_en,
      fil: a.title_fil || a.title_en,
      ceb: ceb.title || a.title_en,
      ilo: ilo.title || a.title_en,
    },
    deck: {
      en: a.deck_en,
      fil: a.deck_fil || a.deck_en,
      ceb: ceb.deck || a.deck_en,
      ilo: ilo.deck || a.deck_en,
    },
    author: { en: a.author_name, fil: a.author_name, ceb: a.author_name, ilo: a.author_name },
    date: { en: dateStr, fil: dateStr, ceb: dateStr, ilo: dateStr },
    readTime: estimateReadTime(enFull, filFull, cebFull, iloFull),
    photoLabel: {
      en: a.title_en,
      fil: a.title_fil || a.title_en,
      ceb: ceb.title || a.title_en,
      ilo: ilo.title || a.title_en,
    },
    body: {
      en: a.body_en.split(/\n\n+/),
      fil: (a.body_fil || a.body_en).split(/\n\n+/),
      ceb: (ceb.body || a.body_en).split(/\n\n+/),
      ilo: (ilo.body || a.body_en).split(/\n\n+/),
    },
    photoUrl: a.photo_url,
    photoCaption: a.photo_caption || '',
    videoAspect: a.video_aspect === '9:16' || a.video_aspect === '16:9' ? a.video_aspect : '',
    videoPoster: a.video_poster || '',
    videoDuration: a.video_duration || '',
    videoType: a.video_type === 'explainer' ? 'explainer' : 'featured',
    isLongRead: Boolean(a.is_long_read),
    authorBio: a.author_bio || '',
    authorAvatar: a.author_avatar || '',
    eventDate: a.event_date || '',
    eventLocation: a.event_location || '',
    eventUrl: a.event_url || '',
    availableLangs,
  };
}

export function readCachedD1Articles(): CachedArticleItem[] | null {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as CachedArticleItem[]) : null;
  } catch {
    return null;
  }
}

export function writeCachedD1Articles(items: CachedArticleItem[]): void {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

export function clearCachedD1Articles(): void {
  try {
    window.localStorage.removeItem(CACHE_KEY);
  } catch {
    // ignore
  }
}
