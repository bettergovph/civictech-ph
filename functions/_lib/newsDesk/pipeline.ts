// The scheduled news desk: pulls recent stories from biasd.news, lets the model pick
// the ones that fit CivicTech Journal's beat, and files a short draft for each one
// into the editorial review queue. Nothing is ever published from here: every draft
// is saved as pending_review and needs an editor's approval.
import { ensureReviewColumns, findUniqueSlug, slugify } from '../../api/articles';
import { fetchOutletNames, fetchRecentStories, fetchStory, type FetchLike, type StoryDetail, type StorySummary } from './biasd';
import { ClaudeDrafter, DEFAULT_MODEL, DESK_CATEGORIES, type DeskCategory, type Draft, type Drafter } from './drafter';

export const DESK_AUTHOR_NAME = 'CivicTech Journal Newsroom';
/** Not a mailbox: marks desk drafts as owned by no writer, so only reviewers and editors see them. */
export const DESK_AUTHOR_ID = 'news-desk@civictech.ph';

/** Look back further than the 4-hour schedule so a late or skipped run misses nothing. */
const WINDOW_HOURS = 8;
const MAX_ATTEMPTS = 3;
const DEFAULT_MAX_DRAFTS = 3;
/** Stop starting new drafts after this long, so a run ends well inside the 15-minute cron limit. */
const DEFAULT_TIME_BUDGET_MS = 8 * 60_000;
/** biasd.news categories that are never on the beat; skipped without asking the model. */
const OFF_BEAT_CATEGORIES = new Set(['sports', 'entertainment', 'showbiz', 'lifestyle', 'crime', 'world']);

export interface NewsDeskEnv {
  DB: D1Database;
  ANTHROPIC_API_KEY?: string;
  /** "true" (text or boolean) turns the desk on. Anything else leaves it off. */
  NEWS_DESK_ENABLED?: string | boolean;
  NEWS_DESK_MODEL?: string;
  NEWS_DESK_MAX_DRAFTS?: string;
}

export interface NewsDeskDeps {
  fetch?: FetchLike;
  drafter?: Drafter;
  /** Time used for the story window (tests pin it). */
  now?: number;
  timeBudgetMs?: number;
  log?: (line: string) => void;
}

export interface NewsDeskResult {
  status: 'disabled' | 'missing_key' | 'ok' | 'error';
  candidates: number;
  newStories: number;
  drafted: { storyId: string; slug: string }[];
  failed: { storyId: string; error: string }[];
  error?: string;
}

const ENSURE_TABLE = [
  `CREATE TABLE IF NOT EXISTS news_desk_stories (
    story_id TEXT PRIMARY KEY,
    headline TEXT NOT NULL DEFAULT '',
    decision TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT '',
    editor_notes TEXT NOT NULL DEFAULT '',
    article_slug TEXT NOT NULL DEFAULT '',
    attempts INTEGER NOT NULL DEFAULT 0,
    last_error TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE INDEX IF NOT EXISTS idx_news_desk_stories_decision ON news_desk_stories (decision, updated_at DESC)`,
];

const UPSERT_STORY = `INSERT INTO news_desk_stories (story_id, headline, decision, category, article_slug, attempts, last_error, editor_notes, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
  ON CONFLICT(story_id) DO UPDATE SET headline = excluded.headline, decision = excluded.decision,
    category = excluded.category, article_slug = excluded.article_slug, attempts = excluded.attempts,
    last_error = excluded.last_error, editor_notes = excluded.editor_notes, updated_at = datetime('now')`;

/** Over the per-run limit or out of time: kept as "failed" without using an attempt, so the next run retries it. */
const DEFERRED = 'deferred to a later run';

function maxDrafts(raw: string | undefined): number {
  const n = Number.parseInt(raw || '', 10);
  return Number.isFinite(n) && n >= 1 ? Math.min(n, 10) : DEFAULT_MAX_DRAFTS;
}

function oneLine(text: string, max: number): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, max).trim();
}

