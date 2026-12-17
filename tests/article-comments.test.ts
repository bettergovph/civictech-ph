import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';
import { getPlatformProxy } from 'wrangler';
import worker, { type Env } from '../worker/index';
import { locateQuote, segmentParagraph, snapToWords, splitParagraphs, trimRange } from '../src/lib/reviewAnchors';

test('quotes anchor to the occurrence that matches their prefix, and go missing once rewritten', () => {
  const body = 'The budget rose. Later, the budget rose again.';
  assert.deepEqual(locateQuote(body, 'budget rose', 'Later, the '), { start: 28, end: 39 });
  assert.deepEqual(locateQuote(body, 'budget rose', ''), { start: 4, end: 15 });
  // Prefix no longer matches (text before it edited): fall back to the first occurrence.
  assert.deepEqual(locateQuote(body, 'budget rose', 'Earlier, the '), { start: 4, end: 15 });
  assert.equal(locateQuote(body, 'budget fell', ''), null);
  assert.equal(locateQuote(body, '', ''), null);
});

test('paragraphs keep their offsets and highlights split into segments', () => {
  const body = 'First line\nstill first.\n\n\nSecond paragraph here.';
  const paragraphs = splitParagraphs(body);
  assert.deepEqual(paragraphs, [
    { start: 0, text: 'First line\nstill first.' },
    { start: 26, text: 'Second paragraph here.' },
  ]);
  for (const p of paragraphs) assert.equal(body.slice(p.start, p.start + p.text.length), p.text);

  const segments = segmentParagraph(paragraphs[1], [
    { id: 'a', start: 26, end: 32 },
    { id: 'b', start: 29, end: 42 },
    { id: 'c', start: 0, end: 5 },
  ]);
  assert.deepEqual(segments, [
    { text: 'Second', highlightId: 'a' },
    { text: ' paragraph', highlightId: 'b' },
    { text: ' here.', highlightId: null },
  ]);
  assert.deepEqual(trimRange('  word  ', { start: 0, end: 8 }), { start: 2, end: 6 });
  assert.equal(trimRange('   ', { start: 0, end: 3 }), null);
  // "udget rose again aft" inside "The budget rose again after" widens to whole words.
  const sentence = 'The budget rose again after the vote.';
  const snapped = snapToWords(sentence, { start: 5, end: 25 });
  assert.equal(sentence.slice(snapped.start, snapped.end), 'budget rose again after');
  assert.deepEqual(snapToWords(sentence, { start: 4, end: 10 }), { start: 4, end: 10 });
});

