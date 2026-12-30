import { useAuth, useUser } from '@clerk/react';
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Footer } from '../components/Footer';
import { ArticleAuthorTransfer } from '../components/ArticleAuthorTransfer';
import { BookmarksPanel } from '../components/BookmarksPanel';
import { DataBlockBuilderModal, type BuilderMode } from '../components/DataBlockBuilderModal';
import { FrontPageGeneratorModal } from '../components/FrontPageGeneratorModal';
import { InlineImageModal } from '../components/InlineImageModal';
import { MediaLibraryModal } from '../components/MediaLibraryModal';
import { ReviewCommentsPanel } from '../components/ReviewCommentsPanel';
import { RichBody } from '../components/RichBody';
import { SeederPanel } from '../components/SeederPanel';
import { PublishTimeField, isFutureInput } from '../components/PublishTimeField';
import { StoryBoardPanel } from '../components/StoryBoardPanel';
import { SiteHeader } from '../components/SiteHeader';
import { CATEGORIES, type CategorySlug } from '../data/articles';
import { clearCachedD1Articles, parseArticleTranslations } from '../data/articlesCache';
import { LANG_OPTIONS, type Lang } from '../data/i18n';
import type { InfoPageSlug } from '../data/infoPages';
import { optimizeImageToWebp } from '../lib/imageToWebp';
import { formatManilaTime, fromManilaInput, toManilaInput } from '../lib/manilaTime';

const ACCENT = '#0A44BD';
const HAS_CLERK = Boolean(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY);

type ArticleStatus = 'published' | 'ready_to_publish' | 'pending_review' | 'draft';

interface D1ArticleRow {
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
  photo_url: string;
  photo_caption?: string;
  video_aspect?: string;
  video_poster?: string;
  video_duration?: string;
  video_type?: string;
  status: ArticleStatus;
  is_featured?: number;
  is_long_read?: number;
  event_date?: string;
  event_location?: string;
  event_url?: string;
  review_note?: string;
  reviewed_by?: string;
  reviewed_at?: string;
  open_comments?: number;
  /** Set only while the article is scheduled (UTC). */
  publish_at?: string;
  created_at: string;
}

type ReviewAction = 'approve' | 'schedule' | 'unschedule' | 'mark_ready' | 'request_changes';

/** What the editor form's status starts at: the choice that matches what saving will do. */
function formStatus(status: ArticleStatus, publishAt: string | undefined, canReview: boolean): ArticleStatus {
  if (canReview) return status === 'ready_to_publish' && !publishAt ? 'published' : status;
  // Writers editing a published, ready or scheduled article must go through re-approval.
  return status === 'draft' ? 'draft' : 'pending_review';
}

export type WriteTab = 'write' | 'stories' | 'archive' | 'seeder' | 'bookmarks';
export type ArchiveFilter = 'all' | 'pending_review' | 'ready_to_publish' | 'draft' | 'published';

interface WritePageProps {
  lang: Lang;
  initialTab?: WriteTab;
  initialArchiveFilter?: ArchiveFilter;
  onRouteTabChange?: (tab: WriteTab, filter?: ArchiveFilter) => void;
  onLangChange: (lang: Lang) => void;
  onBackHome: () => void;
  onOpenCivicTools: () => void;
  onOpenSubmit: (hash?: string) => void;
  onOpenCategory: (slug: CategorySlug) => void;
  onOpenInfo: (slug: InfoPageSlug) => void;
  onOpenArticle: (slug: string) => void;
  onOpenLogin: () => void;
}

