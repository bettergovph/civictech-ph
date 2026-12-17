import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Lang } from '../data/i18n';
import {
  PREFIX_LENGTH,
  locateQuote,
  segmentParagraph,
  snapToWords,
  splitParagraphs,
  trimRange,
  type Highlight,
  type TextRange,
} from '../lib/reviewAnchors';

const ACCENT = '#0A44BD';
const AMBER = '#B45309';
const QUOTE_LIMIT = 500;
const COMMENT_LIMIT = 2000;
const PENDING_ID = '__pending';

export interface ReviewComment {
  id: string;
  parentId: string | null;
  quote: string;
  quotePrefix: string;
  body: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  status: 'open' | 'resolved';
  resolvedBy: string;
  resolvedAt: string;
  createdAt: string;
}

interface Props {
  lang: Lang;
  article: { slug: string; title: string; body: string; status: string };
  currentUserId: string;
  isAdmin: boolean;
  /** Reviewers, editors and admins can start new highlight comments. */
  canStartComments: boolean;
  getToken: () => Promise<string | null>;
  onClose: (changed: boolean) => void;
}

type Filter = 'open' | 'resolved';

function formatTime(value: string, isEn: boolean) {
  const date = new Date(value.includes('T') ? value : `${value.replace(' ', 'T')}Z`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(isEn ? 'en-PH' : 'fil-PH', { dateStyle: 'medium', timeStyle: 'short' });
}

export function ReviewCommentsPanel({
  lang,
  article,
  currentUserId,
  isAdmin,
  canStartComments,
  getToken,
  onClose,
}: Props) {
  const isEn = lang === 'en';
  const [comments, setComments] = useState<ReviewComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<Filter>('open');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selection, setSelection] = useState<TextRange | null>(null);
  const [draft, setDraft] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const changedRef = useRef(false);
  const pressedBackdropRef = useRef(false);
  const textRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const body = article.body;
  const canComment = canStartComments && article.status !== 'published';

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
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string } & Record<string, unknown>;
      if (!res.ok || !data.ok) throw new Error(data.error || (isEn ? 'Something went wrong.' : 'May nangyaring mali.'));
      return data;
    },
    [getToken, isEn]
  );

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await request('GET', `/api/article-comments?slug=${encodeURIComponent(article.slug)}`);
      setComments((data.comments as ReviewComment[]) ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [article.slug, request]);

  useEffect(() => {
    void load();
  }, [load]);

  const close = useCallback(() => onClose(changedRef.current), [onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, close]);

  const threads = useMemo(() => comments.filter((c) => !c.parentId), [comments]);
  const repliesByParent = useMemo(() => {
    const map = new Map<string, ReviewComment[]>();
    for (const c of comments) {
      if (!c.parentId) continue;
      map.set(c.parentId, [...(map.get(c.parentId) ?? []), c]);
    }
    return map;
  }, [comments]);
  const anchors = useMemo(() => {
    const map = new Map<string, TextRange | null>();
    for (const t of threads) map.set(t.id, locateQuote(body, t.quote, t.quotePrefix));
    return map;
  }, [body, threads]);

  const openCount = threads.filter((t) => t.status === 'open').length;
  const resolvedCount = threads.length - openCount;
  const visibleThreads = threads.filter((t) => t.status === filter);

  const highlights: Highlight[] = useMemo(() => {
    const list: Highlight[] = [];
    for (const t of threads) {
      const range = anchors.get(t.id);
      if (!range || (t.status !== 'open' && t.id !== activeId)) continue;
      list.push({ id: t.id, ...range });
    }
    // Draw the active comment on top of overlapping ones, and the pending selection above all.
    list.sort((a, b) => (a.id === activeId ? -1 : b.id === activeId ? 1 : 0));
    if (selection) list.unshift({ id: PENDING_ID, ...selection });
    return list;
  }, [activeId, anchors, selection, threads]);

  const paragraphs = useMemo(() => splitParagraphs(body), [body]);
  const segmentsByParagraph = useMemo(
    () => paragraphs.map((p) => segmentParagraph(p, highlights)),
    [highlights, paragraphs]
  );

  const offsetOf = (node: Node, offset: number): number | null => {
    const el = node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement;
    const p = el?.closest('[data-start]');
    if (!p || !textRef.current?.contains(p)) return null;
    const range = document.createRange();
    range.selectNodeContents(p);
    range.setEnd(node, offset);
    return Number(p.getAttribute('data-start')) + range.toString().length;
  };

  const captureSelection = () => {
    if (!canComment) return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (!textRef.current?.contains(range.commonAncestorContainer)) return;
    const start = offsetOf(range.startContainer, range.startOffset);
    const end = offsetOf(range.endContainer, range.endOffset);
    if (start === null || end === null) return;
    const trimmed = trimRange(body, { start: Math.min(start, end), end: Math.max(start, end) });
    if (!trimmed) return;
    setSelection(snapToWords(body, trimmed));
    setActiveId(null);
    setError(null);
  };

  // Phones and tablets don't fire mouseup when the selection handles move, so watch the selection there.
  const coarsePointer = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
  const captureRef = useRef(captureSelection);
  captureRef.current = captureSelection;
  useEffect(() => {
    if (!coarsePointer) return;
    let timer: number | undefined;
    const onChange = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => captureRef.current(), 400);
    };
    document.addEventListener('selectionchange', onChange);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('selectionchange', onChange);
    };
  }, [coarsePointer]);

  const selectedQuote = selection ? body.slice(selection.start, selection.end) : '';
  const quoteTooLong = selectedQuote.length > QUOTE_LIMIT;

  const addComment = async () => {
    if (!selection || !draft.trim() || quoteTooLong) return;
    setBusy(true);
    setError(null);
    try {
      const data = await request('POST', '/api/article-comments', {
        slug: article.slug,
        quote: selectedQuote,
        quotePrefix: body.slice(Math.max(0, selection.start - PREFIX_LENGTH), selection.start),
        comment: draft.trim(),
      });
      const created = data.comment as ReviewComment;
      setComments((prev) => [...prev, created]);
      changedRef.current = true;
      setSelection(null);
      setDraft('');
      setFilter('open');
      setActiveId(created.id);
      window.getSelection()?.removeAllRanges();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const reply = async (parentId: string) => {
    const text = (replyDrafts[parentId] || '').trim();
    if (!text) return;
    setBusy(true);
    setError(null);
    try {
      const data = await request('POST', '/api/article-comments', { parentId, comment: text });
      setComments((prev) => [...prev, data.comment as ReviewComment]);
      setReplyDrafts((prev) => ({ ...prev, [parentId]: '' }));
      changedRef.current = true;
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const setResolved = async (commentId: string, resolved: boolean) => {
    setBusy(true);
    setError(null);
    try {
      const data = await request('PATCH', '/api/article-comments', { commentId, resolved });
      const updated = data.comment as ReviewComment;
      setComments((prev) => prev.map((c) => (c.id === commentId ? updated : c)));
      changedRef.current = true;
      if (resolved && activeId === commentId) setActiveId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (comment: ReviewComment) => {
    const message = comment.parentId
      ? isEn
        ? 'Delete this reply?'
        : 'Tanggalin ang sagot na ito?'
      : isEn
        ? 'Delete this comment and its replies?'
        : 'Tanggalin ang komentong ito at ang mga sagot?';
    if (!window.confirm(message)) return;
    setBusy(true);
    setError(null);
    try {
      await request('DELETE', `/api/article-comments?id=${encodeURIComponent(comment.id)}`);
      setComments((prev) => prev.filter((c) => c.id !== comment.id && c.parentId !== comment.id));
      changedRef.current = true;
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const focusThread = (id: string, from: 'text' | 'list') => {
    setActiveId(id);
    setSelection(null);
    const thread = threads.find((t) => t.id === id);
    if (thread && thread.status !== filter) setFilter(thread.status);
    window.requestAnimationFrame(() => {
      const target =
        from === 'text'
          ? listRef.current?.querySelector(`[data-thread="${id}"]`)
          : textRef.current?.querySelector(`[data-highlight="${id}"]`);
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  };

  const canDelete = (c: ReviewComment) => isAdmin || c.authorId === currentUserId;

  const smallButton = (color: string) => ({
    padding: 0,
    border: 'none',
    background: 'transparent',
    color,
    cursor: busy ? 'default' : 'pointer',
    fontWeight: 600,
    fontSize: 12,
  });

  const textareaStyle = {
    width: '100%',
    boxSizing: 'border-box' as const,
    border: '1px solid #CCC',
    padding: '8px 10px',
    fontSize: 16,
    fontFamily: 'inherit',
    lineHeight: 1.45,
    resize: 'vertical' as const,
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-comments-title"
      // Close only on a full click on the backdrop, not when a text selection ends there.
      onMouseDown={(e) => {
        pressedBackdropRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (pressedBackdropRef.current && e.target === e.currentTarget && !busy) close();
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
      <style>{`
        .review-comments-grid { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); flex: 1; min-height: 0; }
        .review-comments-grid > * { min-height: 0; overflow-y: auto; }
        .review-comments-text { border-right: 1px solid #E5E5E5; }
        .review-comments-text mark { cursor: pointer; color: inherit; padding: 1px 0; }
        @media (max-width: 760px) {
          .review-comments-grid { grid-template-columns: 1fr; grid-template-rows: minmax(0, 1fr) minmax(0, 1fr); }
          .review-comments-text { border-right: none; border-bottom: 1px solid #E5E5E5; }
        }
      `}</style>
      <div
        onMouseUp={captureSelection}
        style={{
          width: '100%',
          maxWidth: 1120,
          height: 'min(860px, calc(100vh - 32px))',
          background: '#fff',
          border: '2px solid #111',
          boxShadow: '0 20px 48px rgba(0, 0, 0, 0.2)',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <header
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 16,
            padding: '16px 20px',
            borderBottom: '1px solid #E5E5E5',
          }}
        >
          <div style={{ minWidth: 0 }}>
            <p
              style={{
                margin: '0 0 4px',
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                color: ACCENT,
              }}
            >
              {isEn ? 'Review comments' : 'Mga komento sa review'} ·{' '}
              {isEn ? `${openCount} open` : `${openCount} bukas`}
            </p>
            <h2
              id="review-comments-title"
              style={{ margin: 0, fontFamily: 'var(--font-sans)', fontSize: 20, fontWeight: 600, lineHeight: 1.2 }}
            >
              {article.title || (isEn ? '(Untitled)' : '(Walang pamagat)')}
            </h2>
          </div>
          <button
            type="button"
            onClick={close}
            disabled={busy}
            aria-label={isEn ? 'Close' : 'Isara'}
            style={{
              flexShrink: 0,
              minHeight: 36,
              padding: '0 14px',
              border: '1px solid #111',
              background: '#fff',
              fontWeight: 600,
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            {isEn ? 'Close' : 'Isara'}
          </button>
        </header>

        <div className="review-comments-grid">
          <div className="review-comments-text" style={{ padding: '16px 20px' }}>
            <p style={{ margin: '0 0 12px', fontSize: 12, color: '#666' }}>
              {canComment
                ? isEn
                  ? 'Select any text below to comment on it.'
                  : 'Pumili ng teksto sa ibaba para magkomento.'
                : article.status === 'published' && canStartComments
                  ? isEn
                    ? 'This article is published. New comments can only be added before publishing.'
                    : 'Nai-publish na ito. Bago i-publish lang puwedeng magdagdag ng komento.'
                  : isEn
                    ? 'Highlights show the text reviewers commented on. Click one to see the comment.'
                    : 'Ipinapakita ng highlight ang tekstong kinomentohan. I-click para makita ang komento.'}
            </p>
            <div
              ref={textRef}
              style={{ fontFamily: 'var(--font-serif, Georgia, serif)', fontSize: 16, lineHeight: 1.65, color: '#222' }}
            >
              {paragraphs.length === 0 && (
                <p style={{ color: '#888' }}>{isEn ? 'This article has no text yet.' : 'Wala pang teksto.'}</p>
              )}
              {paragraphs.map((p, index) => (
                <p key={p.start} data-start={p.start} style={{ margin: '0 0 14px', whiteSpace: 'pre-wrap' }}>
                  {segmentsByParagraph[index].map((seg, i) =>
                    seg.highlightId === PENDING_ID ? (
                      <mark key={i} style={{ background: '#DBE6FB', borderBottom: `2px solid ${ACCENT}`, cursor: 'text' }}>
                        {seg.text}
                      </mark>
                    ) : seg.highlightId ? (
                      <mark
                        key={i}
                        data-highlight={seg.highlightId}
                        onClick={() => focusThread(seg.highlightId!, 'text')}
                        style={{
                          background: seg.highlightId === activeId ? '#FCD34D' : '#FEF3C7',
                          borderBottom: `2px solid ${seg.highlightId === activeId ? AMBER : '#F59E0B'}`,
                        }}
                      >
                        {seg.text}
                      </mark>
                    ) : (
                      <span key={i}>{seg.text}</span>
                    )
                  )}
                </p>
              ))}
            </div>
          </div>

          <div ref={listRef} style={{ padding: '16px 20px', background: '#FAFAFA' }}>
            {error && (
              <p
                role="alert"
                style={{
                  margin: '0 0 12px',
                  padding: '8px 10px',
                  background: '#FEF2F2',
                  borderLeft: '3px solid #C62828',
                  color: '#7F1D1D',
                  fontSize: 13,
                }}
              >
                {error}
              </p>
            )}

            {selection && (
              <div style={{ marginBottom: 16, padding: 12, background: '#fff', border: `1px solid ${ACCENT}` }}>
                <p style={{ margin: '0 0 6px', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: ACCENT }}>
                  {isEn ? 'New comment' : 'Bagong komento'}
                </p>
                <blockquote
                  style={{
                    margin: '0 0 8px',
                    padding: '4px 8px',
                    borderLeft: '3px solid #F59E0B',
                    background: '#FFFBEB',
                    fontSize: 13,
                    color: '#444',
                    whiteSpace: 'pre-wrap',
                    maxHeight: 96,
                    overflow: 'hidden',
                  }}
                >
                  {selectedQuote}
                </blockquote>
                {quoteTooLong ? (
                  <p style={{ margin: '0 0 8px', fontSize: 12, color: '#C62828' }}>
                    {isEn
                      ? `Highlight a shorter passage (at most ${QUOTE_LIMIT} characters).`
                      : `Pumili ng mas maikling bahagi (hanggang ${QUOTE_LIMIT} karakter).`}
                  </p>
                ) : (
                  <textarea
                    autoFocus={!coarsePointer}
                    rows={3}
                    maxLength={COMMENT_LIMIT}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={isEn ? 'What should the writer change here?' : 'Ano ang dapat baguhin dito?'}
                    style={textareaStyle}
                  />
                )}
                <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                  <button
                    type="button"
                    disabled={busy || !draft.trim() || quoteTooLong}
                    onClick={() => void addComment()}
                    style={{
                      minHeight: 34,
                      padding: '0 14px',
                      border: 'none',
                      background: busy || !draft.trim() || quoteTooLong ? '#9CA3AF' : ACCENT,
                      color: '#fff',
                      fontWeight: 600,
                      fontSize: 13,
                      cursor: busy || !draft.trim() || quoteTooLong ? 'default' : 'pointer',
                    }}
                  >
                    {isEn ? 'Comment' : 'Magkomento'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setSelection(null);
                      setDraft('');
                      window.getSelection()?.removeAllRanges();
                    }}
                    style={{ ...smallButton('#444'), fontSize: 13 }}
                  >
                    {isEn ? 'Cancel' : 'Kanselahin'}
                  </button>
                </div>
              </div>
            )}

            <div role="tablist" style={{ display: 'flex', gap: 0, marginBottom: 12 }}>
              {(['open', 'resolved'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  role="tab"
                  aria-selected={filter === f}
                  onClick={() => setFilter(f)}
                  style={{
                    minHeight: 32,
                    padding: '0 12px',
                    border: '1px solid #111',
                    marginLeft: f === 'resolved' ? -1 : 0,
                    background: filter === f ? '#111' : '#fff',
                    color: filter === f ? '#fff' : '#111',
                    fontWeight: 600,
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  {f === 'open'
                    ? `${isEn ? 'Open' : 'Bukas'} (${openCount})`
                    : `${isEn ? 'Resolved' : 'Naresolba'} (${resolvedCount})`}
                </button>
              ))}
            </div>

            {loading ? (
              <p style={{ fontSize: 13, color: '#666' }}>{isEn ? 'Loading comments…' : 'Naglo-load…'}</p>
            ) : visibleThreads.length === 0 ? (
              <p style={{ fontSize: 13, color: '#666' }}>
                {filter === 'open'
                  ? isEn
                    ? 'No open comments.'
                    : 'Walang bukas na komento.'
                  : isEn
                    ? 'No resolved comments yet.'
                    : 'Wala pang naresolbang komento.'}
              </p>
            ) : (
              visibleThreads.map((thread) => {
                const anchored = anchors.get(thread.id);
                const replies = repliesByParent.get(thread.id) ?? [];
                const active = thread.id === activeId;
                return (
                  <article
                    key={thread.id}
                    data-thread={thread.id}
                    onClick={() => setActiveId(thread.id)}
                    style={{
                      marginBottom: 12,
                      padding: 12,
                      background: '#fff',
                      border: `1px solid ${active ? AMBER : '#E5E5E5'}`,
                      boxShadow: active ? '0 0 0 1px #B45309' : 'none',
                    }}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (anchored) focusThread(thread.id, 'list');
                      }}
                      title={anchored ? (isEn ? 'Show in article' : 'Ipakita sa artikulo') : undefined}
                      style={{
                        display: 'block',
                        width: '100%',
                        textAlign: 'left',
                        margin: '0 0 8px',
                        padding: '4px 8px',
                        border: 'none',
                        borderLeft: `3px solid ${anchored ? '#F59E0B' : '#9CA3AF'}`,
                        background: anchored ? '#FFFBEB' : '#F3F4F6',
                        fontSize: 13,
                        color: anchored ? '#444' : '#6B7280',
                        textDecoration: anchored ? 'none' : 'line-through',
                        whiteSpace: 'pre-wrap',
                        cursor: anchored ? 'pointer' : 'default',
                        fontFamily: 'inherit',
                      }}
                    >
                      {thread.quote.length > 220 ? `${thread.quote.slice(0, 220)}…` : thread.quote}
                    </button>
                    {!anchored && (
                      <p style={{ margin: '0 0 8px', fontSize: 11, color: '#6B7280' }}>
                        {isEn ? 'This text has since been changed.' : 'Nabago na ang tekstong ito.'}
                      </p>
                    )}
                    {[thread, ...replies].map((c) => (
                      <div key={c.id} style={{ marginTop: c === thread ? 0 : 10, paddingLeft: c === thread ? 0 : 10, borderLeft: c === thread ? 'none' : '2px solid #E5E5E5' }}>
                        <p style={{ margin: '0 0 2px', fontSize: 12 }}>
                          <strong style={{ color: '#111' }}>{c.authorName}</strong>{' '}
                          <span style={{ color: '#888' }}>
                            · {c.authorRole} · {formatTime(c.createdAt, isEn)}
                          </span>
                        </p>
                        <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: '#222', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                          {c.body}
                        </p>
                        {canDelete(c) && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={(e) => {
                              e.stopPropagation();
                              void remove(c);
                            }}
                            style={{ ...smallButton('#C62828'), marginTop: 4, fontSize: 11 }}
                          >
                            {isEn ? 'Delete' : 'Tanggalin'}
                          </button>
                        )}
                      </div>
                    ))}

                    {thread.status === 'resolved' && (
                      <p style={{ margin: '10px 0 0', fontSize: 12, color: '#15803D' }}>
                        {isEn ? 'Resolved by' : 'Naresolba ni'} {thread.resolvedBy}
                        {thread.resolvedAt ? ` · ${formatTime(thread.resolvedAt, isEn)}` : ''}
                      </p>
                    )}

                    {thread.status === 'open' && (
                      <div style={{ marginTop: 10 }} onClick={(e) => e.stopPropagation()}>
                        <textarea
                          rows={2}
                          maxLength={COMMENT_LIMIT}
                          value={replyDrafts[thread.id] || ''}
                          onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [thread.id]: e.target.value }))}
                          placeholder={isEn ? 'Reply…' : 'Sumagot…'}
                          aria-label={isEn ? 'Reply' : 'Sumagot'}
                          style={{ ...textareaStyle, fontSize: 14 }}
                        />
                      </div>
                    )}

                    <div
                      style={{ display: 'flex', gap: 14, marginTop: 8, alignItems: 'center' }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      {thread.status === 'open' && (replyDrafts[thread.id] || '').trim() && (
                        <button type="button" disabled={busy} onClick={() => void reply(thread.id)} style={smallButton(ACCENT)}>
                          {isEn ? 'Reply' : 'Sumagot'}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void setResolved(thread.id, thread.status === 'open')}
                        style={smallButton(thread.status === 'open' ? '#15803D' : AMBER)}
                      >
                        {thread.status === 'open'
                          ? isEn
                            ? 'Mark resolved'
                            : 'Markahang naresolba'
                          : isEn
                            ? 'Reopen'
                            : 'Buksan muli'}
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