test('reviewers comment on highlighted text, writers reply and resolve, and approval waits for open comments', async (t) => {
  const platform = await getPlatformProxy<Env>({ persist: false });
  const issuer = 'https://review-comments.clerk.test';
  const allow = { limit: async () => ({ success: true }) };
  const env = {
    ...platform.env,
    CLERK_ISSUER: issuer,
    CLERK_SECRET_KEY: 'test-secret',
    CLERK_AUTHORIZED_PARTIES: 'https://civictech.test',
    API_RATE_LIMITER: allow,
    USER_RATE_LIMITER: allow,
    FORM_RATE_LIMITER: allow,
  } as Env;

  try {
    for (const name of (await readdir(new URL('../db/migrations/', import.meta.url))).sort()) {
      const sql = await readFile(new URL(`../db/migrations/${name}`, import.meta.url), 'utf8');
      await env.DB.batch(sql.split(';').map((s) => s.trim()).filter(Boolean).map((s) => env.DB.prepare(s)));
    }

    const pair = await crypto.subtle.generateKey(
      { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
      true,
      ['sign', 'verify']
    );
    const jwk = { ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid: 'comments-test', use: 'sig', alg: 'RS256' };
    const makeUser = (id: string, role: string) => ({
      id,
      first_name: id,
      last_name: 'Staff',
      image_url: '',
      banned: false,
      locked: false,
      public_metadata: { role },
      unsafe_metadata: {},
      primary_email_address_id: `email_${id}`,
      email_addresses: [{ id: `email_${id}`, email_address: `${id}@example.org`, verification: { status: 'verified' } }],
    });
    const users = {
      admin: makeUser('admin', 'admin'),
      editor: makeUser('editor', 'editor'),
      reviewer: makeUser('reviewer', 'reviewer'),
      writer: makeUser('writer', 'writer'),
      other: makeUser('other', 'writer'),
    };
    t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
      const url = new URL(input instanceof Request ? input.url : input);
      if (url.href === `${issuer}/.well-known/jwks.json`) return Response.json({ keys: [jwk] });
      const id = decodeURIComponent(url.pathname.split('/').pop() || '') as keyof typeof users;
      return users[id] ? Response.json(users[id]) : new Response(null, { status: 404 });
    });

    const tokens = new Map<string, string>();
    for (const id of Object.keys(users)) {
      const header = Buffer.from(JSON.stringify({ alg: 'RS256', kid: 'comments-test' })).toString('base64url');
      const payload = Buffer.from(
        JSON.stringify({ sub: id, sid: `sess_${id}`, iss: issuer, exp: Math.floor(Date.now() / 1000) + 600, azp: 'https://civictech.test' })
      ).toString('base64url');
      const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', pair.privateKey, new TextEncoder().encode(`${header}.${payload}`));
      tokens.set(id, `${header}.${payload}.${Buffer.from(signature).toString('base64url')}`);
    }

    const req = (id: string | null, method: string, path: string, body?: unknown) =>
      worker.fetch(
        new Request(`https://civictech.test${path}`, {
          method,
          headers: {
            'Content-Type': 'application/json',
            ...(id && tokens.has(id) ? { Authorization: `Bearer ${tokens.get(id)}` } : {}),
          },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        }),
        env
      );
    type Comment = { id: string; parentId: string | null; status: string; body: string };
    const list = async (id: string) =>
      (await (await req(id, 'GET', '/api/article-comments?slug=comment-story')).json()) as { comments: Comment[]; openCount: number };

    const content = 'Intro about the city budget.\n\nThe budget rose by 10 percent. The budget rose again in May.';
    assert.equal(
      (await req('writer', 'POST', '/api/articles', { slug: 'comment-story', title: 'Comment Story', deck: 'Deck', content, status: 'pending_review' })).status,
      201
    );

    // Only reviewers, editors and admins start comments, and only on text that is really there.
    const quote = { slug: 'comment-story', quote: 'The budget rose', quotePrefix: '10 percent. ', comment: 'Source for the second rise?' };
    assert.equal((await req(null, 'POST', '/api/article-comments', quote)).status, 401);
    assert.equal((await req('writer', 'POST', '/api/article-comments', quote)).status, 403);
    assert.equal((await req('reviewer', 'POST', '/api/article-comments', { ...quote, quote: 'not in the article' })).status, 409);
    assert.equal((await req('reviewer', 'POST', '/api/article-comments', { ...quote, comment: '   ' })).status, 400);
    assert.equal((await req('reviewer', 'POST', '/api/article-comments', { ...quote, comment: 'x'.repeat(2001) })).status, 400);
    assert.equal((await req('reviewer', 'POST', '/api/article-comments', { ...quote, slug: 'missing-story' })).status, 404);
    assert.equal((await req('reviewer', 'POST', '/api/article-comments', { ...quote, comment: 42 })).status, 400);

    const created = await req('reviewer', 'POST', '/api/article-comments', quote);
    assert.equal(created.status, 201);
    const root = ((await created.json()) as { comment: Comment & { quotePrefix: string } }).comment;
    assert.equal(root.status, 'open');
    assert.equal(root.quotePrefix, '10 percent. ');

    // Other writers can't see or reply to the thread; the article's writer can.
    assert.equal((await req('other', 'GET', '/api/article-comments?slug=comment-story')).status, 404);
    assert.equal((await req('other', 'POST', '/api/article-comments', { parentId: root.id, comment: 'Hi' })).status, 404);
    assert.equal((await req('other', 'PATCH', '/api/article-comments', { commentId: root.id, resolved: true })).status, 404);
    assert.equal((await list('writer')).openCount, 1);

    const replyRes = await req('writer', 'POST', '/api/article-comments', { parentId: root.id, comment: 'Added the PSA link.' });
    assert.equal(replyRes.status, 201);
    const reply = ((await replyRes.json()) as { comment: Comment }).comment;
    assert.equal(reply.parentId, root.id);
    assert.equal((await req('reviewer', 'POST', '/api/article-comments', { parentId: reply.id, comment: 'Nested' })).status, 400);
    assert.equal((await req('writer', 'PATCH', '/api/article-comments', { commentId: reply.id, resolved: true })).status, 400);

    // The newsroom list carries the open count for each article.
    const writerList = (await (await req('writer', 'GET', '/api/articles?all=1')).json()) as { articles: { slug: string; open_comments: number }[] };
    assert.equal(writerList.articles.find((a) => a.slug === 'comment-story')?.open_comments, 1);

    // Approving or tagging ready needs the open comments resolved, or an explicit acknowledgement.
    const blocked = await req('reviewer', 'PATCH', '/api/articles', { slug: 'comment-story', reviewAction: 'mark_ready' });
    assert.equal(blocked.status, 409);
    assert.equal(((await blocked.json()) as { openComments: number }).openComments, 1);
    assert.equal((await req('editor', 'PATCH', '/api/articles', { slug: 'comment-story', reviewAction: 'approve' })).status, 409);
    const ready = await req('reviewer', 'PATCH', '/api/articles', { slug: 'comment-story', reviewAction: 'mark_ready', acknowledgeOpenComments: true });
    assert.equal(ready.status, 200);
    const changes = await req('reviewer', 'PATCH', '/api/articles', { slug: 'comment-story', reviewAction: 'request_changes', reviewNote: 'See comments' });
    assert.equal(changes.status, 200);
    assert.equal(((await changes.json()) as { openComments: number }).openComments, 1);

    // The writer resolves it (and can reopen it), then the editor can publish without acknowledging anything.
    assert.equal((await req('writer', 'PATCH', '/api/article-comments', { commentId: root.id, resolved: 'yes' })).status, 400);
    const resolved = await req('writer', 'PATCH', '/api/article-comments', { commentId: root.id, resolved: true });
    assert.equal(resolved.status, 200);
    assert.equal(((await resolved.json()) as { comment: { status: string; resolvedBy: string } }).comment.resolvedBy, 'writer Staff');
    assert.equal((await req('writer', 'PATCH', '/api/article-comments', { commentId: root.id, resolved: false })).status, 200);
    assert.equal((await list('reviewer')).openCount, 1);
    assert.equal((await req('reviewer', 'PATCH', '/api/article-comments', { commentId: root.id, resolved: true })).status, 200);
    assert.equal((await list('reviewer')).openCount, 0);
    assert.equal((await req('editor', 'PATCH', '/api/articles', { slug: 'comment-story', reviewAction: 'approve' })).status, 200);

    // Published articles take no new highlight comments, but the thread stays readable.
    assert.equal((await req('reviewer', 'POST', '/api/article-comments', quote)).status, 400);
    assert.equal((await list('writer')).comments.length, 2);

    // People delete only their own comments (admins any); deleting a comment removes its replies.
    assert.equal((await req('writer', 'DELETE', `/api/article-comments?id=${root.id}`)).status, 403);
    assert.equal((await req('writer', 'DELETE', `/api/article-comments?id=${reply.id}`)).status, 200);
    const second = await req('admin', 'POST', '/api/articles', { slug: 'second-story', title: 'Second', deck: 'Deck', content: 'Plain words here.', status: 'draft' });
    assert.equal(second.status, 201);
    const other = ((await (await req('editor', 'POST', '/api/article-comments', { slug: 'second-story', quote: 'Plain words', comment: 'Tighten' })).json()) as { comment: Comment }).comment;
    await req('admin', 'POST', '/api/article-comments', { parentId: other.id, comment: 'Agreed' });
    assert.equal((await req('admin', 'DELETE', `/api/article-comments?id=${other.id}`)).status, 200);
    const left = await env.DB.prepare("SELECT COUNT(*) AS n FROM article_comments WHERE article_slug = 'second-story'").first<{ n: number }>();
    assert.equal(left?.n, 0);

    // Deleting an article removes its comments too.
    assert.equal((await req('admin', 'DELETE', '/api/articles?slug=comment-story')).status, 200);
    const remaining = await env.DB.prepare("SELECT COUNT(*) AS n FROM article_comments WHERE article_slug = 'comment-story'").first<{ n: number }>();
    assert.equal(remaining?.n, 0);
  } finally {
    await platform.dispose();
  }
});
