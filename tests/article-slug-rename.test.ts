import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { getPlatformProxy } from 'wrangler';
import worker, { type Env } from '../worker/index';

function b64url(input: Uint8Array | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : Buffer.from(input);
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

async function signJwt(privateKey: CryptoKey, kid: string, payload: Record<string, unknown>): Promise<string> {
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid }));
  const body = b64url(JSON.stringify(payload));
  const data = new TextEncoder().encode(`${header}.${body}`);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', privateKey, data);
  return `${header}.${body}.${b64url(new Uint8Array(sig))}`;
}

test('PATCH /api/articles renames published slug, updates comments, rejects collisions, and 301 redirects old slugs', async (t) => {
  const platform = await getPlatformProxy<Env>({ persist: false });
  const issuer = 'https://slug-rename.clerk.test';
  const env = {
    ...platform.env,
    CLERK_ISSUER: issuer,
    CLERK_SECRET_KEY: 'test-secret',
    CLERK_AUTHORIZED_PARTIES: 'https://civictech.test',
    API_RATE_LIMITER: { limit: async () => ({ success: true }) },
    USER_RATE_LIMITER: { limit: async () => ({ success: true }) },
    ASSETS: { fetch: async () => new Response('SPA', { status: 200 }) } as unknown as Fetcher,
  };

  try {
    for (const file of [
      '../db/migrations/0001_initial.sql',
      '../db/migrations/0004_editorial_review.sql',
      '../db/migrations/0009_article_comments.sql',
      '../db/migrations/0010_article_redirects.sql',
    ]) {
      const sqlText = await readFile(new URL(file, import.meta.url), 'utf8');
      await env.DB.batch(
        sqlText
          .split(';')
          .map((s) => s.trim())
          .filter(Boolean)
          .map((s) => env.DB.prepare(s))
      );
    }

    const pair = await crypto.subtle.generateKey(
      { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
      true,
      ['sign', 'verify']
    );
    const jwk = { ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid: 'slug-test', use: 'sig', alg: 'RS256' };

    t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url === `${issuer}/.well-known/jwks.json`) {
        return new Response(JSON.stringify({ keys: [jwk] }), { status: 200 });
      }
      if (url === 'https://api.clerk.com/v1/users/editor-1') {
        return new Response(
          JSON.stringify({
            id: 'editor-1',
            first_name: 'Editor',
            last_name: 'Staff',
            image_url: '',
            banned: false,
            locked: false,
            public_metadata: { role: 'editor' },
            email_addresses: [{ id: 'em-1', email_address: 'editor@civictech.ph', verification: { status: 'verified' } }],
            primary_email_address_id: 'em-1',
          }),
          { status: 200 }
        );
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });

    const now = Math.floor(Date.now() / 1000);
    const token = await signJwt(pair.privateKey, 'slug-test', {
      sub: 'editor-1',
      sid: 'sess_editor-1',
      iss: issuer,
      azp: 'https://civictech.test',
      iat: now,
      exp: now + 300,
    });

    const authedFetch = (path: string, init: RequestInit = {}) =>
      worker.fetch(
        new Request(`https://civictech.test${path}`, {
          ...init,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            ...(init.headers || {}),
          },
        }),
        env
      );

    // 1. Publish two articles
    for (const [slug, title] of [
      ['first-slug', 'First Published Story'],
      ['taken-slug', 'Another Published Story'],
    ]) {
      const createRes = await authedFetch('/api/articles', {
        method: 'POST',
        body: JSON.stringify({
          slug,
          title,
          deck: 'Summary deck for testing.',
          category: 'open-data',
          content: 'Body paragraph content.',
          status: 'published',
        }),
      });
      assert.equal(createRes.status, 201);
    }

    // Add a review comment on first-slug to verify cascade rename
    await env.DB.prepare(
      `INSERT INTO article_comments (id, article_slug, body, author_id, author_name, author_role)
       VALUES ('c-1', 'first-slug', 'Check this stat', 'editor-1', 'Editor Staff', 'editor')`
    ).run();

    // 2. Collision returns 409
    const collisionRes = await authedFetch('/api/articles', {
      method: 'PATCH',
      body: JSON.stringify({
        slug: 'first-slug',
        newSlug: 'taken-slug',
        title: 'First Published Story',
        deck: 'Summary deck for testing.',
        category: 'open-data',
        content: 'Body paragraph content.',
        status: 'published',
      }),
    });
    assert.equal(collisionRes.status, 409);

    // 3. Rename first-slug -> renamed-slug
    const renameRes = await authedFetch('/api/articles', {
      method: 'PATCH',
      body: JSON.stringify({
        slug: 'first-slug',
        newSlug: 'Renamed Slug!',
        title: 'First Published Story',
        deck: 'Summary deck for testing.',
        category: 'open-data',
        content: 'Body paragraph content.',
        status: 'published',
      }),
    });
    assert.equal(renameRes.status, 200);
    const renameJson = (await renameRes.json()) as { ok: boolean; slug: string };
    assert.equal(renameJson.slug, 'renamed-slug');

    // Comment article_slug updated
    const commentRow = await env.DB.prepare('SELECT article_slug FROM article_comments WHERE id = ?')
      .bind('c-1')
      .first<{ article_slug: string }>();
    assert.equal(commentRow?.article_slug, 'renamed-slug');

    // 4. Old URL returns 301 redirect to new URL
    const redirectRes = await worker.fetch(new Request('https://civictech.test/article/first-slug'), env);
    assert.equal(redirectRes.status, 301);
    assert.equal(redirectRes.headers.get('Location'), 'https://civictech.test/article/renamed-slug');

    // 5. API single-article fetch by old slug resolves to renamed article
    const apiOldRes = await worker.fetch(
      new Request('https://civictech.test/api/articles?slug=first-slug'),
      env
    );
    assert.equal(apiOldRes.status, 200);
    const apiOldJson = (await apiOldRes.json()) as { article: { slug: string } };
    assert.equal(apiOldJson.article.slug, 'renamed-slug');

    // 6. Chained rename: renamed-slug -> final-slug updates first-slug redirect too
    const rename2Res = await authedFetch('/api/articles', {
      method: 'PATCH',
      body: JSON.stringify({
        slug: 'renamed-slug',
        newSlug: 'final-slug',
        title: 'First Published Story',
        deck: 'Summary deck for testing.',
        category: 'open-data',
        content: 'Body paragraph content.',
        status: 'published',
      }),
    });
    assert.equal(rename2Res.status, 200);

    const chainedRes = await worker.fetch(new Request('https://civictech.test/article/first-slug'), env);
    assert.equal(chainedRes.status, 301);
    assert.equal(chainedRes.headers.get('Location'), 'https://civictech.test/article/final-slug');
  } finally {
    await platform.dispose();
  }
});
