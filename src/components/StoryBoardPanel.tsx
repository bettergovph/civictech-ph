import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { CATEGORIES } from '../data/articles';
import { pickLang, type Lang } from '../data/i18n';
import { parseStorySheet, SHEET_WRITER } from '../lib/storySheet';
import { useDialogFocus } from '../lib/useDialogFocus';

/**
 * Story board: pitch a story, get it approved, claim it, write it.
 * See functions/api/story-ideas.ts for who may do what; this panel only hides
 * actions the server would refuse anyway.
 */

interface Story {
  id: string;
  title: string;
  angle: string;
  category: string;
  format: string;
  sources: string;
  status: 'pitched' | 'open' | 'claimed' | 'declined';
  wantsToWrite: boolean;
  pitchedById: string;
  pitchedByName: string;
  claimedById: string;
  claimedByName: string;
  claimedAt: string;
  reviewedBy: string;
  reviewNote: string;
  articleSlug: string;
  articleStatus: string;
  createdAt: string;
}

interface StoryBoardPanelProps {
  lang: Lang;
  role: string;
  currentUserId: string;
  getToken: () => Promise<string | null>;
  /** Opens the draft in the editor. Resolves to false when it is not in this person's article list. */
  onOpenDraft: (slug: string) => Promise<boolean>;
  onOpenArticle: (slug: string) => void;
}

type ColumnId = 'pitched' | 'open' | 'progress' | 'published';

const ACCENT = '#0A44BD';
const DANGER = '#991B1B';
const LIMITS = { title: 160, angle: 600, format: 60, sources: 600, note: 500 };
const IMPORT_BATCH = 8;
const PUBLISHED_PREVIEW = 8;
const FORMATS = ['Explainer', 'How-to', 'List', 'Infographic', 'Photo story', 'Profile', 'Opinion', 'Video'];
const EMPTY_FORM = { title: '', angle: '', category: '', format: '', sources: '', wantsToWrite: false };

const columnOf = (s: Story): ColumnId | null => {
  if (s.status === 'pitched' || s.status === 'open') return s.status;
  if (s.status === 'claimed') return s.articleStatus === 'published' ? 'published' : 'progress';
  return null;
};

const buttonStyle = (kind: 'primary' | 'plain' | 'danger' | 'quiet' | 'quietDanger', busy = false): CSSProperties => ({
  minHeight: 36,
  padding: kind.startsWith('quiet') ? '0 2px' : '0 12px',
  border: kind.startsWith('quiet') ? 'none' : `1px solid ${kind === 'primary' ? ACCENT : kind === 'danger' ? '#D4D4D4' : '#111'}`,
  background: kind === 'primary' ? ACCENT : '#fff',
  color: kind === 'primary' ? '#fff' : kind === 'danger' || kind === 'quietDanger' ? DANGER : '#111',
  fontFamily: 'inherit',
  fontSize: 13,
  fontWeight: 600,
  cursor: busy ? 'wait' : 'pointer',
  opacity: busy ? 0.6 : 1,
});

const fieldStyle: CSSProperties = {
  width: '100%',
  minHeight: 42,
  padding: '9px 11px',
  border: '1px solid #D4D4D4',
  fontFamily: 'inherit',
  fontSize: 15,
  color: '#111',
  background: '#fff',
  boxSizing: 'border-box',
};

const labelStyle: CSSProperties = { display: 'block', marginBottom: 5, fontSize: 13, fontWeight: 600, color: '#222' };

