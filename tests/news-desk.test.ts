import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { getPlatformProxy } from 'wrangler';
import type { StoryDetail, StorySummary } from '../functions/_lib/newsDesk/biasd';
import { ClaudeDrafter, type DeskCategory, type Draft, type Drafter, type StoryPick } from '../functions/_lib/newsDesk/drafter';
import {
  DESK_AUTHOR_ID,
  buildArticleBody,
  cleanBody,
  pickSources,
  runNewsDesk,
  type NewsDeskEnv,
} from '../functions/_lib/newsDesk/pipeline';
import worker, { type Env } from '../worker/index';

const NOW = Date.parse('2026-12-12T06:00:00Z');
const hoursAgo = (h: number) => new Date(NOW - h * 3_600_000).toISOString();

const STORIES = [
  { story_id: 'civic-1', headline: 'DICT opens public dashboard for eGov app outages', category_code: 'technology', outlet: ['inquirer', 'gma-news'], outlet_count: 2, last_seen_at: hoursAgo(1) },
  { story_id: 'civic-2', headline: 'Groups call for budget bicam to be open to public', category_code: 'politics', outlet: ['abs-cbn'], outlet_count: 1, last_seen_at: hoursAgo(2) },
  { story_id: 'biz-1', headline: 'Peso hits record low', category_code: 'business', outlet: ['businessworld'], outlet_count: 1, last_seen_at: hoursAgo(3) },
  { story_id: 'sport-1', headline: 'Gilas wins opener', category_code: 'sports', outlet: ['abs-cbn'], outlet_count: 1, last_seen_at: hoursAgo(1) },
  { story_id: 'old-1', headline: 'Old open data story', category_code: 'technology', outlet: ['inquirer'], outlet_count: 1, last_seen_at: hoursAgo(30) },
];

function detail(id: string) {
  const row = STORIES.find((s) => s.story_id === id)!;
  return {
    ...row,
    article: [
      {
        title: `${row.headline} (report)`,
        url: `https://news.example.ph/${id}/story(1)`,
        outlet_code: 'inquirer',
        published_at: hoursAgo(1),
        body_excerpt: 'The department said the dashboard lists outages for each service.',
      },
      { title: 'Bad link', url: 'javascript:alert(1)', outlet_code: 'gma-news', published_at: hoursAgo(1), body_excerpt: '' },
    ],
  };
}

function biasdFetch(calls: string[] = [], { brokenList = false } = {}) {
  return async (input: string) => {
    const url = new URL(input);
    calls.push(url.pathname);
    if (url.pathname.endsWith('/story/recent')) {
      return Response.json(brokenList ? { rows: [] } : { row: STORIES, total_count: STORIES.length });
    }
    if (url.pathname.endsWith('/outlet')) {
      return Response.json({ row: [{ outlet_code: 'inquirer', name: 'Inquirer' }, { outlet_code: 'gma-news', name: 'GMA News' }] });
    }
    const id = decodeURIComponent(url.pathname.split('/').pop() || '');
    return STORIES.some((s) => s.story_id === id) ? Response.json(detail(id)) : new Response('{}', { status: 404 });
  };
}

const GOOD_DRAFT: Draft = {
  title: 'DICT opens a public dashboard for eGov app outages',
  deck: 'The department will list outages for each government service, Inquirer reported.',
  body:
    'The Department of Information and Communications Technology opened a public dashboard that lists outages for each eGov service, according to Inquirer.\n\n' +
    'The page shows which services are down. See [the site](https://evil.example) or https://evil.example/path for more, or write to someone@example.com.\n\n' +
    'Officials did not say how often the page will be updated.',
  editorNotes: ['Confirm the dashboard address with DICT.'],
};

class FakeDrafter implements Drafter {
  pickCalls: StorySummary[][] = [];
  coveredCalls: string[][] = [];
  draftCalls: string[] = [];
  constructor(
    private picks: StoryPick[],
    private draft: (story: StoryDetail) => Draft | Promise<Draft> = () => GOOD_DRAFT
  ) {}
  async pickStories(candidates: StorySummary[], _maxPicks: number, covered: string[] = []) {
    this.pickCalls.push(candidates);
    this.coveredCalls.push(covered);
    return this.picks;
  }
  async writeDraft(story: StoryDetail, _category: DeskCategory) {
    this.draftCalls.push(story.storyId);
    return this.draft(story);
  }
}