function WriteStudio({
  lang,
  initialTab = 'write',
  initialArchiveFilter = 'all',
  onRouteTabChange,
  onBackHome,
  onOpenArticle,
  onOpenLogin,
}: Pick<
  WritePageProps,
  'lang' | 'initialTab' | 'initialArchiveFilter' | 'onRouteTabChange' | 'onBackHome' | 'onOpenArticle' | 'onOpenLogin'
>) {
  const { isLoaded, isSignedIn, user } = useUser();
  const { getToken } = useAuth();

  const [articles, setArticles] = useState<D1ArticleRow[]>([]);
  const [loadingList, setLoadingList] = useState(false);

  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [customSlug, setCustomSlug] = useState('');
  const [originalAuthorName, setOriginalAuthorName] = useState<string>('');
  const [updateAuthor, setUpdateAuthor] = useState(false);
  const [category, setCategory] = useState<CategorySlug>('open-data');
  const [kicker, setKicker] = useState('');
  const [title, setTitle] = useState('');
  const [deck, setDeck] = useState('');
  const [content, setContent] = useState('');
  const [editorLang, setEditorLang] = useState<Lang>('en');
  const [translations, setTranslations] = useState<
    Record<'fil' | 'ceb' | 'ilo', { kicker: string; title: string; deck: string; body: string }>
  >({
    fil: { kicker: '', title: '', deck: '', body: '' },
    ceb: { kicker: '', title: '', deck: '', body: '' },
    ilo: { kicker: '', title: '', deck: '', body: '' },
  });
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoCaption, setPhotoCaption] = useState('');
  const [videoAspect, setVideoAspect] = useState<'' | '16:9' | '9:16'>('');
  const [videoPoster, setVideoPoster] = useState('');
  const [videoDuration, setVideoDuration] = useState('');
  const [videoType, setVideoType] = useState<'featured' | 'explainer'>('featured');
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadingPoster, setUploadingPoster] = useState(false);
  const [watermarkUploads, setWatermarkUploads] = useState(true);
  const [status, setStatus] = useState<ArticleStatus>('pending_review');
  const [publishAtInput, setPublishAtInput] = useState('');
  const [editingOriginalStatus, setEditingOriginalStatus] = useState<ArticleStatus | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [activeReviewNote, setActiveReviewNote] = useState<{ note: string; by: string } | null>(null);
  const [isFeatured, setIsFeatured] = useState(false);
  const [isLongRead, setIsLongRead] = useState(false);
  const [shareToSocials, setShareToSocials] = useState(true);
  const [eventDate, setEventDate] = useState('');
  const [eventLocation, setEventLocation] = useState('');
  const [eventUrl, setEventUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [reviewingSlug, setReviewingSlug] = useState<string | null>(null);
  const [transferringAuthor, setTransferringAuthor] = useState(false);
  const editingSlugRef = useRef(editingSlug);
  editingSlugRef.current = editingSlug;
  const [deletingSlug, setDeletingSlug] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<
    | { type: 'publish' }
    | { type: 'delete'; slug: string; title: string }
    | { type: 'review'; action: ReviewAction; slug: string; title: string }
    | null
  >(null);
  const [modalReviewNote, setModalReviewNote] = useState('');
  const [modalPublishAt, setModalPublishAt] = useState('');
  const [acknowledgeOpenComments, setAcknowledgeOpenComments] = useState(false);
  const [commentsSlug, setCommentsSlug] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadNote, setUploadNote] = useState<string | null>(null);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [mediaTarget, setMediaTarget] = useState<'cover' | 'inline'>('cover');
  const [showInlineImageModal, setShowInlineImageModal] = useState(false);
  const [inlineImageUrl, setInlineImageUrl] = useState('');
  const [activeTab, setActiveTab] = useState<WriteTab>(initialTab);
  const [bodyTab, setBodyTab] = useState<'write' | 'preview'>('write');
  const [archiveCategory, setArchiveCategory] = useState<string>('all');
  const [archiveStatus, setArchiveStatus] = useState<ArchiveFilter>(initialArchiveFilter);
  const [showFrontPageModal, setShowFrontPageModal] = useState(false);
  const [dataBuilderMode, setDataBuilderMode] = useState<BuilderMode | null>(null);
  const [showBulletMenu, setShowBulletMenu] = useState(false);
  const [showNumberedMenu, setShowNumberedMenu] = useState(false);
  const bulletMenuRef = useRef<HTMLDivElement>(null);
  const numberedMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showBulletMenu && !showNumberedMenu) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (bulletMenuRef.current && !bulletMenuRef.current.contains(target)) {
        setShowBulletMenu(false);
      }
      if (numberedMenuRef.current && !numberedMenuRef.current.contains(target)) {
        setShowNumberedMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showBulletMenu, showNumberedMenu]);

  useEffect(() => {
    setActiveTab(initialTab);
    if (initialArchiveFilter) {
      setArchiveStatus(initialArchiveFilter);
    }
  }, [initialTab, initialArchiveFilter]);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const posterInputRef = useRef<HTMLInputElement>(null);
  const handledEditParamRef = useRef<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; isError: boolean } | null>(null);

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setNotice(null);
    setUploadNote(null);
    setUploadingImage(true);
    try {
      const optimized = await optimizeImageToWebp(file, { watermark: watermarkUploads });
      const token = await getToken();
      const form = new FormData();
      form.set('file', optimized.blob, `cover.${optimized.ext}`);
      form.set('filename', title.trim() || file.name);
      const res = await fetch('/api/upload-image', {
        method: 'POST',
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: form,
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        url?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.url) {
        setNotice({
          text: data.error || (isEn ? 'Failed to upload image.' : 'Hindi nai-upload ang larawan.'),
          isError: true,
        });
        return;
      }
      setPhotoUrl(data.url);
      const outKb = Math.max(1, Math.round(optimized.outputBytes / 1024));
      const origKb = Math.max(1, Math.round(optimized.originalBytes / 1024));
      setUploadNote(
        isEn
          ? `Uploaded ${optimized.ext.toUpperCase()} (${outKb} KB, down from ${origKb} KB)`
          : `Nai-upload ang ${optimized.ext.toUpperCase()} (${outKb} KB mula sa ${origKb} KB)`
      );
    } catch (err) {
      setNotice({
        text: err instanceof Error ? err.message : isEn ? 'Could not process image.' : 'Hindi maproseso ang larawan.',
        isError: true,
      });
    } finally {
      setUploadingImage(false);
    }
  };

  const formatVideoDuration = (seconds: number): string => {
    if (!Number.isFinite(seconds) || seconds <= 0) return '';
    const total = Math.round(seconds);
    const hrs = Math.floor(total / 3600);
    const mins = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    if (hrs > 0) {
      return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return `${mins}:${String(secs).padStart(2, '0')}`;
  };

  const probeVideoMetadata = (
    file: File
  ): Promise<{ isPortrait: boolean; posterBlob: Blob | null; duration: string }> =>
    new Promise((resolve) => {
      const objectUrl = URL.createObjectURL(file);
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.muted = true;
      video.playsInline = true;
      let settled = false;
      const finish = (isPortrait: boolean, posterBlob: Blob | null, duration = '') => {
        if (settled) return;
        settled = true;
        URL.revokeObjectURL(objectUrl);
        resolve({ isPortrait, posterBlob, duration });
      };
      const timer = window.setTimeout(() => finish(false, null, ''), 5000);
      video.onloadedmetadata = () => {
        const isPortrait = video.videoHeight > video.videoWidth;
        const duration = formatVideoDuration(video.duration);
        video.currentTime = Math.min(0.5, Number.isFinite(video.duration) && video.duration > 0 ? video.duration / 4 : 0);
        video.onseeked = () => {
          window.clearTimeout(timer);
          try {
            const canvas = document.createElement('canvas');
            const maxDim = 960;
            const scale = Math.min(1, maxDim / Math.max(video.videoWidth || 1, video.videoHeight || 1));
            canvas.width = Math.max(1, Math.round((video.videoWidth || 720) * scale));
            canvas.height = Math.max(1, Math.round((video.videoHeight || 1280) * scale));
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              finish(isPortrait, null, duration);
              return;
            }
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            canvas.toBlob((blob) => finish(isPortrait, blob, duration), 'image/webp', 0.82);
          } catch {
            finish(isPortrait, null, duration);
          }
        };
      };
      video.onerror = () => {
        window.clearTimeout(timer);
        finish(false, null, '');
      };
      video.src = objectUrl;
    });

  const handleVideoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setNotice(null);
    setUploadNote(null);
    const maxBytes = 100 * 1024 * 1024;
    if (file.size > maxBytes) {
      setNotice({
        text: isEn ? 'Video exceeds the 100 MB upload limit.' : 'Lagpas sa 100 MB ang laki ng video.',
        isError: true,
      });
      return;
    }

    const mime = (file.type || '').toLowerCase();
    const fallbackMime =
      file.name.toLowerCase().endsWith('.webm')
        ? 'video/webm'
        : file.name.toLowerCase().endsWith('.mov')
          ? 'video/quicktime'
          : file.name.toLowerCase().endsWith('.ogg')
            ? 'video/ogg'
            : 'video/mp4';
    const contentType = ['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime'].includes(mime)
      ? mime
      : fallbackMime;

    setUploadingVideo(true);
    try {
      const [{ isPortrait, posterBlob, duration }, token] = await Promise.all([
        probeVideoMetadata(file),
        getToken(),
      ]);

      const res = await fetch('/api/upload-video', {
        method: 'POST',
        headers: {
          'Content-Type': contentType,
          'X-Filename': encodeURIComponent(title.trim() || file.name),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: file,
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        url?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.url) {
        setNotice({
          text: data.error || (isEn ? 'Failed to upload video.' : 'Hindi nai-upload ang video.'),
          isError: true,
        });
        return;
      }

      setPhotoUrl(data.url);
      setVideoAspect(isPortrait ? '9:16' : '16:9');
      if (duration) setVideoDuration(duration);

      let posterUploaded = false;
      if (!videoPoster.trim() && posterBlob) {
        try {
          const posterFile = new File([posterBlob], 'poster.webp', { type: posterBlob.type || 'image/webp' });
          const processedPoster = watermarkUploads
            ? await optimizeImageToWebp(posterFile, { watermark: true })
            : { blob: posterBlob, ext: 'webp' };
          const posterForm = new FormData();
          posterForm.set('file', processedPoster.blob, `poster.${processedPoster.ext}`);
          posterForm.set('filename', `${title.trim() || file.name}-poster`);
          const posterRes = await fetch('/api/upload-image', {
            method: 'POST',
            headers: token ? { Authorization: `Bearer ${token}` } : {},
            body: posterForm,
          });
          const posterData = (await posterRes.json().catch(() => ({}))) as { ok?: boolean; url?: string };
          if (posterRes.ok && posterData.ok && posterData.url) {
            setVideoPoster(posterData.url);
            posterUploaded = true;
          }
        } catch {
          // Optional poster upload failure should not block video upload
        }
      }

      const mb = (file.size / (1024 * 1024)).toFixed(1);
      setUploadNote(
        isEn
          ? `Uploaded ${isPortrait ? '9:16 portrait' : '16:9 widescreen'} video (${mb} MB)${posterUploaded ? ' + poster thumbnail' : ''}.`
          : `Nai-upload ang ${isPortrait ? '9:16 portrait' : '16:9'} video (${mb} MB).`
      );
    } catch (err) {
      setNotice({
        text: err instanceof Error ? err.message : isEn ? 'Failed to upload video.' : 'Hindi nai-upload ang video.',
        isError: true,
      });
    } finally {
      setUploadingVideo(false);
    }
  };

  const handlePosterUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setNotice(null);
    setUploadNote(null);
    setUploadingPoster(true);
    try {
      const optimized = await optimizeImageToWebp(file, { watermark: watermarkUploads });
      const token = await getToken();
      const form = new FormData();
      form.set('file', optimized.blob, `poster.${optimized.ext}`);
      form.set('filename', `${title.trim() || file.name}-poster`);
      const res = await fetch('/api/upload-image', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: form,
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        url?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.url) {
        setNotice({
          text: data.error || (isEn ? 'Failed to upload thumbnail.' : 'Hindi nai-upload ang thumbnail.'),
          isError: true,
        });
        return;
      }
      setVideoPoster(data.url);
      const outKb = Math.max(1, Math.round(optimized.outputBytes / 1024));
      setUploadNote(
        isEn ? `Uploaded thumbnail (${outKb} KB)` : `Nai-upload ang thumbnail (${outKb} KB)`
      );
    } catch (err) {
      setNotice({
        text: err instanceof Error ? err.message : isEn ? 'Could not process thumbnail.' : 'Hindi maproseso ang thumbnail.',
        isError: true,
      });
    } finally {
      setUploadingPoster(false);
    }
  };

  const activeKicker = editorLang === 'en' ? kicker : translations[editorLang].kicker;
  const activeTitle = editorLang === 'en' ? title : translations[editorLang].title;
  const activeDeck = editorLang === 'en' ? deck : translations[editorLang].deck;
  const activeContent = editorLang === 'en' ? content : translations[editorLang].body;

  const setActiveKicker = (val: string) => {
    if (editorLang === 'en') setKicker(val);
    else setTranslations((prev) => ({ ...prev, [editorLang]: { ...prev[editorLang], kicker: val } }));
  };
  const setActiveTitle = (val: string) => {
    if (editorLang === 'en') setTitle(val);
    else setTranslations((prev) => ({ ...prev, [editorLang]: { ...prev[editorLang], title: val } }));
  };
  const setActiveDeck = (val: string) => {
    if (editorLang === 'en') setDeck(val);
    else setTranslations((prev) => ({ ...prev, [editorLang]: { ...prev[editorLang], deck: val } }));
  };
  const setActiveContent = (val: string | ((prev: string) => string)) => {
    if (editorLang === 'en') {
      setContent(val);
    } else {
      setTranslations((prev) => {
        const cur = prev[editorLang].body;
        const next = typeof val === 'function' ? val(cur) : val;
        return { ...prev, [editorLang]: { ...prev[editorLang], body: next } };
      });
    }
  };

  const insertFormat = (before: string, after = '', placeholder = '') => {
    const el = bodyRef.current;
    if (!el) {
      setActiveContent((prev) => `${prev}${before}${placeholder}${after}`);
      return;
    }
    const start = el.selectionStart ?? activeContent.length;
    const end = el.selectionEnd ?? activeContent.length;
    const prevScrollTop = el.scrollTop;
    const prevScrollY = window.scrollY;
    const selected = activeContent.slice(start, end) || placeholder;
    const next = activeContent.slice(0, start) + before + selected + after + activeContent.slice(end);
    setActiveContent(next);
    window.requestAnimationFrame(() => {
      const cursor = start + before.length + selected.length;
      el.setSelectionRange(cursor, cursor);
      el.focus({ preventScroll: true });
      el.scrollTop = prevScrollTop;
      if (window.scrollY !== prevScrollY) {
        window.scrollTo(window.scrollX, prevScrollY);
      }
    });
  };

  const isEn = lang === 'en';
  const role = String((user?.publicMetadata as { role?: string } | undefined)?.role || '').toLowerCase();
  const canReview = role === 'admin' || role === 'editor';
  const isReviewer = role === 'reviewer';
  const canModerate = canReview || isReviewer;
  const canCreateOrEdit = canReview || role === 'writer';
  const isAllowed = canCreateOrEdit || isReviewer;
  const commentsArticle = commentsSlug ? articles.find((a) => a.slug === commentsSlug) ?? null : null;
  const editingOpenComments = Number(articles.find((a) => a.slug === editingSlug)?.open_comments ?? 0);
  const confirmOpenComments =
    confirmAction?.type === 'review'
      ? Number(articles.find((a) => a.slug === confirmAction.slug)?.open_comments ?? 0)
      : 0;
  const reviewNeedsComments =
    confirmAction?.type === 'review' &&
    confirmAction.action !== 'request_changes' &&
    confirmAction.action !== 'unschedule';
  const confirmBlocked =
    (reviewNeedsComments && confirmOpenComments > 0 && !acknowledgeOpenComments) ||
    (confirmAction?.type === 'review' && confirmAction.action === 'schedule' && !isFutureInput(modalPublishAt));
  const editingScheduledFor = articles.find((a) => a.slug === editingSlug)?.publish_at || '';
  const isScheduling = canReview && status === 'ready_to_publish';

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (isReviewer && activeTab === 'write') {
      setActiveTab('archive');
    }
  }, [isReviewer, activeTab]);

  useEffect(() => {
    if (!editingSlug && canReview) {
      setStatus((prev) => (prev === 'pending_review' ? 'published' : prev));
    }
  }, [canReview, editingSlug]);

  const loadArticles = useCallback(async () => {
    if (!isSignedIn || !isAllowed) return;
    setLoadingList(true);
    try {
      const token = await getToken();
      const res = await fetch('/api/articles?all=1', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const data = (await res.json()) as { articles?: D1ArticleRow[] };
        setArticles(data.articles ?? []);
        return data.articles ?? [];
      }
    } catch {
      // ignore on plain Vite dev
    } finally {
      setLoadingList(false);
    }
  }, [getToken, isAllowed, isSignedIn]);

  const handleAuthorTransferred = useCallback((slug: string, authorName: string) => {
    if (editingSlugRef.current === slug) {
      setOriginalAuthorName(authorName);
      setUpdateAuthor(false);
    }
    clearCachedD1Articles();
    void loadArticles();
  }, [loadArticles]);

  useEffect(() => {
    loadArticles();
  }, [loadArticles]);

  const resetForm = () => {
    setEditingSlug(null);
    setEditingOriginalStatus(null);
    setCustomSlug('');
    setOriginalAuthorName('');
    setUpdateAuthor(false);
    setCategory('open-data');
    setKicker('');
    setTitle('');
    setDeck('');
    setContent('');
    setEditorLang('en');
    setTranslations({
      fil: { kicker: '', title: '', deck: '', body: '' },
      ceb: { kicker: '', title: '', deck: '', body: '' },
      ilo: { kicker: '', title: '', deck: '', body: '' },
    });
    setPhotoUrl('');
    setPhotoCaption('');
    setVideoAspect('');
    setVideoPoster('');
    setVideoDuration('');
    setVideoType('featured');
    setStatus(canReview ? 'published' : 'pending_review');
    setPublishAtInput('');
    setReviewNote('');
    setActiveReviewNote(null);
    setIsFeatured(false);
    setIsLongRead(false);
    setShareToSocials(true);
    setEventDate('');
    setEventLocation('');
    setEventUrl('');
    setNotice(null);
    setActiveTab('write');
    onRouteTabChange?.('write');
  };

  const handleSelectArticle = useCallback((art: D1ArticleRow) => {
    setEditingSlug(art.slug);
    setCustomSlug(art.slug);
    setEditingOriginalStatus(art.status);
    setOriginalAuthorName(art.author_name || '');
    setUpdateAuthor(false);
    setCategory(art.category);
    setKicker(art.kicker_en);
    setTitle(art.title_en);
    setDeck(art.deck_en);
    setContent(art.body_en);
    const extra = parseArticleTranslations(art.translations_json);
    setEditorLang('en');
    setTranslations({
      fil: {
        kicker: art.kicker_fil && art.kicker_fil !== art.kicker_en ? art.kicker_fil : '',
        title: art.title_fil && art.title_fil !== art.title_en ? art.title_fil : '',
        deck: art.deck_fil && art.deck_fil !== art.deck_en ? art.deck_fil : '',
        body: art.body_fil && art.body_fil !== art.body_en ? art.body_fil : '',
      },
      ceb: {
        kicker: extra.ceb?.kicker || '',
        title: extra.ceb?.title || '',
        deck: extra.ceb?.deck || '',
        body: extra.ceb?.body || '',
      },
      ilo: {
        kicker: extra.ilo?.kicker || '',
        title: extra.ilo?.title || '',
        deck: extra.ilo?.deck || '',
        body: extra.ilo?.body || '',
      },
    });
    setPhotoUrl(art.photo_url || '');
    setPhotoCaption(art.photo_caption || '');
    setVideoAspect(art.video_aspect === '9:16' || art.video_aspect === '16:9' ? art.video_aspect : '');
    setVideoPoster(art.video_poster || '');
    setVideoDuration(art.video_duration || '');
    setVideoType(art.video_type === 'explainer' ? 'explainer' : 'featured');
    setStatus(formStatus(art.status, art.publish_at, canReview));
    setPublishAtInput(art.publish_at ? toManilaInput(art.publish_at) : '');
    setReviewNote(art.review_note || '');
    setActiveReviewNote(
      art.review_note
        ? { note: art.review_note, by: art.reviewed_by || (isEn ? 'Editor' : 'Editor') }
        : null
    );
    setIsFeatured(Boolean(art.is_featured));
    setIsLongRead(Boolean(art.is_long_read));
    setShareToSocials(true);
    setEventDate(art.event_date || '');
    setEventLocation(art.event_location || '');
    setEventUrl(art.event_url || '');
    setNotice(null);
    setActiveTab('write');
    onRouteTabChange?.('write');
    window.scrollTo({ top: 0 });
  }, [canReview, isEn, onRouteTabChange]);

  /** Story board: a draft may have been created a moment ago, so reload the list before opening it. */
  const handleOpenStoryDraft = async (slug: string) => {
    const match = (await loadArticles())?.find((a) => a.slug === slug);
    if (match) {
      handleSelectArticle(match);
      return true;
    }
    return false;
  };

  useEffect(() => {
    const editParam = new URLSearchParams(window.location.search).get('edit');
    if (!editParam || articles.length === 0) return;
    if (handledEditParamRef.current === editParam) return;
    const match = articles.find((a) => a.slug === editParam);
    handledEditParamRef.current = editParam;
    if (match) {
      handleSelectArticle(match);
    } else {
      setNotice({
        text: isEn
          ? `Could not find article "${editParam}" to edit.`
          : `Hindi nahanap ang artikulong "${editParam}" para i-edit.`,
        isError: true,
      });
    }
  }, [articles, handleSelectArticle, isEn]);

  useEffect(() => {
    setAcknowledgeOpenComments(false);
    if (confirmAction) setNotice(null);
  }, [confirmAction]);

  useEffect(() => {
    if (!confirmAction) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving && !deletingSlug) {
        setConfirmAction(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmAction, saving, deletingSlug]);

  const currentAuthorName =
    [user?.firstName, user?.lastName].filter(Boolean).join(' ') ||
    user?.primaryEmailAddress?.emailAddress ||
    'CivicTech Journal Newsroom';

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    if (transferringAuthor) return;
    setNotice(null);
    setConfirmAction({ type: 'publish' });
  };

  const executeSave = async () => {
    if (transferringAuthor) return;
    setNotice(null);
    setSaving(true);
    try {
      const token = await getToken();
      const authorBio = String(
        (user?.unsafeMetadata as { bio?: string } | undefined)?.bio || ''
      ).trim();

      const method = editingSlug ? 'PATCH' : 'POST';
      const res = await fetch('/api/articles', {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          slug: editingSlug ?? (customSlug.trim() || undefined),
          ...(editingSlug ? { newSlug: customSlug.trim() || editingSlug } : {}),
          category,
          kicker,
          title,
          deck,
          content,
          translations,
          updateAuthor: editingSlug ? updateAuthor : true,
          authorName: currentAuthorName,
          authorBio,
          photoUrl,
          photoCaption,
          videoAspect: category === 'videos' ? videoAspect : '',
          videoPoster: category === 'videos' ? videoPoster : '',
          videoDuration: category === 'videos' ? videoDuration : '',
          videoType: category === 'videos' ? videoType : '',
          status,
          ...(isScheduling ? { publishAt: fromManilaInput(publishAtInput) } : {}),
          ...(canReview && editingSlug && status === 'draft' ? { reviewNote } : {}),
          isFeatured: canReview ? isFeatured : false,
          isLongRead: canReview ? isLongRead : false,
          shareToSocials: canReview ? shareToSocials : true,
          eventDate: category === 'events' ? eventDate : '',
          eventLocation: category === 'events' ? eventLocation : '',
          eventUrl: category === 'events' ? eventUrl : '',
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        slug?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setNotice({
          text:
            data.error ||
            (isEn ? 'Could not save article.' : 'Hindi ma-save ang artikulo.'),
          isError: true,
        });
        return;
      }

      setNotice({
        text:
          status === 'pending_review'
            ? isEn
              ? 'Submitted for editorial review.'
              : 'Isinumite para sa review ng editor.'
            : status === 'draft'
              ? isEn
                ? 'Draft saved successfully.'
                : 'Matagumpay na na-save ang draft.'
              : isScheduling
                ? isEn
                  ? `Saved. Goes live ${formatManilaTime(fromManilaInput(publishAtInput), lang)}, Philippine time.`
                  : `Na-save. Lalabas sa ${formatManilaTime(fromManilaInput(publishAtInput), lang)}, oras sa Pilipinas.`
              : editingSlug
                ? isEn
                  ? 'Article updated and published.'
                  : 'Matagumpay na na-update at nai-publish.'
                : isEn
                  ? 'Article published successfully!'
                  : 'Matagumpay na nai-publish ang artikulo!',
        isError: false,
      });
      if (status !== 'draft') {
        setActiveReviewNote(null);
      }
      if (editingSlug && data.slug) {
        setEditingSlug(data.slug);
        setCustomSlug(data.slug);
        const currentUrl = new URL(window.location.href);
        if (currentUrl.searchParams.has('edit') && currentUrl.searchParams.get('edit') !== data.slug) {
          currentUrl.searchParams.set('edit', data.slug);
          window.history.replaceState(null, '', currentUrl.toString());
        }
      }
      clearCachedD1Articles();
      await loadArticles();
      if (!editingSlug) {
        resetForm();
      }
      setConfirmAction(null);
    } catch {
      setNotice({
        text: isEn ? 'Network error saving article.' : 'May error sa pag-save ng artikulo.',
        isError: true,
      });
    } finally {
      setSaving(false);
    }
  };

  const executeReviewAction = async (
    slug: string,
    action: ReviewAction,
    note: string
  ) => {
    setNotice(null);
    setReviewingSlug(slug);
    try {
      const token = await getToken();
      const res = await fetch('/api/articles', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          slug,
          reviewAction: action,
          ...(action === 'request_changes' || (action === 'mark_ready' && note.trim())
            ? { reviewNote: note }
            : {}),
          ...(action === 'schedule' ? { publishAt: fromManilaInput(modalPublishAt) } : {}),
          ...(action !== 'request_changes' && acknowledgeOpenComments ? { acknowledgeOpenComments: true } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setNotice({
          text: data.error || (isEn ? 'Could not update review status.' : 'Hindi ma-update ang review.'),
          isError: true,
        });
        return;
      }
      setNotice({
        text:
          action === 'approve'
            ? isEn
              ? 'Article approved and published.'
              : 'Naaprubahan at nai-publish ang artikulo.'
            : action === 'schedule'
              ? isEn
                ? `Scheduled for ${formatManilaTime(fromManilaInput(modalPublishAt), lang)}, Philippine time.`
                : `Naka-iskedyul sa ${formatManilaTime(fromManilaInput(modalPublishAt), lang)}, oras sa Pilipinas.`
            : action === 'unschedule'
              ? isEn
                ? 'Schedule cancelled. The article is still ready to publish.'
                : 'Kinansela ang iskedyul. Handa pa ring i-publish ang artikulo.'
            : action === 'mark_ready'
              ? isEn
                ? 'Tagged as ready to publish.'
                : 'Minarkahan bilang handa nang i-publish.'
              : isEn
                ? 'Article returned to draft with revision notes.'
                : 'Ibinalik sa draft ang artikulo.',
        isError: false,
      });
      clearCachedD1Articles();
      await loadArticles();
      if (editingSlug === slug) {
        const nextStatus: ArticleStatus =
          action === 'approve' ? 'published' : action === 'request_changes' ? 'draft' : 'ready_to_publish';
        const scheduledInput = action === 'schedule' ? modalPublishAt : '';
        setStatus(formStatus(nextStatus, scheduledInput, canReview));
        setPublishAtInput(scheduledInput);
        setEditingOriginalStatus(nextStatus);
      }
      setModalReviewNote('');
      setConfirmAction(null);
    } catch {
      setNotice({
        text: isEn ? 'Network error updating review status.' : 'May error sa pag-update ng review.',
        isError: true,
      });
    } finally {
      setReviewingSlug(null);
    }
  };

  const executeDelete = async (slug: string) => {
    setNotice(null);
    setDeletingSlug(slug);
    try {
      const token = await getToken();
      const res = await fetch(`/api/articles?slug=${encodeURIComponent(slug)}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setNotice({
          text: data.error || (isEn ? 'Could not delete article.' : 'Hindi matanggal ang artikulo.'),
          isError: true,
        });
        return;
      }
      if (editingSlug === slug) resetForm();
      clearCachedD1Articles();
      await loadArticles();
      setConfirmAction(null);
    } catch {
      setNotice({
        text: isEn ? 'Network error deleting article.' : 'May error sa pagtanggal.',
        isError: true,
      });
    } finally {
      setDeletingSlug(null);
    }
  };

  if (!isLoaded) {
    return (
      <p style={{ textAlign: 'center', fontSize: 15, color: '#555', padding: '40px 0' }}>
        {isEn ? 'Loading studio…' : 'Nilo-load ang studio…'}
      </p>
    );
  }

  if (!isSignedIn) {
    return (
      <div style={{ maxWidth: 460, margin: '0 auto', textAlign: 'center', padding: '24px 0' }}>
        <h1 style={{ fontFamily: 'var(--font-sans)', fontSize: 32, fontWeight: 600 }}>
          {isEn ? 'Sign in to access Newsroom Studio' : 'Mag-sign in para sa Newsroom Studio'}
        </h1>
        <button
          type="button"
          onClick={onOpenLogin}
          style={{
            minHeight: 44,
            padding: '0 22px',
            border: 'none',
            background: ACCENT,
            color: '#fff',
            fontWeight: 600,
            fontSize: 14,
            cursor: 'pointer',
          }}
        >
          {isEn ? 'Login / Sign up' : 'Mag-login'}
        </button>
      </div>
    );
  }

  if (!isAllowed) {
    return (
      <div style={{ maxWidth: 520, margin: '0 auto', textAlign: 'center', padding: '24px 0' }}>
        <p
          style={{
            margin: '0 0 8px',
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            color: '#C62828',
          }}
        >
          {isEn ? 'Access restricted' : 'Limitado ang access'}
        </p>
        <h1 style={{ margin: '0 0 12px', fontFamily: 'var(--font-sans)', fontSize: 30, fontWeight: 600 }}>
          {isEn ? 'Writer, Editor, or Admin role required' : 'Kailangan ng Writer, Editor, o Admin role'}
        </h1>
        <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55, color: '#555' }}>
          {isEn
            ? 'Ask a BetterGov.ph administrator to set { "role": "writer" }, { "role": "editor" }, or { "role": "admin" } on your Clerk account.'
            : 'Magtanong sa BetterGov.ph admin upang mabigyan ka ng writer, editor, o admin role.'}
        </p>
      </div>
    );
  }

  const labelStyle = {
    display: 'block',
    marginBottom: 6,
    fontSize: 12,
    fontWeight: 600,
    letterSpacing: '0.06em',
    textTransform: 'uppercase' as const,
    color: '#222',
  };

  const inputStyle = {
    width: '100%',
    minHeight: 44,
    padding: '10px 12px',
    border: '1px solid #D4D4D4',
    fontFamily: 'inherit',
    fontSize: 15,
    color: '#111',
    background: '#fff',
    boxSizing: 'border-box' as const,
  };

  return (
    <div>
      <div
        style={{
          paddingBottom: 24,
          borderBottom: '1px solid #E5E5E5',
          marginBottom: 28,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          gap: 16,
        }}
      >
        <div>
          <p
            style={{
              margin: '0 0 8px',
              fontSize: 11,
              fontWeight: 600,
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              color: ACCENT,
            }}
          >
            Newsroom Studio · Role: {role}
          </p>
          <h1
            className="directory-title"
            style={{
              margin: 0,
              fontFamily: 'var(--font-sans)',
              fontSize: 35,
              fontWeight: 600,
              lineHeight: 1.1,
            }}
          >
            {activeTab === 'stories'
              ? 'Story board'
              : isReviewer
              ? isEn
                ? 'Editorial Review Queue'
                : 'Pila ng Pagre-review'
              : editingSlug
                ? isEn
                  ? 'Edit article'
                  : 'I-edit ang artikulo'
                : isEn
                  ? 'Write an article'
                  : 'Sumulat ng artikulo'}
          </h1>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          {canCreateOrEdit && editingSlug && (
            <button
              type="button"
              disabled={transferringAuthor}
              onClick={resetForm}
              style={{
                minHeight: 40,
                padding: '0 16px',
                border: '1px solid #111',
                background: '#fff',
                color: '#111',
                fontWeight: 600,
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              + {isEn ? 'New article' : 'Bagong artikulo'}
            </button>
          )}
          {isAllowed && (
            <div
              className="write-tabs"
              role="tablist"
              aria-label={isEn ? 'Newsroom mode' : 'Mode ng Newsroom'}
            >
            {canCreateOrEdit && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'write'}
                onClick={() => {
                  setActiveTab('write');
                  onRouteTabChange?.('write');
                }}
                style={{
                  minHeight: 40,
                  padding: '0 18px',
                  border: 'none',
                  background: activeTab === 'write' ? ACCENT : '#fff',
                  color: activeTab === 'write' ? '#fff' : '#111',
                  fontFamily: 'inherit',
                  fontSize: 13,
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                }}
              >
                {editingSlug
                  ? isEn
                    ? 'Editor'
                    : 'Editor'
                  : isEn
                    ? 'Write'
                    : 'Sumulat'}
              </button>
            )}
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'stories'}
              disabled={transferringAuthor}
              onClick={() => {
                setActiveTab('stories');
                onRouteTabChange?.('stories');
              }}
              style={{
                minHeight: 40,
                padding: '0 18px',
                border: 'none',
                borderLeft: canCreateOrEdit ? '1px solid #111' : 'none',
                background: activeTab === 'stories' ? ACCENT : '#fff',
                color: activeTab === 'stories' ? '#fff' : '#111',
                fontFamily: 'inherit',
                fontSize: 13,
                fontWeight: 600,
                whiteSpace: 'nowrap',
                cursor: 'pointer',
              }}
            >
              {isEn ? 'Stories' : 'Mga istorya'}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'archive'}
              disabled={transferringAuthor}
              onClick={() => {
                setActiveTab('archive');
                onRouteTabChange?.('archive', archiveStatus);
              }}
              style={{
                minHeight: 40,
                padding: '0 18px',
                border: 'none',
                borderLeft: '1px solid #111',
                background: activeTab === 'archive' ? ACCENT : '#fff',
                color: activeTab === 'archive' ? '#fff' : '#111',
                fontFamily: 'inherit',
                fontSize: 13,
                fontWeight: 600,
                whiteSpace: 'nowrap',
                cursor: 'pointer',
              }}
            >
              {isEn ? `Archive (${articles.length})` : `Arkibo (${articles.length})`}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'seeder'}
              disabled={transferringAuthor}
              onClick={() => {
                setActiveTab('seeder');
                onRouteTabChange?.('seeder');
              }}
              style={{
                minHeight: 40,
                padding: '0 18px',
                border: 'none',
                borderLeft: '1px solid #111',
                background: activeTab === 'seeder' ? ACCENT : '#fff',
                color: activeTab === 'seeder' ? '#fff' : '#111',
                fontFamily: 'inherit',
                fontSize: 13,
                fontWeight: 600,
                whiteSpace: 'nowrap',
                cursor: 'pointer',
              }}
            >
              Seeder
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'bookmarks'}
              disabled={transferringAuthor}
              onClick={() => {
                setActiveTab('bookmarks');
                onRouteTabChange?.('bookmarks');
              }}
              style={{
                minHeight: 40,
                padding: '0 18px',
                border: 'none',
                borderLeft: '1px solid #111',
                background: activeTab === 'bookmarks' ? ACCENT : '#fff',
                color: activeTab === 'bookmarks' ? '#fff' : '#111',
                fontFamily: 'inherit',
                fontSize: 13,
                fontWeight: 600,
                whiteSpace: 'nowrap',
                cursor: 'pointer',
              }}
            >
              Bookmarks
            </button>
          </div>
          )}
        </div>
      </div>

      {canCreateOrEdit && activeTab === 'write' ? (
        <form
          onSubmit={handleSave}
          style={{
            maxWidth: 1280,
            margin: '0 auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 18,
          }}
        >
          {activeReviewNote && (
            <div
              role="status"
              style={{
                padding: '14px 16px',
                border: '1px solid #F59E0B',
                borderLeft: '4px solid #B45309',
                background: '#FFFBEB',
                color: '#78350F',
                fontSize: 13,
                lineHeight: 1.5,
              }}
            >
              <strong style={{ display: 'block', marginBottom: 4, color: '#92400E' }}>
                {isEn
                  ? `Revision requested by ${activeReviewNote.by}`
                  : `Hiniling na pagbabago mula kay ${activeReviewNote.by}`}
              </strong>
              <span>{activeReviewNote.note}</span>
            </div>
          )}

          {editingOpenComments > 0 && editingSlug && (
            <div
              role="status"
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                padding: '12px 16px',
                border: '1px solid #F59E0B',
                borderLeft: '4px solid #B45309',
                background: '#FFFBEB',
                color: '#78350F',
                fontSize: 13,
                lineHeight: 1.5,
              }}
            >
              <span>
                {isEn
                  ? `${editingOpenComments} open review comment${editingOpenComments === 1 ? '' : 's'} on this article.`
                  : `${editingOpenComments} bukas na komento sa artikulong ito.`}
              </span>
              <button
                type="button"
                onClick={() => setCommentsSlug(editingSlug)}
                style={{
                  minHeight: 32,
                  padding: '0 12px',
                  border: '1px solid #B45309',
                  background: '#fff',
                  color: '#92400E',
                  fontWeight: 600,
                  fontSize: 12,
                  cursor: 'pointer',
                }}
              >
                {isEn ? 'View comments' : 'Tingnan ang mga komento'}
              </button>
            </div>
          )}

          {!canReview && editingSlug && editingScheduledFor && (
            <div
              role="note"
              style={{
                padding: '12px 16px',
                border: '1px solid #F59E0B',
                borderLeft: '4px solid #B45309',
                background: '#FFFBEB',
                color: '#78350F',
                fontSize: 13,
                lineHeight: 1.5,
              }}
            >
              {isEn
                ? `This article is scheduled for ${formatManilaTime(editingScheduledFor, lang)}, Philippine time. Saving changes cancels the schedule until an editor or admin approves it again.`
                : `Naka-iskedyul ito sa ${formatManilaTime(editingScheduledFor, lang)}, oras sa Pilipinas. Kapag nag-save ka, makakansela ang iskedyul hanggang maaprubahan ulit ng editor o admin.`}
            </div>
          )}
          {!canReview && editingSlug && editingOriginalStatus === 'published' && (
            <div
              role="note"
              style={{
                padding: '12px 16px',
                border: '1px solid #C7D7F5',
                borderLeft: `4px solid ${ACCENT}`,
                background: '#F4F7FC',
                color: '#1E3A8A',
                fontSize: 13,
                lineHeight: 1.5,
              }}
            >
              {isEn
                ? 'Editing a published article moves it into the editorial review queue until an editor or admin approves your changes.'
                : 'Ang pag-edit sa nai-publish nang artikulo ay dadaan muna sa review ng editor o admin bago muling ma-publish.'}
            </div>
          )}
          <div className="write-two-col">
            <div>
              <label htmlFor="write-category" style={labelStyle}>
                {isEn ? 'Category' : 'Kategorya'}
              </label>
              <select
                id="write-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as CategorySlug)}
                style={inputStyle}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.label[lang]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="write-status" style={labelStyle}>
                {isEn ? 'Status' : 'Katayuan'}
              </label>
              <select
                id="write-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ArticleStatus)}
                style={inputStyle}
              >
                {canReview && (
                  <option value="published">{isEn ? 'Published' : 'Nai-publish'}</option>
                )}
                {canReview && !(editingSlug && editingOriginalStatus === 'published') && (
                  <option value="ready_to_publish">
                    {isEn ? 'Schedule for later' : 'I-iskedyul'}
                  </option>
                )}
                <option value="pending_review">
                  {canReview
                    ? isEn
                      ? 'Pending review'
                      : 'Naghihintay ng review'
                    : isEn
                      ? 'Submit for editorial review'
                      : 'Isumite para sa review'}
                </option>
                <option value="draft">{isEn ? 'Draft' : 'Draft'}</option>
              </select>
            </div>
          </div>

          {isScheduling && (
            <PublishTimeField
              id="write-publish-at"
              lang={lang}
              value={publishAtInput}
              onChange={setPublishAtInput}
              labelStyle={labelStyle}
              inputStyle={inputStyle}
            />
          )}

          <div className="write-two-col">
            <div>
              <label htmlFor="write-slug" style={labelStyle}>
                {editingSlug
                  ? 'URL Slug'
                  : isEn
                    ? 'URL Slug (optional)'
                    : 'URL Slug (opsyonal)'}
              </label>
              <input
                id="write-slug"
                type="text"
                value={customSlug}
                onChange={(e) => setCustomSlug(e.target.value)}
                placeholder={
                  isEn
                    ? 'e.g. 2027-national-budget-cuts (leave blank to auto-generate)'
                    : 'hal. 2027-national-budget-cuts (iwanang blangko para awtomatikong gawin)'
                }
                style={inputStyle}
              />
              {(() => {
                const previewSlug =
                  (customSlug.trim() || (editingSlug ? editingSlug : title.trim()) || 'your-article-slug')
                    .normalize('NFKD')
                    .replace(/[\u0300-\u036f]/g, '')
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '-')
                    .replace(/^-+|-+$/g, '')
                    .slice(0, 72) || 'story';
                return (
                  <p style={{ margin: '5px 0 0', fontSize: 12, color: '#666', wordBreak: 'break-all' }}>
                    {isEn ? 'Preview:' : 'Silip:'}{' '}
                    <code>/article/{previewSlug}</code>
                    {editingSlug && previewSlug !== editingSlug && (
                      <span style={{ display: 'block', marginTop: 3, color: '#0A44BD' }}>
                        {isEn
                          ? `Saving will redirect /article/${editingSlug} → /article/${previewSlug} (301).`
                          : `Kapag na-save, ire-redirect ang /article/${editingSlug} → /article/${previewSlug} (301).`}
                      </span>
                    )}
                  </p>
                );
              })()}
            </div>

            <div>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  marginBottom: 6,
                }}
              >
                <label htmlFor="write-photo" style={{ ...labelStyle, marginBottom: 0 }}>
                  {category === 'videos'
                    ? isEn
                      ? 'Direct video URL'
                      : 'Direktang URL ng video'
                    : isEn
                      ? 'Cover photo URL'
                      : 'URL ng larawan'}
                </label>
                {category !== 'videos' && (
                  <label
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      fontSize: 12,
                      color: '#444',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={watermarkUploads}
                      onChange={(e) => setWatermarkUploads(e.target.checked)}
                    />
                    {isEn ? 'Watermark logo (75%)' : 'Watermark (75%)'}
                  </label>
                )}
              </div>
              <div className="write-photo-row">
                <input
                  id="write-photo"
                  type="text"
                  inputMode="url"
                  pattern={String.raw`(?:https?:\/\/[^\s\\]+|\/(?!\/)[^\s\\]*)`}
                  title={isEn ? 'Use an http:// or https:// URL, or a site path starting with /.' : 'Gumamit ng http:// o https:// URL, o path na nagsisimula sa /.'}
                  value={photoUrl}
                  onChange={(e) => setPhotoUrl(e.target.value)}
                  placeholder={
                    category === 'videos'
                      ? '/media/videos/clip.mp4 or https://youtube.com/shorts/...'
                      : '/media/images/photo.webp or https://example.com/photo.jpg'
                  }
                  style={{ ...inputStyle, flex: 1, minWidth: 0 }}
                />
                {category === 'videos' && (
                  <>
                    <input
                      ref={videoInputRef}
                      type="file"
                      accept="video/mp4,video/webm,video/ogg,video/quicktime"
                      onChange={handleVideoUpload}
                      style={{ display: 'none' }}
                    />
                    <button
                      type="button"
                      disabled={uploadingVideo}
                      onClick={() => videoInputRef.current?.click()}
                      style={{
                        flex: 'none',
                        padding: '0 14px',
                        minHeight: 42,
                        border: `1px solid ${ACCENT}`,
                        background: uploadingVideo ? '#E8EEF8' : '#fff',
                        color: ACCENT,
                        fontFamily: 'inherit',
                        fontSize: 13,
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        cursor: uploadingVideo ? 'wait' : 'pointer',
                      }}
                    >
                      {uploadingVideo
                        ? isEn
                          ? 'Uploading…'
                          : 'Ina-upload…'
                        : isEn
                          ? 'Upload video'
                          : 'Mag-upload ng video'}
                    </button>
                  </>
                )}
                {category !== 'videos' && (
                  <>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      style={{ display: 'none' }}
                    />
                    <button
                      type="button"
                      disabled={uploadingImage}
                      onClick={() => fileInputRef.current?.click()}
                      style={{
                        flex: 'none',
                        padding: '0 14px',
                        minHeight: 42,
                        border: `1px solid ${ACCENT}`,
                        background: uploadingImage ? '#E8EEF8' : '#fff',
                        color: ACCENT,
                        fontFamily: 'inherit',
                        fontSize: 13,
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        cursor: uploadingImage ? 'wait' : 'pointer',
                      }}
                    >
                      {uploadingImage
                        ? isEn
                          ? 'Uploading…'
                          : 'Ina-upload…'
                        : isEn
                          ? 'Upload'
                          : 'Mag-upload'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMediaTarget('cover');
                        setMediaOpen(true);
                      }}
                      style={{
                        flex: 'none',
                        padding: '0 14px',
                        minHeight: 42,
                        border: '1px solid #111',
                        background: '#fff',
                        color: '#111',
                        fontFamily: 'inherit',
                        fontSize: 13,
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        cursor: 'pointer',
                      }}
                    >
                      {isEn ? 'Library' : 'Library'}
                    </button>
                  </>
                )}
              </div>
              {uploadNote && (
                <p style={{ margin: '6px 0 0', fontSize: 12, color: ACCENT, fontWeight: 500 }}>
                  {uploadNote}
                </p>
              )}
            </div>
          </div>

          {category === 'videos' ? (
            <div>
              <label htmlFor="write-video-poster" style={labelStyle}>
                {isEn ? 'Thumbnail URL (optional)' : 'URL ng thumbnail (opsyonal)'}
              </label>
              <div className="write-photo-row">
                <input
                  id="write-video-poster"
                  type="text"
                  value={videoPoster}
                  onChange={(e) => setVideoPoster(e.target.value)}
                  placeholder="/media/images/poster.webp"
                  style={{ ...inputStyle, flex: 1, minWidth: 0 }}
                />
                <input
                  id="write-video-duration"
                  type="text"
                  value={videoDuration}
                  onChange={(e) => setVideoDuration(e.target.value)}
                  placeholder={isEn ? 'Duration (e.g. 1:06)' : 'Haba (hal. 1:06)'}
                  aria-label={isEn ? 'Video duration' : 'Haba ng video'}
                  style={{ ...inputStyle, width: 130, flex: 'none' }}
                />
                <select
                  id="write-video-type"
                  value={videoType}
                  onChange={(e) => setVideoType(e.target.value === 'explainer' ? 'explainer' : 'featured')}
                  aria-label={isEn ? 'Video type' : 'Uri ng video'}
                  style={{ ...inputStyle, width: 140, flex: 'none' }}
                >
                  <option value="featured">{isEn ? 'Featured' : 'Featured'}</option>
                  <option value="explainer">{isEn ? 'Explainer' : 'Explainer'}</option>
                </select>
                <input
                  ref={posterInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePosterUpload}
                  style={{ display: 'none' }}
                />
                <button
                  type="button"
                  disabled={uploadingPoster}
                  onClick={() => posterInputRef.current?.click()}
                  style={{
                    flex: 'none',
                    padding: '0 14px',
                    minHeight: 42,
                    border: `1px solid ${ACCENT}`,
                    background: uploadingPoster ? '#E8EEF8' : '#fff',
                    color: ACCENT,
                    fontFamily: 'inherit',
                    fontSize: 13,
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                    cursor: uploadingPoster ? 'wait' : 'pointer',
                  }}
                >
                  {uploadingPoster
                    ? isEn
                      ? 'Uploading…'
                      : 'Ina-upload…'
                    : isEn
                      ? 'Upload thumbnail'
                      : 'Mag-upload'}
                </button>
              </div>
            </div>
          ) : (
            <div>
              <label htmlFor="write-photo-caption" style={labelStyle}>
                {isEn ? 'Cover photo caption / credit (optional)' : 'Caption / credit ng larawan (opsyonal)'}
              </label>
              <input
                id="write-photo-caption"
                type="text"
                maxLength={300}
                value={photoCaption}
                onChange={(e) => setPhotoCaption(e.target.value)}
                placeholder={
                  isEn
                    ? 'e.g. Photo: Senate Public Relations / BetterGov.PH'
                    : 'hal. Larawan: Senate Public Relations / BetterGov.PH'
                }
                style={inputStyle}
              />
            </div>
          )}

          {category === 'events' && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))',
                gap: 16,
                padding: 16,
                background: '#F4F6FA',
                border: '1px solid #D9E2F2',
              }}
            >
              <div>
                <label htmlFor="write-event-date" style={labelStyle}>
                  {isEn ? 'Event Date & Time' : 'Petsa at Oras ng Kaganapan'}
                </label>
                <input
                  id="write-event-date"
                  type="text"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  placeholder="Dec 12, 2026 · 2:00 PM PHT"
                  style={inputStyle}
                />
              </div>
              <div>
                <label htmlFor="write-event-location" style={labelStyle}>
                  {isEn ? 'Location / Venue' : 'Lokasyon / Lugar'}
                </label>
                <input
                  id="write-event-location"
                  type="text"
                  value={eventLocation}
                  onChange={(e) => setEventLocation(e.target.value)}
                  placeholder="Makati City / Online (Zoom)"
                  style={inputStyle}
                />
              </div>
              <div>
                <label htmlFor="write-event-url" style={labelStyle}>
                  {isEn ? 'Registration / RSVP URL' : 'URL ng Pagpaparehistro'}
                </label>
                <input
                  id="write-event-url"
                  type="url"
                  value={eventUrl}
                  onChange={(e) => setEventUrl(e.target.value)}
                  placeholder="https://lu.ma/civictech-ph"
                  style={inputStyle}
                />
              </div>
            </div>
          )}

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
              padding: '18px 20px',
              background: '#FAFAFA',
              border: '1px solid #E2E5EC',
              borderTop: `2px solid ${ACCENT}`,
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={labelStyle}>
                {isEn ? 'Article language version' : 'Wika ng artikulo'}
              </span>
              <div
                role="tablist"
                className="volunteers-filter-pills"
                aria-label={isEn ? 'Article language version' : 'Wika ng artikulo'}
                style={{ gap: 6, borderBottom: 'none' }}
              >
                {LANG_OPTIONS.map((opt) => {
                  const active = editorLang === opt.code;
                  const hasContent =
                    opt.code === 'en'
                      ? Boolean(title.trim() || deck.trim() || content.trim())
                      : Boolean(
                          translations[opt.code].title.trim() ||
                            translations[opt.code].deck.trim() ||
                            translations[opt.code].body.trim()
                        );
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setEditorLang(opt.code)}
                      style={{
                        minHeight: 32,
                        padding: '0 12px',
                        border: `1px solid ${active ? ACCENT : '#D4D4D4'}`,
                        background: active ? ACCENT : '#fff',
                        color: active ? '#fff' : '#222',
                        fontFamily: 'inherit',
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {opt.label}
                      {opt.code === 'en' ? ' *' : hasContent ? ' ✓' : ''}
                    </button>
                  );
                })}
              </div>
              {editorLang !== 'en' && (
                <p style={{ margin: 0, fontSize: 12, color: '#555' }}>
                  {isEn
                    ? `Optional ${(LANG_OPTIONS.find((o) => o.code === editorLang)?.label ?? '').trim()} translation. Any empty field falls back to English.`
                    : 'Opsyonal na salin. Ang mga bakanteng field ay babalik sa English.'}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="write-kicker" style={labelStyle}>
                {isEn ? 'Kicker / Label' : 'Kicker / Label'}
              </label>
              <input
                id="write-kicker"
                type="text"
                value={activeKicker}
                onChange={(e) => setActiveKicker(e.target.value)}
                placeholder={editorLang === 'en' ? 'Open Data · Feature' : kicker || 'Open Data · Feature'}
                style={inputStyle}
              />
            </div>

          <div>
            <label htmlFor="write-title" style={labelStyle}>
              {isEn ? 'Headline' : 'Pamagat'}{editorLang === 'en' ? ' *' : ''}
            </label>
            <input
              id="write-title"
              type="text"
              required={editorLang === 'en'}
              value={activeTitle}
              onChange={(e) => setActiveTitle(e.target.value)}
              placeholder={
                editorLang === 'en'
                  ? isEn
                    ? 'Enter article headline…'
                    : 'Ilagay ang pamagat…'
                  : title || 'Optional translated headline…'
              }
              style={inputStyle}
            />
          </div>

          <div>
            <label htmlFor="write-deck" style={labelStyle}>
              {isEn ? 'Deck / Summary' : 'Buod'}{editorLang === 'en' ? ' *' : ''}
            </label>
            <textarea
              id="write-deck"
              required={editorLang === 'en'}
              rows={2}
              value={activeDeck}
              onChange={(e) => setActiveDeck(e.target.value)}
              placeholder={
                editorLang === 'en'
                  ? isEn
                    ? 'One or two sentences summarizing the story…'
                    : 'Maikling buod ng artikulo…'
                  : deck || 'Optional translated summary…'
              }
              style={{ ...inputStyle, minHeight: 72, resize: 'vertical' }}
            />
          </div>

          <div>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                marginBottom: 6,
              }}
            >
              <label htmlFor="write-body" style={{ ...labelStyle, marginBottom: 0 }}>
                {category === 'videos'
                  ? isEn
                    ? 'Notes / Transcript (optional for videos)'
                    : 'Mga tala / Transcript (opsyonal para sa video)'
                  : isEn
                    ? 'Body (Markdown supported) *'
                    : 'Nilalaman (May Markdown) *'}
              </label>
              <div style={{ display: 'inline-flex', border: '1px solid #D4D4D4' }}>
                <button
                  type="button"
                  onClick={() => setBodyTab('write')}
                  style={{
                    padding: '4px 10px',
                    border: 'none',
                    background: bodyTab === 'write' ? ACCENT : '#fff',
                    color: bodyTab === 'write' ? '#fff' : '#333',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {isEn ? 'Write' : 'Isulat'}
                </button>
                <button
                  type="button"
                  onClick={() => setBodyTab('preview')}
                  style={{
                    padding: '4px 10px',
                    border: 'none',
                    borderLeft: '1px solid #D4D4D4',
                    background: bodyTab === 'preview' ? ACCENT : '#fff',
                    color: bodyTab === 'preview' ? '#fff' : '#333',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {isEn ? 'Preview' : 'Silipin'}
                </button>
              </div>
            </div>

            {bodyTab === 'write' && (
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 4,
                  padding: '6px 8px',
                  background: '#F7F8FA',
                  border: '1px solid #DADADA',
                  borderBottom: 'none',
                }}
              >
                {[
                  { label: 'H2', action: () => insertFormat('\n\n## ', '', 'Section heading') },
                  { label: 'H3', action: () => insertFormat('\n\n### ', '', 'Subheading') },
                  { label: 'B', action: () => insertFormat('**', '**', 'bold text'), bold: true },
                  { label: 'I', action: () => insertFormat('*', '*', 'italic text'), italic: true },
                  { label: 'U', action: () => insertFormat('<u>', '</u>', 'underlined text'), underline: true },
                  { label: 'S', action: () => insertFormat('~~', '~~', 'strikethrough'), strike: true },
                  { label: 'Mark', action: () => insertFormat('==', '==', 'highlighted text'), highlight: true },
                  { label: 'Link', action: () => insertFormat('[', '](https://)', 'link text') },
                  { label: 'Quote', action: () => insertFormat('\n\n> ', '', 'Key takeaway or quote') },
                ].map((btn) => (
                  <button
                    key={btn.label}
                    type="button"
                    onClick={btn.action}
                    style={{
                      padding: '4px 9px',
                      border: '1px solid #D4D8E0',
                      background: btn.highlight ? '#FEF08A' : '#fff',
                      color: '#111',
                      fontSize: 12,
                      fontWeight: btn.bold ? 700 : 600,
                      fontStyle: btn.italic ? 'italic' : 'normal',
                      textDecoration: btn.underline
                        ? 'underline'
                        : btn.strike
                          ? 'line-through'
                          : 'none',
                      cursor: 'pointer',
                    }}
                  >
                    {btn.label}
                  </button>
                ))}
                <div ref={bulletMenuRef} style={{ position: 'relative', display: 'inline-flex' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setShowNumberedMenu(false);
                      setShowBulletMenu((prev) => !prev);
                    }}
                    aria-expanded={showBulletMenu}
                    aria-haspopup="menu"
                    style={{
                      padding: '4px 9px',
                      border: '1px solid #D4D8E0',
                      background: showBulletMenu ? '#EDF2FF' : '#fff',
                      color: '#111',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    • List ▾
                  </button>
                  {showBulletMenu && (
                    <div
                      role="menu"
                      style={{
                        position: 'absolute',
                        top: 'calc(100% + 4px)',
                        left: 0,
                        zIndex: 30,
                        minWidth: 164,
                        background: '#fff',
                        border: '1px solid #D4D8E0',
                        boxShadow: '0 6px 18px rgba(15, 23, 42, 0.1)',
                        padding: 4,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 2,
                      }}
                    >
                      {[
                        { symbol: '•', label: 'Solid bullet', prefix: '\n\n- ' },
                        { symbol: '○', label: 'Hollow circle', prefix: '\n\n○ ' },
                        { symbol: '■', label: 'Square', prefix: '\n\n■ ' },
                        { symbol: '–', label: 'Dash', prefix: '\n\n– ' },
                        { symbol: '☑', label: 'Checklist', prefix: '\n\n- [ ] ' },
                      ].map((opt) => (
                        <button
                          key={opt.label}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setShowBulletMenu(false);
                            insertFormat(opt.prefix, '', 'List item');
                          }}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            width: '100%',
                            padding: '6px 8px',
                            border: 'none',
                            background: 'transparent',
                            color: '#111',
                            fontSize: 12,
                            fontWeight: 500,
                            textAlign: 'left',
                            cursor: 'pointer',
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.background = '#F3F5F9';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = 'transparent';
                          }}
                        >
                          <span style={{ width: 14, textAlign: 'center', fontWeight: 700 }}>{opt.symbol}</span>
                          <span>{opt.label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div ref={numberedMenuRef} style={{ position: 'relative', display: 'inline-flex' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setShowBulletMenu(false);
                      setShowNumberedMenu((prev) => !prev);
                    }}
                    aria-expanded={showNumberedMenu}
                    aria-haspopup="menu"
                    style={{
                      padding: '4px 9px',
                      border: '1px solid #D4D8E0',
                      background: showNumberedMenu ? '#EDF2FF' : '#fff',
                      color: '#111',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    1. List ▾
                  </button>
                  {showNumberedMenu && (
                    <div
                      role="menu"
                      style={{
                        position: 'absolute',
                        top: 'calc(100% + 4px)',
                        left: 0,
                        zIndex: 30,
                        minWidth: 176,
                        background: '#fff',
                        border: '1px solid #D4D8E0',
                        boxShadow: '0 6px 18px rgba(15, 23, 42, 0.1)',
                        padding: 4,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 2,
                      }}
                    >
                      {[
                        { symbol: '1.', label: 'Numbers (1, 2, 3)', prefix: '\n\n1. ' },
                        { symbol: 'a.', label: 'Lowercase (a, b, c)', prefix: '\n\na. ' },
                        { symbol: 'A.', label: 'Uppercase (A, B, C)', prefix: '\n\nA. ' },
                        { symbol: 'i.', label: 'Roman (i, ii, iii)', prefix: '\n\ni. ' },
                        { symbol: 'I.', label: 'Roman (I, II, III)', prefix: '\n\nI. ' },
                      ].map((opt) => (
                        <button
                          key={opt.label}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setShowNumberedMenu(false);
                            insertFormat(opt.prefix, '', 'List item');
                          }}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            width: '100%',
                            padding: '6px 8px',
                            border: 'none',
                            background: 'transparent',
                            color: '#111',
                            fontSize: 12,
                            fontWeight: 500,
                            textAlign: 'left',
                            cursor: 'pointer',
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.background = '#F3F5F9';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = 'transparent';
                          }}
                        >
                          <span style={{ width: 18, textAlign: 'center', fontWeight: 700 }}>{opt.symbol}</span>
                          <span>{opt.label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {[
                  { label: 'Divider', action: () => insertFormat('\n\n---\n\n', '', '') },
                  {
                    label: 'Photo',
                    action: () => {
                      setInlineImageUrl('');
                      setShowInlineImageModal(true);
                    },
                  },
                  { label: 'Table', action: () => setDataBuilderMode('table') },
                  { label: 'Chart', action: () => setDataBuilderMode('chart') },
                ].map((btn) => (
                  <button
                    key={btn.label}
                    type="button"
                    onClick={btn.action}
                    style={{
                      padding: '4px 9px',
                      border: '1px solid #D4D8E0',
                      background: '#fff',
                      color: '#111',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            )}

            {bodyTab === 'write' ? (
              <textarea
                ref={bodyRef}
                id="write-body"
                required={editorLang === 'en' && category !== 'videos'}
                rows={category === 'videos' ? 5 : 12}
                value={activeContent}
                onChange={(e) => setActiveContent(e.target.value)}
                placeholder={
                  editorLang !== 'en'
                    ? 'Optional translated article body (Markdown supported)…'
                    : isEn
                      ? 'Write your story here… Use ## for subheadings, **bold**, [links](https://...), ![caption](url) for photos, > quotes (with optional > — Source), and - bullet lists.'
                      : 'Isulat ang artikulo rito…'
                }
                style={{ ...inputStyle, minHeight: 240, resize: 'vertical', lineHeight: 1.6 }}
              />
            ) : (
              <div
                className="body"
                style={{
                  minHeight: 240,
                  padding: '20px 22px',
                  border: '1px solid #DADADA',
                  background: '#fff',
                  fontFamily: 'var(--font-sans)',
                  fontSize: 16,
                  lineHeight: 1.65,
                  color: '#1A1A1A',
                }}
              >
                {activeContent.trim() ? (
                  <RichBody blocks={activeContent.split(/\n\n+/)} dropCap />
                ) : (
                  <p style={{ color: '#666', fontFamily: 'var(--font-sans)', fontSize: 14, margin: 0 }}>
                    {isEn ? 'Nothing to preview yet.' : 'Wala pang masisilip.'}
                  </p>
                )}
              </div>
            )}
          </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20 }}>
            {canReview && (
              <>
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: 13,
                    fontWeight: 600,
                    color: '#222',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                    style={{ width: 16, height: 16, accentColor: ACCENT, cursor: 'pointer' }}
                  />
                  <span>
                    {isEn ? 'Pin as Lead story' : 'I-pin bilang Lead story'}
                  </span>
                </label>

                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: 13,
                    fontWeight: 600,
                    color: '#222',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={isLongRead}
                    onChange={(e) => setIsLongRead(e.target.checked)}
                    style={{ width: 16, height: 16, accentColor: ACCENT, cursor: 'pointer' }}
                  />
                  <span>
                    {isEn ? 'Pin as Long Read' : 'I-pin bilang Long Read'}
                  </span>
                </label>
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: 13,
                    fontWeight: 600,
                    color: '#222',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={shareToSocials}
                    onChange={(e) => setShareToSocials(e.target.checked)}
                    style={{ width: 16, height: 16, accentColor: ACCENT, cursor: 'pointer' }}
                  />
                  <span>
                    {isEn ? 'Share to socials on publish (Buffer)' : 'I-share sa socials pagka-publish (Buffer)'}
                  </span>
                </label>
              </>
            )}

            {editingSlug && (
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 13,
                  fontWeight: 600,
                  color: '#222',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={updateAuthor}
                  onChange={(e) => setUpdateAuthor(e.target.checked)}
                  style={{ width: 16, height: 16, accentColor: ACCENT, cursor: 'pointer' }}
                />
                <span>
                  {isEn
                    ? 'Update author attribution to my name'
                    : 'I-update ang may-akda sa pangalan ko'}
                </span>
              </label>
            )}
          </div>

          {editingSlug && role === 'admin' && (
            <ArticleAuthorTransfer key={editingSlug} slug={editingSlug} title={title}
              currentAuthor={originalAuthorName} lang={lang} disabled={saving}
              getToken={getToken} onBusy={setTransferringAuthor} onTransferred={handleAuthorTransferred} />
          )}

          {canReview && editingSlug && status === 'draft' && (
            <div>
              <label htmlFor="write-review-note" style={labelStyle}>
                {isEn ? 'Editorial Revision Note (Optional)' : 'Tala ng Pagbabago para sa May-akda (Opsyonal)'}
              </label>
              <textarea
                id="write-review-note"
                rows={2}
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder={
                  isEn
                    ? 'Explain what needs to be updated before publishing…'
                    : 'Ilagay kung ano ang kailangang baguhin bago i-publish…'
                }
                style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.5 }}
              />
            </div>
          )}

          <div className="write-form-actions" style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <button
              type="submit"
              disabled={saving || transferringAuthor}
              style={{
                minHeight: 46,
                padding: '0 24px',
                border: 'none',
                background: ACCENT,
                color: '#fff',
                fontWeight: 600,
                fontSize: 14,
                cursor: saving ? 'wait' : 'pointer',
                opacity: saving ? 0.7 : 1,
              }}
            >
              {saving
                ? isEn
                  ? 'Saving…'
                  : 'Sine-save…'
                : status === 'draft'
                  ? isEn
                    ? 'Save draft'
                    : 'I-save ang draft'
                  : status === 'pending_review'
                    ? isEn
                      ? 'Submit for review'
                      : 'Isumite para sa review'
                    : isScheduling
                      ? isEn
                        ? 'Schedule article'
                        : 'I-iskedyul ang artikulo'
                    : editingSlug
                      ? isEn
                        ? editingOriginalStatus === 'pending_review'
                          ? 'Approve & publish'
                          : 'Update & publish'
                        : 'I-update at i-publish'
                      : isEn
                        ? 'Publish article'
                        : 'I-publish ang artikulo'}
            </button>
            <button
              type="button"
              disabled={saving || transferringAuthor}
              onClick={() => (editingSlug ? resetForm() : onBackHome())}
              style={{
                minHeight: 46,
                padding: '0 20px',
                border: '1px solid #D4D4D4',
                background: '#fff',
                color: '#111',
                fontWeight: 600,
                fontSize: 14,
                cursor: 'pointer',
              }}
            >
              {isEn ? 'Cancel' : 'Kanselahin'}
            </button>
            {notice && (
              <span
                role="status"
                className="write-form-notice"
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  color: notice.isError ? '#C62828' : ACCENT,
                }}
              >
                {notice.text}
              </span>
            )}
          </div>
        </form>
      ) : activeTab === 'stories' ? (
        <StoryBoardPanel
          lang={lang}
          role={role}
          currentUserId={user?.id || ''}
          getToken={getToken}
          onOpenDraft={handleOpenStoryDraft}
          onOpenArticle={onOpenArticle}
        />
      ) : activeTab === 'seeder' ? (
        <SeederPanel lang={lang} getToken={getToken} />
      ) : activeTab === 'bookmarks' ? (
        <BookmarksPanel lang={lang} getToken={getToken} />
      ) : (
        <section aria-label={isEn ? 'Newsroom Archive' : 'Arkibo ng Newsroom'}>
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
            <h2
              style={{
                margin: 0,
                fontSize: 12,
                fontWeight: 600,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
              }}
            >
              {isEn ? `Newsroom Archive (${articles.length})` : `Arkibo ng Newsroom (${articles.length})`}
            </h2>
            {articles.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                <select
                  aria-label={isEn ? 'Filter archive by category' : 'Salain ayon sa kategorya'}
                  value={archiveCategory}
                  onChange={(e) => setArchiveCategory(e.target.value)}
                  style={{
                    minWidth: 220,
                    minHeight: 38,
                    padding: '0 10px',
                    border: '1px solid #D4D4D4',
                    background: '#fff',
                    color: '#111',
                    fontFamily: 'inherit',
                    fontSize: 13,
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  <option value="all">
                    {isEn ? `All categories (${articles.length})` : `Lahat ng kategorya (${articles.length})`}
                  </option>
                  {CATEGORIES.map((cat) => {
                    const count = articles.filter((a) => a.category === cat.slug).length;
                    if (count === 0) return null;
                    return (
                      <option key={cat.slug} value={cat.slug}>
                        {cat.label[lang]} ({count})
                      </option>
                    );
                  })}
                </select>
                <button
                  type="button"
                  onClick={() => setShowFrontPageModal(true)}
                  style={{
                    minHeight: 38,
                    padding: '0 14px',
                    border: '1px solid #111',
                    background: '#111',
                    color: '#fff',
                    fontFamily: 'inherit',
                    fontSize: 12,
                    fontWeight: 600,
                    letterSpacing: '0.05em',
                    textTransform: 'uppercase',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {isEn ? 'Generate Front Page' : 'Gawin ang Front Page'}
                </button>
              </div>
            )}
          </div>

          {articles.length > 0 && (
            <div
              style={{
                display: 'flex',
                flexWrap: 'nowrap',
                overflowX: 'auto',
                WebkitOverflowScrolling: 'touch',
                scrollbarWidth: 'thin',
                gap: 8,
                paddingBottom: 6,
                marginBottom: 18,
              }}
            >
              {(
                [
                  { id: 'all', label: isEn ? 'All' : 'Lahat', count: articles.length },
                  {
                    id: 'pending_review',
                    label: isEn ? 'Pending review' : 'Naghihintay ng review',
                    count: articles.filter((a) => a.status === 'pending_review').length,
                  },
                  {
                    id: 'ready_to_publish',
                    label: isEn ? 'Ready to publish' : 'Handa nang i-publish',
                    count: articles.filter((a) => a.status === 'ready_to_publish').length,
                  },
                  {
                    id: 'draft',
                    label: isEn ? 'Drafts' : 'Mga Draft',
                    count: articles.filter((a) => a.status === 'draft').length,
                  },
                  {
                    id: 'published',
                    label: isEn ? 'Published' : 'Nai-publish',
                    count: articles.filter((a) => a.status === 'published').length,
                  },
                ] as const
              ).map((tab) => {
                const selected = archiveStatus === tab.id;
                const isPendingHighlight = tab.id === 'pending_review' && tab.count > 0;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setArchiveStatus(tab.id);
                      onRouteTabChange?.('archive', tab.id);
                    }}
                    style={{
                      flexShrink: 0,
                      whiteSpace: 'nowrap',
                      minHeight: 34,
                      padding: '0 12px',
                      border: selected
                        ? `1px solid ${ACCENT}`
                        : isPendingHighlight
                          ? '1px solid #F59E0B'
                          : '1px solid #D4D4D4',
                      background: selected
                        ? ACCENT
                        : isPendingHighlight
                          ? '#FFFBEB'
                          : '#fff',
                      color: selected
                        ? '#fff'
                        : isPendingHighlight
                          ? '#92400E'
                          : '#333',
                      fontFamily: 'inherit',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {tab.label} ({tab.count})
                  </button>
                );
              })}
            </div>
          )}

          {loadingList ? (
            <p style={{ fontSize: 14, color: '#666' }}>{isEn ? 'Loading…' : 'Nilo-load…'}</p>
          ) : articles.length === 0 ? (
            <div
              style={{
                padding: 28,
                border: '1px solid #E5E5E5',
                background: '#FAFAFA',
                fontSize: 14,
                color: '#555',
              }}
            >
              {isEn
                ? 'No articles yet. Switch to Write to publish your first story.'
                : 'Wala pang artikulo. Lumipat sa Sumulat upang mag-publish ng unang artikulo.'}
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 340px), 1fr))',
                gap: 16,
              }}
            >
              {articles
                .filter((a) => archiveCategory === 'all' || a.category === archiveCategory)
                .filter((a) => archiveStatus === 'all' || a.status === archiveStatus)
                .map((art) => (
                <div
                  key={art.slug}
                  style={{
                    padding: '16px 18px',
                    border:
                      editingSlug === art.slug
                        ? `1px solid ${ACCENT}`
                        : art.status === 'pending_review'
                          ? '1px solid #F59E0B'
                          : '1px solid #E5E5E5',
                    background:
                      editingSlug === art.slug
                        ? '#F4F6FA'
                        : art.status === 'ready_to_publish'
                          ? '#F0FDF4'
                          : art.status === 'pending_review'
                            ? '#FFFDF7'
                            : '#fff',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          color:
                            art.status === 'ready_to_publish'
                              ? '#15803D'
                              : art.status === 'pending_review'
                                ? '#B45309'
                                : art.status === 'draft'
                                  ? '#666'
                                  : ACCENT,
                          textTransform: 'uppercase',
                        }}
                      >
                        {art.publish_at
                          ? isEn
                            ? 'SCHEDULED'
                            : 'NAKA-ISKEDYUL'
                          : art.status === 'ready_to_publish'
                          ? isEn
                            ? 'READY TO PUBLISH'
                            : 'HANDA NANG I-PUBLISH'
                          : art.status === 'pending_review'
                            ? isEn
                              ? 'PENDING REVIEW'
                              : 'FOR REVIEW'
                            : art.status}
                        {Boolean(art.is_featured) && (
                          <span style={{ marginLeft: 8, color: '#111', background: '#E8EEF8', padding: '1px 5px' }}>
                            LEAD
                          </span>
                        )}
                        {Boolean(art.is_long_read) && (
                          <span style={{ marginLeft: 6, color: '#111', background: '#F0F0F0', padding: '1px 5px' }}>
                            LONG READ
                          </span>
                        )}
                      </span>
                      <span style={{ fontSize: 11, color: '#666' }}>{art.category}</span>
                    </div>
                    <div>
                      <p
                        style={{
                          margin: '0 0 4px',
                          fontFamily: 'var(--font-sans)',
                          fontSize: 17,
                          fontWeight: 600,
                          lineHeight: 1.25,
                        }}
                      >
                        {art.title_en}
                      </p>
                      <p style={{ margin: 0, fontSize: 12, color: '#666' }}>
                        {art.author_name}
                      </p>
                      {art.publish_at && (
                        <p style={{ margin: '6px 0 0', fontSize: 12, fontWeight: 600, color: '#166534' }}>
                          {isEn ? 'Goes live' : 'Lalabas sa'} {formatManilaTime(art.publish_at, lang)}{' '}
                          {isEn ? '(Philippine time)' : '(oras sa Pilipinas)'}
                        </p>
                      )}
                      {art.review_note && (
                        <p
                          style={{
                            margin: '8px 0 0',
                            padding: '6px 8px',
                            background: '#FFFBEB',
                            borderLeft: '2px solid #B45309',
                            fontSize: 12,
                            color: '#78350F',
                          }}
                        >
                          {art.review_note}
                        </p>
                      )}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, fontSize: 12, fontWeight: 600 }}>
                      {canCreateOrEdit && (
                        <button
                          type="button"
                          onClick={() => handleSelectArticle(art)}
                          style={{
                            padding: 0,
                            border: 'none',
                            background: 'transparent',
                            color: ACCENT,
                            cursor: 'pointer',
                            fontWeight: 600,
                            fontSize: 12,
                          }}
                        >
                          {isEn ? 'Edit' : 'I-edit'}
                        </button>
                      )}
                      {canModerate && (art.status === 'pending_review' || art.status === 'draft') && (
                        <button
                          type="button"
                          onClick={() => {
                            setModalReviewNote('');
                            setConfirmAction({
                              type: 'review',
                              action: 'mark_ready',
                              slug: art.slug,
                              title: art.title_en,
                            });
                          }}
                          style={{
                            padding: 0,
                            border: 'none',
                            background: 'transparent',
                            color: '#0F766E',
                            cursor: 'pointer',
                            fontWeight: 600,
                            fontSize: 12,
                          }}
                        >
                          {isEn ? 'Tag Ready' : 'Handa na'}
                        </button>
                      )}
                      {canReview && art.status !== 'published' && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmAction({
                              type: 'review',
                              action: 'approve',
                              slug: art.slug,
                              title: art.title_en,
                            })
                          }
                          style={{
                            padding: 0,
                            border: 'none',
                            background: 'transparent',
                            color: '#15803D',
                            cursor: 'pointer',
                            fontWeight: 600,
                            fontSize: 12,
                          }}
                        >
                          {art.publish_at
                            ? isEn ? 'Publish now' : 'I-publish na'
                            : isEn ? 'Approve & Publish' : 'Aprubahan'}
                        </button>
                      )}
                      {canReview && art.status !== 'published' && (
                        <button
                          type="button"
                          onClick={() => {
                            setModalPublishAt(art.publish_at ? toManilaInput(art.publish_at) : '');
                            setConfirmAction({ type: 'review', action: 'schedule', slug: art.slug, title: art.title_en });
                          }}
                          style={{ padding: 0, border: 'none', background: 'transparent', color: ACCENT, cursor: 'pointer', fontWeight: 600, fontSize: 12 }}
                        >
                          {art.publish_at
                            ? isEn ? 'Reschedule' : 'Baguhin ang iskedyul'
                            : isEn ? 'Schedule' : 'I-iskedyul'}
                        </button>
                      )}
                      {canReview && art.publish_at && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmAction({ type: 'review', action: 'unschedule', slug: art.slug, title: art.title_en })
                          }
                          style={{ padding: 0, border: 'none', background: 'transparent', color: '#B45309', cursor: 'pointer', fontWeight: 600, fontSize: 12 }}
                        >
                          {isEn ? 'Cancel schedule' : 'Kanselahin ang iskedyul'}
                        </button>
                      )}
                      {canModerate && (art.status === 'pending_review' || art.status === 'ready_to_publish') && (
                        <button
                          type="button"
                          onClick={() => {
                            setModalReviewNote('');
                            setConfirmAction({
                              type: 'review',
                              action: 'request_changes',
                              slug: art.slug,
                              title: art.title_en,
                            });
                          }}
                          style={{
                            padding: 0,
                            border: 'none',
                            background: 'transparent',
                            color: '#B45309',
                            cursor: 'pointer',
                            fontWeight: 600,
                            fontSize: 12,
                          }}
                        >
                          {isEn ? 'Request Changes' : 'Ibalik sa Draft'}
                        </button>
                      )}
                      {(art.status !== 'published' || Number(art.open_comments) > 0) && (
                        <button
                          type="button"
                          onClick={() => setCommentsSlug(art.slug)}
                          style={{
                            padding: 0,
                            border: 'none',
                            background: 'transparent',
                            color: Number(art.open_comments) > 0 ? '#B45309' : '#444',
                            cursor: 'pointer',
                            fontWeight: 600,
                            fontSize: 12,
                          }}
                        >
                          {isEn ? 'Comments' : 'Mga komento'}
                          {Number(art.open_comments) > 0 ? ` (${art.open_comments})` : ''}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenArticle(art.slug)}
                        style={{
                          padding: 0,
                          border: 'none',
                          background: 'transparent',
                          color: '#111',
                          cursor: 'pointer',
                          fontWeight: 600,
                          fontSize: 12,
                        }}
                      >
                        {art.status === 'published'
                          ? isEn
                            ? 'View →'
                            : 'Tingnan →'
                          : isEn
                            ? 'Preview →'
                            : 'Silipin →'}
                      </button>
                      {role === 'admin' && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmAction({
                              type: 'delete',
                              slug: art.slug,
                              title: art.title_en,
                            })
                          }
                          style={{
                            padding: 0,
                            border: 'none',
                            background: 'transparent',
                            color: '#C62828',
                            cursor: 'pointer',
                            fontWeight: 600,
                            fontSize: 12,
                            marginLeft: 'auto',
                          }}
                        >
                          {isEn ? 'Delete' : 'Tanggalin'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          )}
        </section>
      )}

      {dataBuilderMode && (
        <DataBlockBuilderModal
          mode={dataBuilderMode}
          lang={lang}
          onInsert={(md) => insertFormat(md, '', '')}
          onClose={() => setDataBuilderMode(null)}
        />
      )}

      {showInlineImageModal && (
        <InlineImageModal
          lang={lang}
          imageUrl={inlineImageUrl}
          onImageUrlChange={setInlineImageUrl}
          watermark={watermarkUploads}
          onWatermarkChange={setWatermarkUploads}
          getToken={getToken}
          onOpenLibrary={() => {
            setMediaTarget('inline');
            setMediaOpen(true);
          }}
          onInsert={(md) => insertFormat(md, '', '')}
          onClose={() => setShowInlineImageModal(false)}
        />
      )}

      {commentsArticle && (
        <ReviewCommentsPanel
          lang={lang}
          article={{
            slug: commentsArticle.slug,
            title: commentsArticle.title_en,
            body: commentsArticle.body_en,
            status: commentsArticle.status,
          }}
          currentUserId={user?.id || ''}
          isAdmin={role === 'admin'}
          canStartComments={canModerate}
          getToken={getToken}
          onClose={(changed) => {
            setCommentsSlug(null);
            if (changed) void loadArticles();
          }}
        />
      )}

      {showFrontPageModal && (
        <FrontPageGeneratorModal
          lang={lang}
          articles={
            archiveCategory === 'all'
              ? articles
              : articles.filter((a) => a.category === archiveCategory)
          }
          onClose={() => setShowFrontPageModal(false)}
        />
      )}

      <MediaLibraryModal
        open={mediaOpen}
        lang={lang}
        currentUrl={mediaTarget === 'inline' ? inlineImageUrl : photoUrl}
        getToken={getToken}
        onSelect={(url, label) => {
          if (mediaTarget === 'inline') {
            setInlineImageUrl(url);
          } else {
            setPhotoUrl(url);
            setUploadNote(isEn ? `Selected "${label}" from library.` : `Napili ang "${label}" mula sa library.`);
          }
        }}
        onClose={() => setMediaOpen(false)}
      />

      {confirmAction && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="write-confirm-title"
          onClick={() => {
            if (!saving && !deletingSlug) setConfirmAction(null);
          }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
            background: 'rgba(17, 17, 17, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 460,
              background: '#fff',
              border: '2px solid #111',
              padding: 24,
              boxSizing: 'border-box',
              boxShadow: '0 20px 48px rgba(0, 0, 0, 0.2)',
            }}
          >
            <p
              style={{
                margin: '0 0 8px',
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                color:
                  confirmAction.type === 'delete'
                    ? '#C62828'
                    : confirmAction.type === 'review' && confirmAction.action === 'request_changes'
                      ? '#B45309'
                      : ACCENT,
              }}
            >
              {confirmAction.type === 'delete'
                ? isEn
                  ? 'Confirm Deletion'
                  : 'Kumpirmahin ang Pagtanggal'
                : confirmAction.type === 'review'
                  ? confirmAction.action === 'approve'
                    ? isEn
                      ? 'Editorial Approval'
                      : 'Pag-apruba ng Editor'
                    : confirmAction.action === 'schedule' || confirmAction.action === 'unschedule'
                      ? isEn
                        ? 'Scheduled Publishing'
                        : 'Naka-iskedyul na Pag-publish'
                    : confirmAction.action === 'mark_ready'
                      ? isEn
                        ? 'Tag Ready to Publish'
                        : 'Handa nang I-publish'
                      : isEn
                        ? 'Request Revisions'
                        : 'Humiling ng Pagbabago'
                  : status === 'pending_review'
                    ? isEn
                      ? 'Confirm Submission'
                      : 'Kumpirmahin ang Pagsusumite'
                    : status === 'draft'
                      ? isEn
                        ? 'Confirm Draft'
                        : 'Kumpirmahin ang Draft'
                      : isScheduling
                        ? isEn
                          ? 'Confirm Schedule'
                          : 'Kumpirmahin ang Iskedyul'
                      : editingSlug
                        ? isEn
                          ? 'Confirm Update'
                          : 'Kumpirmahin ang Pag-update'
                        : isEn
                          ? 'Confirm Publish'
                          : 'Kumpirmahin ang Pag-publish'}
            </p>
            <h2
              id="write-confirm-title"
              style={{
                margin: '0 0 10px',
                fontFamily: 'var(--font-sans)',
                fontSize: 23,
                fontWeight: 600,
                lineHeight: 1.15,
                color: '#111',
              }}
            >
              {confirmAction.type === 'delete'
                ? isEn
                  ? 'Delete this article?'
                  : 'Tanggalin ang artikulong ito?'
                : confirmAction.type === 'review'
                  ? confirmAction.action === 'approve'
                    ? isEn
                      ? 'Approve and publish live?'
                      : 'Aprubahan at i-publish ito?'
                    : confirmAction.action === 'schedule'
                      ? isEn
                        ? 'When should this go live?'
                        : 'Kailan ito dapat lumabas?'
                    : confirmAction.action === 'unschedule'
                      ? isEn
                        ? 'Cancel this schedule?'
                        : 'Kanselahin ang iskedyul na ito?'
                    : confirmAction.action === 'mark_ready'
                      ? isEn
                        ? 'Tag this article as ready to publish?'
                        : 'Markahan ito bilang handa nang i-publish?'
                      : isEn
                        ? 'Return article to draft?'
                        : 'Ibalik ang artikulo sa draft?'
                  : status === 'pending_review'
                    ? isEn
                      ? 'Submit this article for review?'
                      : 'Isumite ang artikulo para sa review?'
                    : status === 'draft'
                      ? isEn
                        ? 'Save this article as a draft?'
                        : 'I-save ito bilang draft?'
                      : isScheduling
                        ? isEn
                          ? 'Schedule this article?'
                          : 'I-iskedyul ang artikulong ito?'
                      : editingSlug
                        ? isEn
                          ? 'Save and publish changes?'
                          : 'I-save at i-publish ang mga pagbabago?'
                        : isEn
                          ? 'Publish this article live?'
                          : 'I-publish ang artikulong ito?'}
            </h2>
            {confirmAction.type === 'delete' ? (
              <p style={{ margin: '0 0 20px', fontSize: 14, lineHeight: 1.55, color: '#444' }}>
                {isEn
                  ? `This will permanently remove "${confirmAction.title}" from the database. This action cannot be undone.`
                  : `Permanenteng tatanggalin ang "${confirmAction.title}" sa database. Hindi na ito maibabalik.`}
              </p>
            ) : confirmAction.type === 'review' ? (
              <div style={{ margin: '0 0 20px', fontSize: 14, lineHeight: 1.55, color: '#444' }}>
                <p style={{ margin: '0 0 10px', color: '#111', fontWeight: 600 }}>
                  {confirmAction.title}
                </p>
                {confirmOpenComments > 0 && reviewNeedsComments && (
                  <div
                    role="alert"
                    style={{
                      margin: '0 0 12px',
                      padding: '10px 12px',
                      border: '1px solid #F59E0B',
                      borderLeft: '4px solid #B45309',
                      background: '#FFFBEB',
                      color: '#78350F',
                      fontSize: 13,
                    }}
                  >
                    <p style={{ margin: '0 0 8px' }}>
                      {isEn
                        ? `This article still has ${confirmOpenComments} unresolved review comment${confirmOpenComments === 1 ? '' : 's'}.`
                        : `May ${confirmOpenComments} pang hindi naresolbang komento ang artikulong ito.`}{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setCommentsSlug(confirmAction.slug);
                          setConfirmAction(null);
                        }}
                        style={{ padding: 0, border: 'none', background: 'transparent', color: '#92400E', fontWeight: 700, fontSize: 13, textDecoration: 'underline', cursor: 'pointer' }}
                      >
                        {isEn ? 'View comments' : 'Tingnan'}
                      </button>
                    </p>
                    <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontWeight: 600, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={acknowledgeOpenComments}
                        onChange={(e) => setAcknowledgeOpenComments(e.target.checked)}
                      />
                      {isEn ? 'Continue anyway' : 'Ituloy pa rin'}
                    </label>
                  </div>
                )}
                {confirmOpenComments > 0 && confirmAction.action === 'request_changes' && (
                  <p style={{ margin: '0 0 10px', fontSize: 13, color: '#78350F' }}>
                    {isEn
                      ? `The writer will see ${confirmOpenComments} open review comment${confirmOpenComments === 1 ? '' : 's'} alongside your note.`
                      : `Makikita ng may-akda ang ${confirmOpenComments} bukas na komento kasama ng iyong tala.`}
                  </p>
                )}
                {confirmAction.action === 'request_changes' || confirmAction.action === 'mark_ready' ? (
                  <div>
                    <label htmlFor="modal-review-note" style={labelStyle}>
                      {confirmAction.action === 'mark_ready'
                        ? isEn
                          ? 'Handoff note for editor (optional)'
                          : 'Tala para sa editor (opsyonal)'
                        : isEn
                          ? 'Revision note for writer (optional)'
                          : 'Tala para sa may-akda (opsyonal)'}
                    </label>
                    <textarea
                      id="modal-review-note"
                      rows={3}
                      value={modalReviewNote}
                      onChange={(e) => setModalReviewNote(e.target.value)}
                      placeholder={
                        confirmAction.action === 'mark_ready'
                          ? isEn
                            ? 'Optional note for the editor before publishing…'
                            : 'Opsyonal na tala para sa editor…'
                          : isEn
                            ? 'Describe what should be revised before publication…'
                            : 'Ilagay kung ano ang kailangang baguhin…'
                      }
                      style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.5 }}
                    />
                  </div>
                ) : confirmAction.action === 'schedule' ? (
                  <PublishTimeField
                    id="modal-publish-at"
                    lang={lang}
                    value={modalPublishAt}
                    onChange={setModalPublishAt}
                    labelStyle={labelStyle}
                    inputStyle={inputStyle}
                  />
                ) : confirmAction.action === 'unschedule' ? (
                  <p style={{ margin: 0, fontSize: 13, color: '#555' }}>
                    {isEn
                      ? 'It will stay ready to publish, but will not go live until someone publishes it.'
                      : 'Mananatili itong handa, pero hindi lalabas hangga’t walang nagpa-publish nito.'}
                  </p>
                ) : (
                  <p style={{ margin: 0, fontSize: 13, color: '#555' }}>
                    {isEn
                      ? 'This article will immediately go live on CivicTech Journal.'
                      : 'Agad na lalabas ang artikulong ito sa CivicTech Journal.'}
                  </p>
                )}
              </div>
            ) : (
              <div style={{ margin: '0 0 20px', fontSize: 14, lineHeight: 1.55, color: '#444' }}>
                <p style={{ margin: '0 0 8px', color: '#111', fontWeight: 600 }}>
                  {title || (isEn ? '(Untitled)' : '(Walang pamagat)')}
                </p>
                <p style={{ margin: 0, fontSize: 13, color: '#555' }}>
                  {isEn ? 'Status:' : 'Katayuan:'}{' '}
                  <strong style={{ color: '#111', textTransform: 'uppercase' }}>
                    {status === 'pending_review' ? 'PENDING REVIEW' : isScheduling ? (isEn ? 'SCHEDULED' : 'NAKA-ISKEDYUL') : status}
                  </strong>
                  {isScheduling && ` (${formatManilaTime(fromManilaInput(publishAtInput), lang)}, ${isEn ? 'Philippine time' : 'oras sa Pilipinas'})`}
                  {' · '}
                  {isEn ? 'Author:' : 'May-akda:'}{' '}
                  <strong style={{ color: '#111' }}>
                    {editingSlug && !updateAuthor
                      ? originalAuthorName || currentAuthorName
                      : currentAuthorName}
                  </strong>
                </p>
              </div>
            )}
            {notice?.isError && (
              <p role="alert" style={{ margin: '0 0 14px', fontSize: 13, fontWeight: 600, color: '#C62828' }}>
                {notice.text}
              </p>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                disabled={saving || Boolean(deletingSlug) || Boolean(reviewingSlug)}
                onClick={() => setConfirmAction(null)}
                style={{
                  minHeight: 42,
                  padding: '0 18px',
                  border: '1px solid #D4D4D4',
                  background: '#fff',
                  color: '#111',
                  fontFamily: 'inherit',
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {isEn ? 'Cancel' : 'Kanselahin'}
              </button>
              <button
                type="button"
                disabled={saving || Boolean(deletingSlug) || Boolean(reviewingSlug) || confirmBlocked}
                onClick={() => {
                  if (confirmAction.type === 'delete') {
                    void executeDelete(confirmAction.slug);
                  } else if (confirmAction.type === 'review') {
                    void executeReviewAction(
                      confirmAction.slug,
                      confirmAction.action,
                      modalReviewNote
                    );
                  } else {
                    void executeSave();
                  }
                }}
                style={{
                  minHeight: 42,
                  padding: '0 20px',
                  border: 'none',
                  background:
                    confirmAction.type === 'delete'
                      ? '#C62828'
                      : confirmAction.type === 'review' && confirmAction.action === 'request_changes'
                        ? '#B45309'
                        : ACCENT,
                  color: '#fff',
                  fontFamily: 'inherit',
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: saving || deletingSlug || reviewingSlug ? 'wait' : confirmBlocked ? 'not-allowed' : 'pointer',
                  opacity: saving || deletingSlug || reviewingSlug ? 0.7 : confirmBlocked ? 0.45 : 1,
                }}
              >
                {confirmAction.type === 'delete'
                  ? deletingSlug
                    ? isEn
                      ? 'Deleting…'
                      : 'Tinatanggal…'
                    : isEn
                      ? 'Delete permanently'
                      : 'Permanenteng tanggalin'
                  : confirmAction.type === 'review'
                    ? reviewingSlug
                      ? isEn
                        ? 'Updating…'
                        : 'Ina-update…'
                      : confirmAction.action === 'approve'
                        ? isEn
                          ? 'Approve & Publish'
                          : 'Aprubahan at I-publish'
                        : confirmAction.action === 'schedule'
                          ? isEn
                            ? 'Schedule'
                            : 'I-iskedyul'
                        : confirmAction.action === 'unschedule'
                          ? isEn
                            ? 'Cancel schedule'
                            : 'Kanselahin ang iskedyul'
                        : confirmAction.action === 'mark_ready'
                          ? isEn
                            ? 'Tag Ready to Publish'
                            : 'Markahang Handa na'
                          : isEn
                            ? 'Return to Draft'
                            : 'Ibalik sa Draft'
                    : saving
                      ? isEn
                        ? 'Saving…'
                        : 'Sine-save…'
                      : status === 'pending_review'
                        ? isEn
                          ? 'Submit for review'
                          : 'Isumite para sa review'
                        : status === 'draft'
                          ? isEn
                            ? 'Save draft'
                            : 'I-save ang draft'
                          : isScheduling
                            ? isEn
                              ? 'Confirm schedule'
                              : 'Kumpirmahin ang iskedyul'
                          : editingSlug
                            ? isEn
                              ? 'Confirm & Update'
                              : 'Kumpirmahin at I-update'
                            : isEn
                              ? 'Confirm & Publish'
                              : 'Kumpirmahin at I-publish'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function WritePage({
  lang,
  initialTab,
  initialArchiveFilter,
  onRouteTabChange,
  onLangChange,
  onBackHome,
  onOpenCivicTools,
  onOpenSubmit,
  onOpenCategory,
  onOpenInfo,
  onOpenArticle,
  onOpenLogin,
}: WritePageProps) {
  return (
    <div style={{ fontFamily: 'var(--font-sans)', color: '#111', background: '#fff' }}>
      <SiteHeader
        lang={lang}
        onLangChange={onLangChange}
        onBackHome={onBackHome}
        onOpenCategory={onOpenCategory}
        onOpenCivicTools={onOpenCivicTools}
      />

      <main id="main-content" style={{ maxWidth: 1380, margin: '0 auto', padding: '40px 24px 72px' }}>
        {HAS_CLERK ? (
          <WriteStudio
            lang={lang}
            initialTab={initialTab}
            initialArchiveFilter={initialArchiveFilter}
            onRouteTabChange={onRouteTabChange}
            onBackHome={onBackHome}
            onOpenArticle={onOpenArticle}
            onOpenLogin={onOpenLogin}
          />
        ) : (
          <p style={{ textAlign: 'center', fontSize: 14, color: '#555' }}>
            {lang === 'en'
              ? 'Authentication is not configured in this environment.'
              : 'Hindi pa naka-configure ang authentication sa environment na ito.'}
          </p>
        )}
      </main>

      <Footer
        lang={lang}
        onBackHome={onBackHome}
        onOpenCivicTools={onOpenCivicTools}
        onOpenSubmit={onOpenSubmit}
        onOpenInfo={onOpenInfo}
      />
    </div>
  );
}