function Dialog({ title, busy, onClose, children }: { title: string; busy: boolean; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const pressedBackdrop = useRef(false);
  useDialogFocus(true, ref);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);
  return (
    <div
      onMouseDown={(e) => {
        pressedBackdrop.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        // Only a full click on the backdrop closes it, not a text selection that ends there.
        if (e.target === e.currentTarget && pressedBackdrop.current && !busy) onClose();
      }}
      style={{
        position: 'fixed', inset: 0, zIndex: 1000, display: 'flex', alignItems: 'flex-start', justifyContent: 'center',
        padding: '5vh 16px', overflowY: 'auto', background: 'rgba(0,0,0,0.5)',
      }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={{ width: '100%', maxWidth: 580, background: '#fff', padding: 24, boxSizing: 'border-box' }}
      >
        <h2 style={{ margin: '0 0 18px', fontSize: 22, fontWeight: 600, lineHeight: 1.2 }}>{title}</h2>
        {children}
      </div>
    </div>
  );
}

export function StoryBoardPanel({ lang, role, currentUserId, getToken, onOpenDraft, onOpenArticle }: StoryBoardPanelProps) {
  const isEn = lang === 'en';
  const t = (en: string, fil: string) => (isEn ? en : fil);
  const isEditor = role === 'editor' || role === 'admin';
  const canWrite = isEditor || role === 'writer';

  const [stories, setStories] = useState<Story[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [mineOnly, setMineOnly] = useState(false);
  const [mobileColumn, setMobileColumn] = useState<ColumnId>(isEditor ? 'pitched' : 'open');
  const [showAllPublished, setShowAllPublished] = useState(false);
  const [prompt, setPrompt] = useState<{ id: string; kind: 'decline' | 'release' | 'delete' } | null>(null);
  const [declineNote, setDeclineNote] = useState('');
  const [dialog, setDialog] = useState<{ kind: 'form'; story: Story | null } | { kind: 'import' } | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [sheetText, setSheetText] = useState('');
  const [dialogError, setDialogError] = useState('');
  const [saving, setSaving] = useState(false);

  const request = useCallback(
    async (method: string, path: string, payload?: unknown) => {
      const token = await getToken();
      const res = await fetch(path, {
        method,
        headers: {
          ...(payload === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean; error?: string; stories?: Story[]; slug?: string; added?: number; skipped?: number;
      };
      if (!res.ok || !data.ok) throw new Error(data.error || `HTTP ${res.status}`);
      return data;
    },
    [getToken]
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await request('GET', '/api/story-ideas');
      setStories(data.stories ?? []);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the story board.');
      return false;
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    void load();
  }, [load]);

  const closePrompt = () => {
    setPrompt(null);
    setDeclineNote('');
  };

  const draftMissing = t('Could not open that draft. Look for it in the Archive.', 'Hindi mabuksan ang draft. Hanapin ito sa Arkibo.');

  const openDraft = async (story: Story) => {
    setBusyId(story.id);
    setError('');
    const opened = await onOpenDraft(story.articleSlug);
    if (opened) return;
    setBusyId(null);
    setError(draftMissing);
  };

  /** Runs one card action, then reloads, so a card someone else just changed shows its real state. */
  const run = async (story: Story, action: string, done: string, extra: object = {}) => {
    setBusyId(story.id);
    setError('');
    setNotice('');
    let failure = '';
    try {
      const data =
        action === 'delete'
          ? await request('DELETE', `/api/story-ideas?id=${encodeURIComponent(story.id)}`)
          : await request('PATCH', '/api/story-ideas', { id: story.id, action, ...extra });
      closePrompt();
      if (action === 'start_draft' && data.slug) {
        if (await onOpenDraft(data.slug)) return;
        failure = draftMissing;
      } else setNotice(done);
    } catch (err) {
      failure = err instanceof Error ? err.message : t('Something went wrong.', 'May nangyaring error.');
    } finally {
      setBusyId(null);
    }
    await load();
    if (failure) setError(failure);
  };

  const openForm = (story: Story | null) => {
    setForm(
      story
        ? { title: story.title, angle: story.angle, category: story.category, format: story.format, sources: story.sources, wantsToWrite: story.wantsToWrite }
        : EMPTY_FORM
    );
    setDialogError('');
    setDialog({ kind: 'form', story });
  };

  const closeDialog = useCallback(() => setDialog(null), []);

  const submitForm = async (e: FormEvent) => {
    e.preventDefault();
    if (dialog?.kind !== 'form') return;
    const editing = dialog.story;
    setSaving(true);
    setDialogError('');
    try {
      if (editing) await request('PATCH', '/api/story-ideas', { ...form, id: editing.id, action: 'edit' });
      else await request('POST', '/api/story-ideas', form);
      setError('');
      setNotice(
        editing
          ? t('Changes saved.', 'Na-save ang mga pagbabago.')
          : isEditor
            ? t('Story added to the board.', 'Naidagdag ang istorya sa board.')
            : t('Pitch sent. An editor will review it.', 'Naipadala ang pitch. Ire-review ito ng editor.')
      );
      if (!editing) setMobileColumn(!isEditor ? 'pitched' : form.wantsToWrite ? 'progress' : 'open');
      setDialog(null);
      await load();
    } catch (err) {
      setDialogError(err instanceof Error ? err.message : t('Could not save.', 'Hindi ma-save.'));
    } finally {
      setSaving(false);
    }
  };

  const sheetStories = useMemo(() => (sheetText.trim() ? parseStorySheet(sheetText, LIMITS) : []), [sheetText]);

  const submitImport = async (e: FormEvent) => {
    e.preventDefault();
    if (!sheetStories?.length) return;
    setSaving(true);
    setDialogError('');
    let added = 0;
    let skipped = 0;
    try {
      // Small batches keep long lists under the request size limit. Retrying is safe: known titles are skipped.
      for (let i = 0; i < sheetStories.length; i += IMPORT_BATCH) {
        const data = await request('POST', '/api/story-ideas', { ideas: sheetStories.slice(i, i + IMPORT_BATCH) });
        added += data.added ?? 0;
        skipped += data.skipped ?? 0;
      }
      setDialog(null);
      setSheetText('');
      setError('');
      setNotice(
        t(
          `${added} ${added === 1 ? 'story' : 'stories'} added${skipped ? `, ${skipped} already on the board` : ''}.`,
          `${added} istorya ang naidagdag${skipped ? `, ${skipped} ang nasa board na` : ''}.`
        )
      );
      setMobileColumn('open');
    } catch (err) {
      setDialogError(err instanceof Error ? err.message : t('Could not import.', 'Hindi ma-import.'));
    } finally {
      setSaving(false);
      await load();
    }
  };

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return stories.filter(
      (s) =>
        (!mineOnly || s.pitchedById === currentUserId || s.claimedById === currentUserId) &&
        (!q || `${s.title} ${s.angle} ${s.format} ${s.sources} ${s.pitchedByName} ${s.claimedByName}`.toLowerCase().includes(q))
    );
  }, [stories, query, mineOnly, currentUserId]);

  const columns: { id: ColumnId; label: string; hint: string; empty: string }[] = [
    {
      id: 'pitched',
      label: t('Pitches', 'Mga pitch'),
      hint: t('Waiting for an editor', 'Naghihintay sa editor'),
      empty: t('No pitches waiting.', 'Walang naghihintay na pitch.'),
    },
    {
      id: 'open',
      label: t('Open to claim', 'Pwedeng kunin'),
      hint: t('Approved, needs a writer', 'Aprubado, kailangan ng writer'),
      empty: t('Nothing to claim right now.', 'Wala pang pwedeng kunin.'),
    },
    {
      id: 'progress',
      label: t('In progress', 'Sinusulat'),
      hint: t('Someone is on it', 'May gumagawa na'),
      empty: t('No stories in progress.', 'Wala pang sinusulat.'),
    },
    {
      id: 'published',
      label: t('Published', 'Nai-publish'),
      hint: t('Live on the site', 'Nasa site na'),
      empty: t('Nothing published from the board yet.', 'Wala pang nai-publish mula sa board.'),
    },
  ];

  const declined = visible.filter((s) => s.status === 'declined');

  const formatDate = (value: string) => {
    const date = new Date(`${value.replace(' ', 'T')}Z`);
    return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString(isEn ? 'en-PH' : 'fil-PH', { month: 'short', day: 'numeric' });
  };

  const categoryLabel = (slug: string) => {
    const meta = CATEGORIES.find((c) => c.slug === slug);
    return meta ? pickLang(meta.label, lang) : slug;
  };

  const progressLabel = (s: Story) => {
    if (s.articleStatus === 'draft') return t('Draft started', 'May draft na');
    if (s.articleStatus === 'pending_review') return t('In review', 'Nire-review');
    if (s.articleStatus === 'ready_to_publish') return t('Ready to publish', 'Handa nang i-publish');
    if (s.articleStatus === 'published') return t('Published', 'Nai-publish');
    return t('No draft yet', 'Wala pang draft');
  };

  const renderCard = (s: Story) => {
    const busy = busyId === s.id;
    const isMine = s.claimedById === currentUserId;
    const ownPitch = s.pitchedById === currentUserId && (s.status === 'pitched' || s.status === 'declined');
    const published = s.articleStatus === 'published';
    const asking = prompt?.id === s.id ? prompt.kind : null;
    const tags = [s.format, s.category && categoryLabel(s.category)].filter(Boolean);
    const ask = (kind: 'decline' | 'release' | 'delete') => {
      setDeclineNote('');
      setPrompt({ id: s.id, kind });
    };

    return (
      <li key={s.id}>
        <article
          aria-busy={busy}
          style={{ border: '1px solid #D4D4D4', borderLeft: isMine ? `3px solid ${ACCENT}` : '1px solid #D4D4D4', background: '#fff', padding: 14 }}
        >
          {tags.length > 0 && <p style={{ margin: '0 0 5px', fontSize: 12, color: '#595959' }}>{tags.join(' · ')}</p>}
          <h4 style={{ margin: 0, fontSize: 16, fontWeight: 600, lineHeight: 1.3, color: '#111', overflowWrap: 'anywhere' }}>{s.title}</h4>
          {s.angle && (
            <p style={{ margin: '6px 0 0', fontSize: 14, lineHeight: 1.45, color: '#333', overflowWrap: 'anywhere' }}>{s.angle}</p>
          )}
          {s.sources && (
            <details open={s.status === 'open' && s.sources.includes(SHEET_WRITER)} style={{ marginTop: 8, fontSize: 13, color: '#333' }}>
              <summary style={{ cursor: 'pointer', color: ACCENT, fontWeight: 600 }}>{t('Notes and sources', 'Notes at source')}</summary>
              <p style={{ margin: '6px 0 0', lineHeight: 1.5, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{s.sources}</p>
            </details>
          )}

          <p style={{ margin: '10px 0 0', fontSize: 13, lineHeight: 1.45, color: '#595959' }}>
            {s.status === 'claimed' ? (
              <>
                <strong style={{ color: '#111' }}>{isMine ? t('You', 'Ikaw') : s.claimedByName}</strong>
                {' · '}
                {progressLabel(s)}
                {!published && s.claimedAt && ` · ${t('since', 'mula')} ${formatDate(s.claimedAt)}`}
              </>
            ) : (
              <>
                {s.status === 'open' ? t('Idea from', 'Ideya ni') : t('Pitched by', 'Pitch ni')}{' '}
                {s.pitchedById === currentUserId ? t('you', 'iyo') : s.pitchedByName}
                {` · ${formatDate(s.createdAt)}`}
                {s.status === 'pitched' && s.wantsToWrite && (
                  <span style={{ display: 'block', color: '#111' }}>{t('Wants to write it', 'Gusto niya itong isulat')}</span>
                )}
              </>
            )}
          </p>
          {s.status === 'declined' && (
            <p style={{ margin: '6px 0 0', fontSize: 13, lineHeight: 1.45, color: '#333', overflowWrap: 'anywhere' }}>
              {t('Declined by', 'Tinanggihan ni')} {s.reviewedBy}
              {s.reviewNote && `: ${s.reviewNote}`}
            </p>
          )}

          {asking ? (
            <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid #E5E5E5' }}>
              {asking === 'decline' ? (
                <>
                  <label htmlFor={`decline-${s.id}`} style={labelStyle}>
                    {t('Reason (the writer will see this)', 'Dahilan (makikita ito ng writer)')}
                  </label>
                  <textarea
                    id={`decline-${s.id}`}
                    autoFocus
                    rows={3}
                    maxLength={LIMITS.note}
                    value={declineNote}
                    onChange={(e) => setDeclineNote(e.target.value)}
                    style={{ ...fieldStyle, fontSize: 14, resize: 'vertical' }}
                  />
                </>
              ) : (
                <p style={{ margin: 0, fontSize: 13, lineHeight: 1.45 }}>
                  {asking === 'release'
                    ? s.articleSlug
                      ? t(
                          'Release this story? Another writer can claim it. The draft stays in the Archive.',
                          'Bitawan ang istorya? Pwede na itong kunin ng iba. Mananatili ang draft sa Arkibo.'
                        )
                      : t('Release this story? Another writer can claim it.', 'Bitawan ang istorya? Pwede na itong kunin ng iba.')
                    : s.articleSlug
                      ? t('Remove this card? The article itself is not deleted.', 'Alisin ang card? Hindi mabubura ang artikulo.')
                      : t('Remove this card? This cannot be undone.', 'Alisin ang card? Hindi na ito maibabalik.')}
                </p>
              )}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void (asking === 'decline'
                      ? run(s, 'decline', t('Pitch declined.', 'Tinanggihan ang pitch.'), { note: declineNote })
                      : asking === 'release'
                        ? run(s, 'release', t('Story released.', 'Binitawan ang istorya.'))
                        : run(s, 'delete', t('Card removed.', 'Inalis ang card.')))
                  }
                  style={buttonStyle('danger', busy)}
                >
                  {asking === 'decline' ? t('Decline pitch', 'Tanggihan') : asking === 'release' ? t('Release', 'Bitawan') : t('Remove', 'Alisin')}
                </button>
                <button type="button" disabled={busy} onClick={closePrompt} style={buttonStyle('plain', busy)}>
                  {t('Cancel', 'Kanselahin')}
                </button>
              </div>
            </div>
          ) : (
            <div className="story-card-actions">
              {isEditor && (s.status === 'pitched' || s.status === 'declined') && (
                <button type="button" disabled={busy} onClick={() => void run(s, 'approve', t('Pitch approved.', 'Aprubado ang pitch.'))} style={buttonStyle('primary', busy)}>
                  {t('Approve', 'Aprubahan')}
                </button>
              )}
              {isEditor && s.status === 'pitched' && (
                <button type="button" disabled={busy} onClick={() => ask('decline')} style={buttonStyle('plain', busy)}>
                  {t('Decline', 'Tanggihan')}
                </button>
              )}
              {canWrite && s.status === 'open' && (
                <button type="button" disabled={busy} onClick={() => void run(s, 'claim', t('It is yours. Start the draft when you are ready.', 'Sa iyo na ito. Simulan ang draft kapag handa ka na.'))} style={buttonStyle('primary', busy)}>
                  {t('Claim story', 'Kunin ang istorya')}
                </button>
              )}
              {isMine && canWrite && s.status === 'claimed' && !s.articleSlug && (
                <button type="button" disabled={busy} onClick={() => void run(s, 'start_draft', '')} style={buttonStyle('primary', busy)}>
                  {t('Start draft', 'Simulan ang draft')}
                </button>
              )}
              {s.articleSlug && !published && canWrite && (isMine || isEditor) && (
                <button type="button" disabled={busy} onClick={() => void openDraft(s)} style={buttonStyle(isMine ? 'primary' : 'plain', busy)}>
                  {t('Open draft', 'Buksan ang draft')}
                </button>
              )}
              {published && (
                <button type="button" onClick={() => onOpenArticle(s.articleSlug)} style={buttonStyle('plain')}>
                  {t('Read article', 'Basahin')}
                </button>
              )}
              {s.status === 'claimed' && !published && (isMine || isEditor) && (
                <button type="button" disabled={busy} onClick={() => ask('release')} style={buttonStyle('plain', busy)}>
                  {t('Release', 'Bitawan')}
                </button>
              )}
              {!published && (isEditor || (ownPitch && s.status === 'pitched')) && (
                <button type="button" disabled={busy} onClick={() => openForm(s)} style={buttonStyle('quiet', busy)}>
                  {t('Edit', 'I-edit')}
                </button>
              )}
              {(isEditor || ownPitch) && (
                <button type="button" disabled={busy} onClick={() => ask('delete')} style={buttonStyle('quietDanger', busy)}>
                  {!isEditor && s.status === 'pitched' ? t('Withdraw', 'Bawiin') : t('Remove', 'Alisin')}
                </button>
              )}
            </div>
          )}
        </article>
      </li>
    );
  };

  return (
    <section aria-label={t('Story board', 'Story board')}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 18 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 14, flex: '1 1 320px' }}>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('Search stories', 'Maghanap')}
            aria-label={t('Search stories or writers', 'Maghanap ng istorya o writer')}
            style={{ ...fieldStyle, flex: '1 1 200px', maxWidth: 320, fontSize: 14 }}
          />
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 36, fontSize: 14, cursor: 'pointer' }}>
            <input type="checkbox" checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} style={{ width: 18, height: 18, accentColor: ACCENT }} />
            {t('Only mine', 'Akin lang')}
          </label>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {isEditor && (
            <button
              type="button"
              onClick={() => {
                setDialogError('');
                setDialog({ kind: 'import' });
              }}
              style={{ ...buttonStyle('plain'), minHeight: 42 }}
            >
              {t('Import from sheet', 'Mag-import mula sa sheet')}
            </button>
          )}
          <button type="button" onClick={() => openForm(null)} style={{ ...buttonStyle('primary'), minHeight: 42, padding: '0 18px' }}>
            {isEditor ? t('Add a story', 'Magdagdag ng istorya') : t('Pitch a story', 'Mag-pitch ng istorya')}
          </button>
        </div>
      </div>

      <div aria-live="polite">
        {error && (
          <p role="alert" style={{ margin: '0 0 16px', padding: '10px 14px', border: `1px solid ${DANGER}`, background: '#FEF2F2', color: DANGER, fontSize: 14 }}>
            {error}
          </p>
        )}
        {!error && notice && (
          <p style={{ margin: '0 0 16px', padding: '10px 14px', border: '1px solid #BFD0F2', background: '#F3F7FF', color: '#0A3796', fontSize: 14 }}>{notice}</p>
        )}
      </div>

      {loading && stories.length === 0 ? (
        <p style={{ fontSize: 14, color: '#555' }}>{t('Loading the story board…', 'Nilo-load ang story board…')}</p>
      ) : (
        <>
          <div className="story-board-tabs" role="group" aria-label={t('Choose a column', 'Pumili ng column')}>
            {columns.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={mobileColumn === c.id}
                onClick={() => setMobileColumn(c.id)}
                style={{ ...buttonStyle(mobileColumn === c.id ? 'primary' : 'plain'), minHeight: 44 }}
              >
                {c.label} ({visible.filter((s) => columnOf(s) === c.id).length})
              </button>
            ))}
          </div>
          <div className="story-board">
            {columns.map((c) => {
              const all = visible.filter((s) => columnOf(s) === c.id);
              if (c.id === 'published') all.reverse();
              const cards = c.id === 'published' && !showAllPublished ? all.slice(0, PUBLISHED_PREVIEW) : all;
              return (
                <section key={c.id} aria-label={c.label} data-active={mobileColumn === c.id} className="story-board-column">
                  <div style={{ paddingBottom: 10, marginBottom: 12, borderBottom: '2px solid #111' }}>
                    <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>
                      {c.label} <span style={{ fontWeight: 400, color: '#595959' }}>{all.length}</span>
                    </h3>
                    <p style={{ margin: '2px 0 0', fontSize: 13, color: '#595959' }}>{c.hint}</p>
                  </div>
                  {cards.length === 0 ? (
                    <p style={{ margin: 0, fontSize: 14, color: '#595959' }}>
                      {query || mineOnly ? t('No matches here.', 'Walang tugma rito.') : c.empty}
                    </p>
                  ) : (
                    <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 12 }}>{cards.map(renderCard)}</ul>
                  )}
                  {all.length > cards.length && (
                    <button type="button" onClick={() => setShowAllPublished(true)} style={{ ...buttonStyle('plain'), marginTop: 12 }}>
                      {t(`Show all ${all.length}`, `Ipakita lahat (${all.length})`)}
                    </button>
                  )}
                </section>
              );
            })}
          </div>
          {declined.length > 0 && (
            <details style={{ marginTop: 28, borderTop: '1px solid #E5E5E5', paddingTop: 14 }}>
              <summary style={{ cursor: 'pointer', fontSize: 14, fontWeight: 600 }}>
                {t(`Declined pitches (${declined.length})`, `Mga tinanggihang pitch (${declined.length})`)}
              </summary>
              <ul className="story-board-declined">{declined.map(renderCard)}</ul>
            </details>
          )}
        </>
      )}

      {dialog?.kind === 'form' && (
        <Dialog
          title={dialog.story ? t('Edit story', 'I-edit ang istorya') : isEditor ? t('Add a story', 'Magdagdag ng istorya') : t('Pitch a story', 'Mag-pitch ng istorya')}
          busy={saving}
          onClose={closeDialog}
        >
          <form onSubmit={submitForm} style={{ display: 'grid', gap: 16 }}>
            <div>
              <label htmlFor="story-title" style={labelStyle}>{t('Working title', 'Pansamantalang pamagat')}</label>
              <input id="story-title" required maxLength={LIMITS.title} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} style={fieldStyle} />
            </div>
            <div>
              <label htmlFor="story-angle" style={labelStyle}>{t('What is it about?', 'Tungkol saan ito?')}</label>
              <textarea
                id="story-angle"
                required={!dialog.story}
                rows={3}
                maxLength={LIMITS.angle}
                value={form.angle}
                onChange={(e) => setForm({ ...form, angle: e.target.value })}
                placeholder={t('One or two sentences, in plain words', 'Isa o dalawang pangungusap, sa simpleng salita')}
                style={{ ...fieldStyle, resize: 'vertical' }}
              />
            </div>
            <div className="write-two-col">
              <div>
                <label htmlFor="story-category" style={labelStyle}>{t('Category (optional)', 'Kategorya (opsyonal)')}</label>
                <select id="story-category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} style={fieldStyle}>
                  <option value="">{t('Not sure yet', 'Hindi pa sigurado')}</option>
                  {CATEGORIES.map((c) => (
                    <option key={c.slug} value={c.slug}>{pickLang(c.label, lang)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="story-format" style={labelStyle}>{t('Format (optional)', 'Format (opsyonal)')}</label>
                <input id="story-format" list="story-formats" maxLength={LIMITS.format} value={form.format} onChange={(e) => setForm({ ...form, format: e.target.value })} style={fieldStyle} />
                <datalist id="story-formats">{FORMATS.map((f) => <option key={f} value={f} />)}</datalist>
              </div>
            </div>
            <div>
              <label htmlFor="story-sources" style={labelStyle}>{t('Notes and sources (optional)', 'Notes at source (opsyonal)')}</label>
              <textarea
                id="story-sources"
                rows={3}
                maxLength={LIMITS.sources}
                value={form.sources}
                onChange={(e) => setForm({ ...form, sources: e.target.value })}
                placeholder={t('Links, people to interview, data to check', 'Mga link, makakapanayam, datos na titingnan')}
                style={{ ...fieldStyle, resize: 'vertical' }}
              />
            </div>
            {!dialog.story && canWrite && (
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 15, cursor: 'pointer' }}>
                <input type="checkbox" checked={form.wantsToWrite} onChange={(e) => setForm({ ...form, wantsToWrite: e.target.checked })} style={{ width: 18, height: 18, accentColor: ACCENT }} />
                {t('I want to write this one', 'Ako ang gustong magsulat nito')}
              </label>
            )}
            {dialogError && <p role="alert" style={{ margin: 0, color: DANGER, fontSize: 14 }}>{dialogError}</p>}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button type="submit" disabled={saving} style={{ ...buttonStyle('primary', saving), minHeight: 44, padding: '0 20px' }}>
                {dialog.story ? t('Save changes', 'I-save') : isEditor ? t('Add story', 'Idagdag') : t('Send pitch', 'Ipadala ang pitch')}
              </button>
              <button type="button" disabled={saving} onClick={closeDialog} style={{ ...buttonStyle('plain', saving), minHeight: 44 }}>
                {t('Cancel', 'Kanselahin')}
              </button>
            </div>
          </form>
        </Dialog>
      )}

      {dialog?.kind === 'import' && (
        <Dialog title={t('Import from sheet', 'Mag-import mula sa sheet')} busy={saving} onClose={closeDialog}>
          <form onSubmit={submitImport} style={{ display: 'grid', gap: 14 }}>
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: '#333' }}>
              {t(
                'Copy the rows from your spreadsheet, including the header row, and paste them here. Stories already on the board are skipped.',
                'Kopyahin ang mga row sa spreadsheet, kasama ang header row, at i-paste dito. Lalaktawan ang mga istoryang nasa board na.'
              )}
            </p>
            <div>
              <label htmlFor="story-sheet" style={labelStyle}>{t('Spreadsheet rows', 'Mga row mula sa spreadsheet')}</label>
              <textarea
                id="story-sheet"
                rows={8}
                value={sheetText}
                onChange={(e) => setSheetText(e.target.value)}
                style={{ ...fieldStyle, fontSize: 13, resize: 'vertical', whiteSpace: 'pre', overflowX: 'auto' }}
              />
            </div>
            <div aria-live="polite" style={{ fontSize: 14 }}>
              {sheetStories === null ? (
                <p style={{ margin: 0, color: DANGER }}>
                  {t(
                    'No title column found. Include the header row, with a column named "Title" or "Story angle".',
                    'Walang nakitang title column. Isama ang header row na may column na "Title" o "Story angle".'
                  )}
                </p>
              ) : sheetStories.length > 0 ? (
                <p style={{ margin: 0 }}>
                  {t(`${sheetStories.length} ${sheetStories.length === 1 ? 'story' : 'stories'} found. First: `, `${sheetStories.length} istorya ang nakita. Una: `)}
                  <strong>{sheetStories[0].title}</strong>
                </p>
              ) : null}
            </div>
            {dialogError && <p role="alert" style={{ margin: 0, color: DANGER, fontSize: 14 }}>{dialogError}</p>}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button type="submit" disabled={saving || !sheetStories?.length} style={{ ...buttonStyle('primary', saving), minHeight: 44, padding: '0 20px', ...(sheetStories?.length ? {} : { opacity: 0.45, cursor: 'not-allowed' }) }}>
                {saving ? t('Importing…', 'Ini-import…') : t('Import stories', 'I-import')}
              </button>
              <button type="button" disabled={saving} onClick={closeDialog} style={{ ...buttonStyle('plain', saving), minHeight: 44 }}>
                {t('Cancel', 'Kanselahin')}
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </section>
  );
}