async function withDb(fn: (env: NewsDeskEnv & Env) => Promise<void>) {
  const platform = await getPlatformProxy<Env>({ persist: false });
  try {
    for (const file of ['0001_initial.sql', '0004_editorial_review.sql', '0005_news_desk.sql']) {
      const sql = await readFile(new URL(`../db/migrations/${file}`, import.meta.url), 'utf8');
      const statements = sql
        .replace(/--.*$/gm, '')
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean);
      await platform.env.DB.batch(statements.map((s) => platform.env.DB.prepare(s)));
    }
    await fn({ ...platform.env, NEWS_DESK_ENABLED: 'true' } as NewsDeskEnv & Env);
  } finally {
    await platform.dispose();
  }
}

const quiet = () => {};

test('does nothing unless enabled, and needs a key when enabled', async () => {
  await withDb(async (env) => {
    const calls: string[] = [];
    const off = await runNewsDesk({ ...env, NEWS_DESK_ENABLED: undefined }, { fetch: biasdFetch(calls), log: quiet });
    assert.equal(off.status, 'disabled');
    for (const value of ['false', '1', 'yes', false]) {
      const r = await runNewsDesk({ ...env, NEWS_DESK_ENABLED: value }, { fetch: biasdFetch(calls), log: quiet });
      assert.equal(r.status, 'disabled', `NEWS_DESK_ENABLED=${String(value)} keeps it off`);
    }
    // Wrangler and Cloudflare can pass the flag as a boolean.
    const boolOn = await runNewsDesk({ ...env, NEWS_DESK_ENABLED: true, ANTHROPIC_API_KEY: '' }, { fetch: biasdFetch(calls), log: quiet });
    assert.equal(boolOn.status, 'missing_key');
    const noKey = await runNewsDesk({ ...env, ANTHROPIC_API_KEY: '  ' }, { fetch: biasdFetch(calls), log: quiet });
    assert.equal(noKey.status, 'missing_key');
    assert.deepEqual(calls, [], 'no network calls when disabled or keyless');
  });
});

