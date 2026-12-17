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

test('POST and PATCH /api/articles persist and update cover photo_caption', async (t) => {
  const platform = await getPlatformProxy<Env>({ persist: false });
  const issuer = 'https://photo-caption.clerk.test';
  const env = {
    ...platform.env,
    CLERK_ISSUER: issuer,
    CLERK_SECRET_KEY: 'test-secret',
    CLERK_AUTHORIZED_PARTIES: 'https://civictech.test',
    API_RATE_LIMITER: { limit: async () => ({ success: true }) },
    USER_RATE_LIMITER: { limit: async () => ({ success: true }) },
  };

  try {
    // Apply 0001_initial + 0004 (without 0011) to also verify ensureReviewColumns migrates photo_caption safely
    for (const file of ['../db/migrations/0001_initial.sql', '../db/migrations/0004_editorial_review.sql']) {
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
    const jwk = { ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid: 'caption-test', use: 'sig', alg: 'RS256' };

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
    const token = await signJwt(pair.privateKey, 'caption-test', {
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

    const createRes = await authedFetch('/api/articles', {
      method: 'POST',
      body: JSON.stringify({
        slug: 'caption-story',
        title: 'Story With Cover Photo Credit',
        deck: 'Summary deck.',
        category: 'open-data',
        content: 'Body paragraph.',
        photoUrl: '/images/congress-session.jpg',
        photoCaption: 'Photo: Senate PRIB / BetterGov.PH',
        status: 'published',
      }),
    });
    assert.equal(createRes.status, 201);

    const getRes = await worker.fetch(
      new Request('https://civictech.test/api/articles?slug=caption-story'),
      env
    );
    assert.equal(getRes.status, 200);
    const getData = (await getRes.json()) as { article: { photo_caption: string } };
    assert.equal(getData.article.photo_caption, 'Photo: Senate PRIB / BetterGov.PH');

    const patchRes = await authedFetch('/api/articles', {
      method: 'PATCH',
      body: JSON.stringify({
        slug: 'caption-story',
        title: 'Story With Cover Photo Credit',
        deck: 'Summary deck.',
        category: 'open-data',
        content: 'Body paragraph.',
        photoUrl: '/images/congress-session.jpg',
        photoCaption: 'Photo: Updated Credit / CivicTech Journal',
        status: 'published',
      }),
    });
    assert.equal(patchRes.status, 200);

    const listRes = await worker.fetch(new Request('https://civictech.test/api/articles'), env);
    assert.equal(listRes.status, 200);
    const listData = (await listRes.json()) as { articles: Array<{ slug: string; photo_caption: string }> };
    const found = listData.articles.find((a) => a.slug === 'caption-story');
    assert.equal(found?.photo_caption, 'Photo: Updated Credit / CivicTech Journal');
  } finally {
    await platform.dispose();
  }
});
