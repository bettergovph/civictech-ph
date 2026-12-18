import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { getPlatformProxy } from 'wrangler';
import worker, { type Env } from '../worker/index';
import { parseVideoEmbed } from '../src/data/videoEmbed';
import { resolveArticleImage as resolveSeoImage } from '../functions/_lib/site';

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

test('video upload streams to R2, serves 206 Range, and articles persist video_aspect + video_poster without body', async (t) => {
  assert.deepEqual(parseVideoEmbed('/media/videos/clip.mp4'), {
    provider: 'direct',
    embedUrl: '/media/videos/clip.mp4',
  });
  assert.equal(parseVideoEmbed('https://youtube.com/shorts/dQw4w9WgXcQ')?.isPortrait, true);

  const platform = await getPlatformProxy<Env>({ persist: false });
  const issuer = 'https://video-upload.clerk.test';
  const env = {
    ...platform.env,
    CLERK_ISSUER: issuer,
    CLERK_SECRET_KEY: 'test-secret',
    CLERK_AUTHORIZED_PARTIES: 'https://civictech.test',
    API_RATE_LIMITER: { limit: async () => ({ success: true }) },
    USER_RATE_LIMITER: { limit: async () => ({ success: true }) },
  };

  try {
    for (const file of ['../db/migrations/0001_initial.sql', '../db/migrations/0004_editorial_review.sql']) {
      const sqlText = await readFile(new URL(file, import.meta.url), 'utf8');
      await env.DB.batch(
        sqlText
          .split(';')
          .map((s) => s.trim())
          .filter(Boolean)
          .map((stmt) => env.DB.prepare(stmt))
      );
    }

    const { publicKey, privateKey } = await crypto.subtle.generateKey(
      { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
      true,
      ['sign', 'verify']
    );
    const jwk = await crypto.subtle.exportKey('jwk', publicKey);
    const kid = 'video-test-kid';

    const originalFetch = globalThis.fetch;
    t.after(() => {
      globalThis.fetch = originalFetch;
    });
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url === `${issuer}/.well-known/jwks.json`) {
        return Response.json({ keys: [{ ...jwk, kid, use: 'sig', alg: 'RS256' }] });
      }
      if (url === 'https://api.clerk.com/v1/users/user_admin') {
        return Response.json({
          id: 'user_admin',
          first_name: 'Admin',
          last_name: 'User',
          primary_email_address_id: 'email_1',
          email_addresses: [{ id: 'email_1', email_address: 'admin@civictech.test', verification: { status: 'verified' } }],
          public_metadata: { role: 'admin' },
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    }) as typeof fetch;

    const now = Math.floor(Date.now() / 1000);
    const token = await signJwt(privateKey, kid, {
      iss: issuer,
      sub: 'user_admin',
      sid: 'sess_video_1',
      azp: 'https://civictech.test',
      iat: now,
      exp: now + 300,
    });

    const sampleBytes = new TextEncoder().encode('0123456789ABCDEF');
    const uploadRes = await worker.fetch(
      new Request('https://civictech.test/api/upload-video', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'video/mp4',
          'Content-Length': String(sampleBytes.byteLength),
          'X-Filename': 'reel-sample.mp4',
        },
        body: sampleBytes,
      }),
      env
    );
    assert.equal(uploadRes.status, 201);
    const uploadJson = (await uploadRes.json()) as { ok: boolean; url: string };
    assert.equal(uploadJson.ok, true);
    assert.match(uploadJson.url, /^\/media\/videos\/reel-sample-.*\.mp4$/);

    const rangeRes = await worker.fetch(
      new Request(`https://civictech.test${uploadJson.url}`, {
        headers: { Range: 'bytes=0-3' },
      }),
      env
    );
    assert.equal(rangeRes.status, 206);
    assert.equal(rangeRes.headers.get('Accept-Ranges'), 'bytes');
    assert.equal(rangeRes.headers.get('Content-Range'), `bytes 0-3/${sampleBytes.byteLength}`);
    assert.equal(await rangeRes.text(), '0123');

    const createRes = await worker.fetch(
      new Request('https://civictech.test/api/articles', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: 'Portrait Reel Test',
          deck: 'Short civic tech reel.',
          category: 'videos',
          content: '',
          photoUrl: uploadJson.url,
          videoAspect: '9:16',
          videoPoster: '/media/images/poster.webp',
          status: 'published',
        }),
      }),
      env
    );
    assert.equal(createRes.status, 201);
    const createJson = (await createRes.json()) as { ok: boolean; slug: string };
    assert.equal(createJson.ok, true);

    const getRes = await worker.fetch(
      new Request(`https://civictech.test/api/articles?slug=${encodeURIComponent(createJson.slug)}`),
      env
    );
    assert.equal(getRes.status, 200);
    const getJson = (await getRes.json()) as {
      ok: boolean;
      article: { video_aspect: string; video_poster: string; photo_url: string };
    };
    assert.equal(getJson.article.video_aspect, '9:16');
    assert.equal(getJson.article.video_poster, '/media/images/poster.webp');
    assert.equal(getJson.article.photo_url, uploadJson.url);

    assert.equal(
      resolveSeoImage(getJson.article.photo_url, 'https://civictech.test', getJson.article.video_poster),
      'https://civictech.test/media/images/poster.webp'
    );
    assert.equal(
      resolveSeoImage('/media/videos/clip.mp4', 'https://civictech.test', ''),
      'https://civictech.test/images/congress-session.jpg'
    );
  } finally {
    await platform.dispose();
  }
});