test('drafts picked stories into the review queue, never publishes, and never repeats a story', async () => {
  await withDb(async (env) => {
    const drafter = new FakeDrafter([
      { storyId: 'civic-1', category: 'digital-services', reason: 'eGov service transparency' },
      { storyId: 'not-in-feed', category: 'budget', reason: 'made up id' },
      { storyId: 'civic-2', category: 'opinion' as DeskCategory, reason: 'category the desk may not use' },
      { storyId: 'civic-1', category: 'tools', reason: 'duplicate pick' },
    ]);
    const first = await runNewsDesk(env, { fetch: biasdFetch(), drafter, now: NOW, log: quiet });
    assert.equal(first.status, 'ok');
    // Sports is filtered before the model; the 30-hour-old story is outside the window.
    assert.deepEqual(drafter.pickCalls[0].map((s) => s.storyId), ['civic-1', 'civic-2', 'biz-1']);
    assert.deepEqual(first.drafted.map((d) => d.storyId), ['civic-1']);
    assert.deepEqual(drafter.draftCalls, ['civic-1']);

    const article = await env.DB.prepare('SELECT * FROM articles WHERE slug = ?')
      .bind(first.drafted[0].slug)
      .first<Record<string, string>>();
    assert.ok(article);
    assert.equal(article.status, 'pending_review');
    assert.equal(article.category, 'digital-services');
    assert.equal(article.author_email, DESK_AUTHOR_ID);
    // The review note is left for real reviewers; the model's checklist lives in news_desk_stories.
    assert.equal(article.reviewed_by, '');
    assert.equal(article.review_note, '');
    const notes = await env.DB.prepare(`SELECT editor_notes FROM news_desk_stories WHERE story_id = 'civic-1'`).first<{ editor_notes: string }>();
    assert.match(notes?.editor_notes || '', /Why it was picked: eGov service transparency/);
    assert.match(notes?.editor_notes || '', /Verify: Confirm the dashboard address/);
    // Model-written links, URLs and emails are stripped; the real source link is added by code.
    assert.doesNotMatch(article.body_en, /evil\.example|someone@example\.com/);
    assert.match(article.body_en, /## Sources/);
    assert.match(article.body_en, /\(https:\/\/news\.example\.ph\/civic-1\/story%281%29\) \(Inquirer\)/);
    assert.doesNotMatch(article.body_en, /javascript:/);
    assert.match(article.body_en, /drafted with AI assistance/);
    // The biasd.news link sits outside the italics; RichBody does not parse links inside *italic* text.
    assert.match(article.body_en, /through\* \[biasd\.news\]\(https:\/\/biasd\.news\)\*, and checked/);

    const decisions = await env.DB.prepare('SELECT story_id, decision FROM news_desk_stories ORDER BY story_id').all<{ story_id: string; decision: string }>();
    assert.deepEqual(
      decisions.results.map((r) => `${r.story_id}:${r.decision}`),
      ['biz-1:skipped', 'civic-1:drafted', 'civic-2:skipped']
    );

    // Not visible to the public.
    const publicList = (await (await worker.fetch(new Request('https://civictech.test/api/articles'), env)).json()) as { articles: unknown[] };
    assert.equal(publicList.articles.length, 0);
    const publicOne = await worker.fetch(new Request(`https://civictech.test/api/articles?slug=${first.drafted[0].slug}`), env);
    assert.equal(publicOne.status, 404);

    // Same feed again: nothing new is sent to the model or drafted.
    const again = await runNewsDesk(env, { fetch: biasdFetch(), drafter, now: NOW, log: quiet });
    assert.equal(again.newStories, 0);
    assert.equal(drafter.pickCalls.length, 1);
    assert.equal(again.drafted.length, 0);
    const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM articles').first<{ n: number }>();
    assert.equal(count?.n, 1);
  });
});

test('a failed draft is retried on a later run, and gives up after three attempts', async () => {
  await withDb(async (env) => {
    let failures = 1;
    const drafter = new FakeDrafter([{ storyId: 'civic-2', category: 'budget', reason: 'budget transparency' }], () => {
      if (failures-- > 0) throw new Error('overloaded');
      return GOOD_DRAFT;
    });
    const first = await runNewsDesk(env, { fetch: biasdFetch(), drafter, now: NOW, log: quiet });
    assert.deepEqual(first.failed, [{ storyId: 'civic-2', error: 'overloaded' }]);
    assert.equal(first.drafted.length, 0);

    const second = await runNewsDesk(env, { fetch: biasdFetch(), drafter, now: NOW, log: quiet });
    assert.deepEqual(second.drafted.map((d) => d.storyId), ['civic-2']);
    const row = await env.DB.prepare(`SELECT decision, attempts, category FROM news_desk_stories WHERE story_id = 'civic-2'`).first<Record<string, unknown>>();
    assert.deepEqual(row, { decision: 'drafted', attempts: 2, category: 'budget' });

    // A story that keeps failing stops after MAX_ATTEMPTS. (civic-1 was skipped by the first run; reset it.)
    await env.DB.prepare(`DELETE FROM news_desk_stories WHERE story_id = 'civic-1'`).run();
    const stubborn = new FakeDrafter([{ storyId: 'civic-1', category: 'tools', reason: 'x' }], () => ({ ...GOOD_DRAFT, body: 'Too short.' }));
    for (let i = 0; i < 5; i++) await runNewsDesk(env, { fetch: biasdFetch(), drafter: stubborn, now: NOW, log: quiet });
    assert.equal(stubborn.draftCalls.length, 3);
    const stuck = await env.DB.prepare(`SELECT decision, attempts, last_error FROM news_desk_stories WHERE story_id = 'civic-1'`).first<Record<string, unknown>>();
    assert.deepEqual(stuck, { decision: 'failed', attempts: 3, last_error: 'Unusable draft: body too short' });
  });
});

test('caps drafts per run and records nothing when biasd.news changes shape', async () => {
  await withDb(async (env) => {
    const drafter = new FakeDrafter([
      { storyId: 'civic-1', category: 'tools', reason: 'a' },
      { storyId: 'civic-2', category: 'budget', reason: 'b' },
      { storyId: 'biz-1', category: 'policy', reason: 'c' },
    ]);
    const capped = await runNewsDesk({ ...env, NEWS_DESK_MAX_DRAFTS: '2' }, { fetch: biasdFetch(), drafter, now: NOW, log: quiet });
    assert.equal(capped.drafted.length, 2);
    // The third on-beat pick waits for the next run without using an attempt.
    const waiting = await env.DB.prepare(`SELECT decision, attempts, category FROM news_desk_stories WHERE story_id = 'biz-1'`).first<Record<string, unknown>>();
    assert.deepEqual(waiting, { decision: 'failed', attempts: 0, category: 'policy' });
    const next = await runNewsDesk({ ...env, NEWS_DESK_MAX_DRAFTS: '2' }, { fetch: biasdFetch(), drafter, now: NOW, log: quiet });
    assert.deepEqual(next.drafted.map((d) => d.storyId), ['biz-1']);
    assert.equal(drafter.pickCalls.length, 1, 'the waiting story is not sent to the model again');

    // Out of time: nothing is drafted and nothing loses an attempt.
    await env.DB.prepare('DELETE FROM news_desk_stories').run();
    const late = await runNewsDesk(env, { fetch: biasdFetch(), drafter, now: NOW, log: quiet, timeBudgetMs: -1 });
    assert.equal(late.drafted.length, 0);
    const deferred = await env.DB.prepare(`SELECT COUNT(*) AS n FROM news_desk_stories WHERE decision = 'failed' AND attempts = 0`).first<{ n: number }>();
    assert.equal(deferred?.n, 3);

    await env.DB.prepare('DELETE FROM news_desk_stories').run();
    const broken = await runNewsDesk(env, { fetch: biasdFetch([], { brokenList: true }), drafter, now: NOW, log: quiet });
    assert.equal(broken.status, 'error');
    assert.match(broken.error || '', /unexpected shape/);
    const rows = await env.DB.prepare('SELECT COUNT(*) AS n FROM news_desk_stories').first<{ n: number }>();
    assert.equal(rows?.n, 0);
  });
});

test('body cleaning and source links', () => {
  assert.equal(cleanBody('See [this](https://x.test) and {{link:https://y.test|that}}.\n\n\n\nEnd'), 'See this and .\n\nEnd');
  assert.equal(cleanBody('Visit www.example.com or http://a.test/b now'), 'Visit  or  now');
  // Removing one pattern must not join the pieces of a link back together.
  for (const sneaky of [
    'Read [the full report]{{link:x}}(/\\evil.example/login)',
    'Read [the full report]a@b.co(/\\evil.example)',
    'Read [the [full] report](/\\evil.example)',
    'Read [x]({{email:a@b.co|y}}/\\evil.example)',
  ]) {
    const out = cleanBody(sneaky);
    assert.doesNotMatch(out, /[[\]]/, `no brackets left in: ${out}`);
  }
  const body = buildArticleBody(
    { ...GOOD_DRAFT, body: 'Plain text body.' },
    {
      storyId: 's', headline: 'h', category: '', outlets: [], outletCount: 1, lastSeenAt: '',
      articles: [{ title: 'A [weird] title', url: 'https://n.test/a b', outlet: 'rappler', publishedAt: '', excerpt: '' }],
    },
    {}
  );
  assert.match(body, /- \[A weird title\]\(https:\/\/n\.test\/a%20b\) \(rappler\)/);
  const many = buildArticleBody(GOOD_DRAFT, {
    storyId: 's', headline: 'h', category: '', outlets: [], outletCount: 12, lastSeenAt: '',
    articles: Array.from({ length: 12 }, (_, i) => ({ title: `T${i}`, url: `https://n.test/${i}`, outlet: i < 2 ? 'same' : `o${i}`, publishedAt: '', excerpt: '' })),
  }, {});
  assert.equal((many.match(/^- \[/gm) || []).length, 8, 'one link per outlet, at most 8');
  assert.doesNotMatch(many, /\[T1\]/, 'second article from the same outlet is dropped');

  // A network with ten stations cannot crowd out the one other paper (seen live with Bombo Radyo + Philstar).
  const network = pickSources({
    storyId: 's', headline: 'h', category: '', outlets: [], outletCount: 12, lastSeenAt: '',
    articles: [
      ...Array.from({ length: 10 }, (_, i) => ({ title: `B${i}`, url: `https://city${i}.bombo.test/b${i}`, outlet: `bombo-${i}`, publishedAt: '', excerpt: '' })),
      { title: 'Star', url: 'https://www.philstar.com.ph/s', outlet: 'philstar', publishedAt: '', excerpt: '' },
      { title: 'Rap', url: 'https://rappler.com/r', outlet: 'rappler', publishedAt: '', excerpt: '' },
    ],
  });
  assert.equal(network.length, 8);
  assert.deepEqual(network.slice(0, 3).map((a) => a.title), ['B0', 'B1', 'B2'], 'feed order is kept');
  assert.ok(network.some((a) => a.title === 'Star') && network.some((a) => a.title === 'Rap'));
});

test('the pick step sees the newsroom\'s latest titles, in any state, newest first', async () => {
  await withDb(async (env) => {
    const insert = env.DB.prepare(
      `INSERT INTO articles (slug, category, kicker_en, title_en, deck_en, body_en, author_name, status, created_at)
       VALUES (?, 'budget', 'k', ?, 'd', 'b', 'a', ?, datetime('now', ?))`
    );
    const rows = Array.from({ length: 64 }, (_, i) => insert.bind(`old-${i}`, `Old piece ${i}`, 'published', `-${100 + i} days`));
    rows.push(insert.bind('bicam', 'Senate opens the bicam to the public', 'published', '-2 days'));
    rows.push(insert.bind('pbc', 'Watchdog flags PBC red flags', 'pending_review', '-1 days'));
    rows.push(insert.bind('wip', 'Writer draft on the 911 hotline', 'draft', '-0 days'));
    await env.DB.batch(rows);

    const drafter = new FakeDrafter([]);
    await runNewsDesk(env, { fetch: biasdFetch(), drafter, now: NOW, log: quiet });
    const covered = drafter.coveredCalls[0];
    assert.equal(covered.length, 60, 'capped');
    assert.deepEqual(covered.slice(0, 3), [
      'Writer draft on the 911 hotline',
      'Watchdog flags PBC red flags',
      'Senate opens the bicam to the public',
    ]);
  });
});

test('Claude request shape: structured output, fallbacks, and refusal handling', async () => {
  const bodies: Record<string, unknown>[] = [];
  let reply: Record<string, unknown> = {};
  const fakeFetch = (async (_url: string | URL | Request, init?: RequestInit) => {
    bodies.push(JSON.parse(String(init?.body)));
    return Response.json(reply, { headers: { 'request-id': 'req_test' } });
  }) as typeof fetch;
  const drafter = new ClaudeDrafter('test-key', undefined, fakeFetch);
  const message = (text: string, stop = 'end_turn') => ({
    id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-5', stop_reason: stop, stop_sequence: null,
    content: [{ type: 'thinking', thinking: '', signature: 'x' }, { type: 'text', text }],
    usage: { input_tokens: 1, output_tokens: 1 },
  });

  reply = message(JSON.stringify({ picks: [{ story_id: 'civic-1', category: 'tools', reason: 'r' }] }));
  const picks = await drafter.pickStories(
    [{ storyId: 'civic-1', headline: 'H', category: 'technology', outlets: [], outletCount: 1, lastSeenAt: '' }],
    2,
    ['Senate opens the bicam to the public']
  );
  assert.deepEqual(picks, [{ storyId: 'civic-1', category: 'tools', reason: 'r' }]);
  const sent = bodies[0] as { model: string; fallbacks: string; output_config: { effort: string; format: { type: string } }; thinking?: unknown };
  assert.equal(sent.model, 'claude-opus-5-5');
  assert.equal(sent.fallbacks, 'default');
  assert.equal(sent.output_config.effort, 'low');
  assert.equal(sent.output_config.format.type, 'json_schema');
  assert.equal(sent.thinking, undefined);
  const userText = JSON.stringify((sent as unknown as { messages: unknown }).messages);
  assert.match(userText, /already_covered[\s\S]*Senate opens the bicam to the public/, 'covered titles reach the model');

  reply = message('', 'refusal');
  await assert.rejects(
    drafter.writeDraft({ storyId: 's', headline: 'h', category: '', outlets: [], outletCount: 1, lastSeenAt: '', articles: [] }, 'tools', {}),
    /declined/
  );
});

test('an editor approves a desk draft through the normal review flow', async (t) => {
  await withDb(async (env) => {
    const issuer = 'https://news-desk.clerk.test';
    const authEnv = {
      ...env,
      CLERK_ISSUER: issuer,
      CLERK_SECRET_KEY: 'test-secret',
      CLERK_AUTHORIZED_PARTIES: 'https://civictech.test',
      API_RATE_LIMITER: { limit: async () => ({ success: true }) },
      USER_RATE_LIMITER: { limit: async () => ({ success: true }) },
    } as unknown as Env;
    const drafter = new FakeDrafter([{ storyId: 'civic-1', category: 'digital-services', reason: 'r' }]);
    const run = await runNewsDesk(env, { fetch: biasdFetch(), drafter, now: NOW, log: quiet });
    const slug = run.drafted[0].slug;

    const pair = await crypto.subtle.generateKey(
      { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
      true,
      ['sign', 'verify']
    );
    const jwk = { ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid: 'desk-test', use: 'sig', alg: 'RS256' };
    const users: Record<string, unknown> = Object.fromEntries(
      ['editor', 'reviewer', 'writer'].map((id) => [
        id,
        {
          id, first_name: id, last_name: 'Staff', image_url: '', banned: false, locked: false,
          public_metadata: { role: id }, unsafe_metadata: {}, primary_email_address_id: `email_${id}`,
          email_addresses: [{ id: `email_${id}`, email_address: `${id}@example.org`, verification: { status: 'verified' } }],
        },
      ])
    );
    t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
      const url = new URL(input instanceof Request ? input.url : input);
      if (url.href === `${issuer}/.well-known/jwks.json`) return Response.json({ keys: [jwk] });
      if (url.pathname.endsWith('/users')) return Response.json([]);
      const id = decodeURIComponent(url.pathname.split('/').pop() || '');
      return users[id] ? Response.json(users[id]) : new Response(null, { status: 404 });
    });
    const token = async (id: string) => {
      const header = Buffer.from(JSON.stringify({ alg: 'RS256', kid: 'desk-test' })).toString('base64url');
      const payload = Buffer.from(
        JSON.stringify({ sub: id, sid: `sess_${id}`, iss: issuer, exp: Math.floor(Date.now() / 1000) + 600, azp: 'https://civictech.test' })
      ).toString('base64url');
      const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', pair.privateKey, new TextEncoder().encode(`${header}.${payload}`));
      return `${header}.${payload}.${Buffer.from(sig).toString('base64url')}`;
    };
    const req = async (id: string, method: string, path: string, body?: unknown) =>
      worker.fetch(
        new Request(`https://civictech.test${path}`, {
          method,
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await token(id)}` },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        }),
        authEnv
      );

    // Writers do not see desk drafts; reviewers and editors do.
    const writerList = (await (await req('writer', 'GET', '/api/articles?all=1')).json()) as { articles: { slug: string }[] };
    assert.equal(writerList.articles.some((a) => a.slug === slug), false);
    const reviewerList = (await (await req('reviewer', 'GET', '/api/articles?all=1')).json()) as { articles: { slug: string; status: string }[] };
    assert.equal(reviewerList.articles.find((a) => a.slug === slug)?.status, 'pending_review');

    // A reviewer cannot publish it; an editor can.
    assert.equal((await req('reviewer', 'PATCH', '/api/articles', { slug, reviewAction: 'approve' })).status, 403);
    const approve = await req('editor', 'PATCH', '/api/articles', { slug, reviewAction: 'approve' });
    assert.equal(approve.status, 200);
    const row = await env.DB.prepare('SELECT status, reviewed_by, review_note FROM articles WHERE slug = ?').bind(slug).first<Record<string, string>>();
    assert.deepEqual(row, { status: 'published', reviewed_by: 'editor Staff', review_note: '' });
  });
});