/**
 * Strip anything that would render as a link: the newsroom adds the real source links itself.
 * Cleaning repeats until nothing changes, because removing one pattern can join the pieces of
 * another back together, and every square bracket is dropped at the end so no Markdown link survives.
 */
export function cleanBody(text: string): string {
  let out = text.replace(/\r\n?/g, '\n');
  for (let i = 0; i < 10; i++) {
    const next = out
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\{\{[^}]*\}\}/g, '')
      .replace(/https?:\/\/\S+/gi, '')
      .replace(/\bwww\.\S+/gi, '')
      .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '');
    if (next === out) break;
    out = next;
  }
  return out
    .replace(/[[\]]/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function markdownLink(label: string, url: string): string {
  const safeLabel = label.replace(/[[\]]/g, '').replace(/\s+/g, ' ').trim() || url;
  const safeUrl = url.replace(/\(/g, '%28').replace(/\)/g, '%29').replace(/\s/g, '%20');
  return `[${safeLabel}](${safeUrl})`;
}

const MAX_SOURCES = 8;

/** "legazpi.bomboradyo.com" and "bomboradyo.com" are one news site; "abs-cbn.com.ph" keeps three labels. */
function siteOf(url: string): string {
  try {
    const labels = new URL(url).hostname.toLowerCase().replace(/^www\./, '').split('.');
    const keep = labels.length > 2 && /^(com|net|org|gov|edu)$/.test(labels[labels.length - 2]) ? 3 : 2;
    return labels.slice(-keep).join('.');
  } catch {
    return url;
  }
}

/**
 * The articles a draft is written from and cited to: one per outlet, at most MAX_SOURCES, in feed order,
 * taking one per news site first so a network with many stations cannot fill every slot.
 * The model sees only these, so everything it cites appears in the Sources list.
 */
export function pickSources(story: StoryDetail): StoryDetail['articles'] {
  const outlets = new Set<string>();
  const sites = new Set<string>();
  const picked = new Set<StoryDetail['articles'][number]>();
  for (const pass of [0, 1]) {
    for (const a of story.articles) {
      const outlet = a.outlet || a.url;
      if (picked.size >= MAX_SOURCES || outlets.has(outlet) || (pass === 0 && sites.has(siteOf(a.url)))) continue;
      outlets.add(outlet);
      sites.add(siteOf(a.url));
      picked.add(a);
    }
  }
  return story.articles.filter((a) => picked.has(a));
}

export function buildArticleBody(draft: Draft, story: StoryDetail, outletNames: Record<string, string>): string {
  const sources = pickSources(story).map((a) => {
    const outlet = (outletNames[a.outlet] || a.outlet).replace(/[[\]()]/g, '').trim();
    return `- ${markdownLink(a.title, a.url)}${outlet ? ` (${outlet})` : ''}`;
  });
  return [
    cleanBody(draft.body),
    '---',
    '## Sources',
    sources.join('\n'),
    // RichBody shows an italic span as plain text, so the link must sit outside the italics to render as a link.
    '*This brief was drafted with AI assistance from the reports listed above, found through* [biasd.news](https://biasd.news)*, and checked by a CivicTech Journal editor before publication.*',
  ].join('\n\n');
}

/** Returns a reason the draft is unusable, or null if it can go to the review queue. */
export function draftProblem(draft: Draft): string | null {
  if (!oneLine(draft.title, 140)) return 'empty title';
  if (!oneLine(draft.deck, 300)) return 'empty deck';
  if (cleanBody(draft.body).length < 200) return 'body too short';
  return null;
}

/**
 * The model's checklist for the editor (why it picked the story, claims to verify). Kept in
 * news_desk_stories rather than the article's review_note: the review flow shows review_note as a
 * "revision requested" banner and clears it on "Tag ready" or any save.
 */
function editorNotes(draft: Draft, reason: string): string {
  const checks = draft.editorNotes.map((n) => oneLine(n, 300)).filter(Boolean);
  return [reason ? `Why it was picked: ${oneLine(reason, 200)}` : '', ...checks.map((c) => `Verify: ${c}`)]
    .filter(Boolean)
    .join('\n')
    .slice(0, 2000);
}

/** How many of the newsroom's latest articles the pick step checks for stories already covered. */
const COVERED_TITLES = 60;

/** Titles of the newsroom's latest articles in any state (published, in review, drafts), newest first. */
export async function coveredTitles(db: D1Database): Promise<string[]> {
  const { results } = await db
    .prepare(`SELECT title_en FROM articles WHERE title_en != '' ORDER BY created_at DESC, id DESC LIMIT ?`)
    .bind(COVERED_TITLES)
    .all<{ title_en: string }>();
  return (results ?? []).map((r) => oneLine(r.title_en, 200)).filter(Boolean);
}

async function knownStoryIds(db: D1Database, ids: string[]): Promise<Set<string>> {
  const known = new Set<string>();
  for (let i = 0; i < ids.length; i += 50) {
    const chunk = ids.slice(i, i + 50);
    const { results } = await db
      .prepare(`SELECT story_id FROM news_desk_stories WHERE story_id IN (${chunk.map(() => '?').join(', ')})`)
      .bind(...chunk)
      .all<{ story_id: string }>();
    for (const row of results ?? []) known.add(row.story_id);
  }
  return known;
}

export async function runNewsDesk(env: NewsDeskEnv, deps: NewsDeskDeps = {}): Promise<NewsDeskResult> {
  const result: NewsDeskResult = { status: 'ok', candidates: 0, newStories: 0, drafted: [], failed: [] };
  const log = deps.log ?? ((line: string) => console.log(line));
  const finish = (r: NewsDeskResult) => {
    log(`[news-desk] ${JSON.stringify(r)}`);
    return r;
  };

  if (String(env.NEWS_DESK_ENABLED ?? '').trim().toLowerCase() !== 'true') return finish({ ...result, status: 'disabled' });
  const apiKey = (env.ANTHROPIC_API_KEY || '').trim();
  if (!deps.drafter && !apiKey) return finish({ ...result, status: 'missing_key' });

  const fetchImpl: FetchLike = deps.fetch ?? ((input, init) => fetch(input, init));
  const drafter = deps.drafter ?? new ClaudeDrafter(apiKey, (env.NEWS_DESK_MODEL || '').trim() || DEFAULT_MODEL);
  const limit = maxDrafts(env.NEWS_DESK_MAX_DRAFTS);
  const db = env.DB;
  const started = Date.now();
  const timeBudget = deps.timeBudgetMs ?? DEFAULT_TIME_BUDGET_MS;

  try {
    for (const sql of ENSURE_TABLE) await db.prepare(sql).run();
    await ensureReviewColumns(db);

    const recent = (await fetchRecentStories(fetchImpl, WINDOW_HOURS, deps.now)).filter(
      (s) => !OFF_BEAT_CATEGORIES.has(s.category)
    );
    result.candidates = recent.length;
    const known = await knownStoryIds(db, recent.map((s) => s.storyId));
    const fresh = recent.filter((s) => !known.has(s.storyId));
    result.newStories = fresh.length;

    // Ask the model which new stories fit the beat, then remember the rest as skipped.
    const queue: { story: StorySummary; category: DeskCategory; reason: string; attempts: number }[] = [];
    if (fresh.length) {
      const byId = new Map(fresh.map((s) => [s.storyId, s]));
      const picks = await drafter.pickStories(fresh, limit, await coveredTitles(db));
      const picked = new Set<string>();
      const overflow: { story: StorySummary; category: DeskCategory }[] = [];
      for (const p of picks) {
        const story = byId.get(p.storyId);
        if (!story || picked.has(p.storyId) || !DESK_CATEGORIES.includes(p.category)) continue;
        picked.add(p.storyId);
        if (queue.length < limit) queue.push({ story, category: p.category, reason: p.reason, attempts: 0 });
        else overflow.push({ story, category: p.category });
      }
      // On-beat stories beyond this run's limit wait for the next run instead of being dropped.
      if (overflow.length) {
        await db.batch(overflow.map((o) =>
          db.prepare(UPSERT_STORY).bind(o.story.storyId, oneLine(o.story.headline, 300), 'failed', o.category, '', 0, DEFERRED, '')));
      }
      const skipped = fresh.filter((s) => !picked.has(s.storyId));
      const insertSkipped = db.prepare(
        `INSERT OR IGNORE INTO news_desk_stories (story_id, headline, decision) VALUES (?, ?, 'skipped')`
      );
      if (skipped.length) await db.batch(skipped.map((s) => insertSkipped.bind(s.storyId, oneLine(s.headline, 300))));
    }

    // Stories whose draft failed earlier get another try while slots remain.
    if (queue.length < limit) {
      const { results: retries } = await db
        .prepare(
          `SELECT story_id, headline, category, attempts FROM news_desk_stories
           WHERE decision = 'failed' AND attempts < ? AND updated_at >= datetime('now', '-2 days')
           ORDER BY updated_at ASC LIMIT ?`
        )
        .bind(MAX_ATTEMPTS, limit - queue.length)
        .all<{ story_id: string; headline: string; category: string; attempts: number }>();
      for (const r of retries ?? []) {
        if (!DESK_CATEGORIES.includes(r.category as DeskCategory)) continue;
        queue.push({
          story: { storyId: r.story_id, headline: r.headline, category: '', outlets: [], outletCount: 0, lastSeenAt: '' },
          category: r.category as DeskCategory,
          reason: '',
          attempts: r.attempts,
        });
      }
    }

    const outletNames = queue.length ? await fetchOutletNames(fetchImpl) : {};
    for (const item of queue) {
      const { storyId } = item.story;
      if (Date.now() - started > timeBudget) {
        await db.prepare(UPSERT_STORY).bind(storyId, oneLine(item.story.headline, 300), 'failed', item.category, '', item.attempts, DEFERRED, '').run();
        continue;
      }
      try {
        const story = await fetchStory(fetchImpl, storyId);
        if (!story.articles.length) {
          // biasd.news only serves articles it may redistribute; with none, there is nothing to cite.
          await db.prepare(UPSERT_STORY).bind(storyId, oneLine(story.headline, 300), 'skipped', item.category, '', item.attempts, 'no citable articles', '').run();
          continue;
        }
        const cited = { ...story, articles: pickSources(story) };
        const draft = await drafter.writeDraft(cited, item.category, outletNames);
        const problem = draftProblem(draft);
        if (problem) throw new Error(`Unusable draft: ${problem}`);

        const title = oneLine(draft.title, 140);
        const slug = await findUniqueSlug(db, slugify(title) || 'news-desk-brief');
        const kicker = item.category.replace(/-/g, ' ');
        const body = buildArticleBody(draft, cited, outletNames);
        const deck = oneLine(draft.deck, 300);
        // One transaction: the article and the "drafted" mark land together or not at all.
        await db.batch([
          db.prepare(
            `INSERT INTO articles (
               slug, category, kicker_en, kicker_fil, title_en, title_fil, deck_en, deck_fil, body_en, body_fil,
               author_name, author_email, author_bio, status
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', 'pending_review')`
          ).bind(slug, item.category, kicker, kicker, title, title, deck, deck, body, body, DESK_AUTHOR_NAME, DESK_AUTHOR_ID),
          db.prepare(UPSERT_STORY).bind(storyId, oneLine(story.headline, 300), 'drafted', item.category, slug, item.attempts + 1, '',
            editorNotes(draft, item.reason)),
        ]);
        result.drafted.push({ storyId, slug });
      } catch (error) {
        const message = oneLine(error instanceof Error ? error.message : String(error), 300) || 'Unknown error';
        result.failed.push({ storyId, error: message });
        await db
          .prepare(UPSERT_STORY)
          .bind(storyId, oneLine(item.story.headline, 300), 'failed', item.category, '', item.attempts + 1, message, '')
          .run()
          .catch(() => {});
      }
    }
    return finish(result);
  } catch (error) {
    const message = oneLine(error instanceof Error ? error.message : String(error), 300);
    return finish({ ...result, status: 'error', error: message });
  }
}
