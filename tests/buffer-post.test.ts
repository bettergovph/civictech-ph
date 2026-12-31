import assert from 'node:assert/strict';
import test from 'node:test';
import { postArticleToBuffer } from '../functions/_lib/bufferPost';

test('postArticleToBuffer no-ops cleanly when credentials or channel IDs are missing', async () => {
  const res1 = await postArticleToBuffer({}, { slug: 'test-story', title: 'Test', deck: 'Summary' });
  assert.deepEqual(res1, { attempted: false, postedCount: 0, errors: [] });

  const res2 = await postArticleToBuffer(
    { BUFFER_API_KEY: 'key-123', BUFFER_CHANNEL_IDS: ' , ' },
    { slug: 'test-story', title: 'Test', deck: 'Summary' }
  );
  assert.deepEqual(res2, { attempted: false, postedCount: 0, errors: [] });
});

test('postArticleToBuffer uploads cover image via tus and retries Instagram and Facebook with type metadata', async () => {
  const originalFetch = globalThis.fetch;
  const createRequests: Array<{ channelId: string; hasAsset: boolean; igType?: string; fbType?: string; text: string }> = [];

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);

    if (url === 'https://civictech.ph/media/images/cover.webp') {
      return new Response(new Uint8Array([1, 2, 3, 4]), {
        status: 200,
        headers: { 'Content-Type': 'image/webp' },
      });
    }

    if (url === 'https://uploads.buffer.com/uploads' && init?.method === 'POST') {
      const headers = new Headers(init.headers);
      assert.equal(headers.get('Content-Type'), 'application/offset+octet-stream');
      assert.equal(headers.get('Upload-Length'), '4');
      assert.ok(init.body instanceof Uint8Array && init.body.byteLength === 4);
      return new Response('', {
        status: 201,
        headers: {
          Location: 'https://uploads.buffer.com/uploads/abc',
          'asset-id': 'asset_999',
        },
      });
    }

    const body = JSON.parse(String(init?.body || '{}')) as {
      query?: string;
      variables?: {
        input?: {
          text?: string;
          channelId?: string;
          assets?: Array<{ image?: { id?: string } }>;
          metadata?: { instagram?: { type?: string }; facebook?: { type?: string } };
        };
      };
    };

    if (body.query?.includes('GetOrganization')) {
      return new Response(
        JSON.stringify({ data: { account: { organizations: [{ id: 'org_1' }] } } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (body.query?.includes('GetChannels')) {
      return new Response(
        JSON.stringify({
          data: {
            channels: [
              { id: 'ch_x', service: 'twitter' },
              { id: 'ch_ig', service: 'instagram' },
              { id: 'ch_fb', service: 'facebook' },
            ],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const vars = body.variables?.input ?? {};
    const igType = vars.metadata?.instagram?.type;
    const fbType = vars.metadata?.facebook?.type;
    createRequests.push({
      channelId: vars.channelId || '',
      hasAsset: Boolean(vars.assets?.[0]?.image?.id === 'asset_999'),
      igType,
      fbType,
      text: vars.text || '',
    });

    if (vars.channelId === 'ch_ig' && !igType) {
      return new Response(
        JSON.stringify({
          data: {
            createPost: {
              message: 'Invalid post: Instagram posts require a type (post, story, or reel).',
            },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (vars.channelId === 'ch_fb' && !fbType) {
      return new Response(
        JSON.stringify({
          data: {
            createPost: {
              message: 'Invalid post: Facebook posts require a type (post, reel, or story).',
            },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ data: { createPost: { post: { id: `post_${vars.channelId}` } } } }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as typeof fetch;

  try {
    const result = await postArticleToBuffer(
      {
        BUFFER_API_KEY: 'buf_test_key',
        BUFFER_CHANNEL_IDS: 'ch_x, ch_ig, ch_fb',
        SITE_URL: 'https://civictech.ph/',
      },
      {
        slug: 'budget-2027-audit',
        title: '2027 Budget Audit Released',
        deck: 'A'.repeat(300),
        photoUrl: '/media/images/cover.webp',
        category: 'budget',
      }
    );

    assert.equal(result.attempted, true);
    assert.equal(result.postedCount, 3);
    assert.deepEqual(result.errors, []);
    assert.equal(createRequests.length, 5); // ch_x + ch_ig (initial+retry) + ch_fb (initial+retry)
    assert.ok(createRequests.every((r) => r.hasAsset));
    const xReq = createRequests.find((r) => r.channelId === 'ch_x');
    const igRetry = createRequests.find((r) => r.channelId === 'ch_ig' && r.igType === 'post');
    const fbRetry = createRequests.find((r) => r.channelId === 'ch_fb' && r.fbType === 'post');
    assert.ok(xReq && xReq.text.length <= 275);
    assert.ok(igRetry && igRetry.text.includes('A'.repeat(300)));
    assert.ok(fbRetry && fbRetry.text.includes('A'.repeat(300)));

    // Also verify reading cover image directly from R2 UPLOADS without HTTP self-fetch.
    let r2KeyRead = '';
    const r2Result = await postArticleToBuffer(
      {
        BUFFER_API_KEY: 'buf_test_key',
        BUFFER_CHANNEL_IDS: 'ch_fb',
        SITE_URL: 'https://civictech.ph',
        UPLOADS: {
          get: async (key: string) => {
            r2KeyRead = key;
            return {
              httpMetadata: { contentType: 'image/webp' },
              arrayBuffer: async () => new Uint8Array([5, 6, 7, 8]).buffer,
            } as unknown as R2ObjectBody;
          },
        } as unknown as R2Bucket,
      },
      {
        slug: 'r2-cover-test',
        title: 'R2 Cover Test',
        deck: 'Summary',
        photoUrl: '/media/images/r2-only.webp',
        category: 'budget',
      }
    );
    assert.equal(r2KeyRead, 'images/r2-only.webp');
    assert.equal(r2Result.postedCount, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('postArticleToBuffer sends saveToDraft: true when BUFFER_POST_MODE is draft', async () => {
  const originalFetch = globalThis.fetch;
  let capturedInput: Record<string, unknown> | undefined;

  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body || '{}')) as {
      variables?: { input?: Record<string, unknown> };
    };
    capturedInput = body.variables?.input;
    return new Response(
      JSON.stringify({ data: { createPost: { post: { id: 'post_draft_1' } } } }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as typeof fetch;

  try {
    const result = await postArticleToBuffer(
      {
        BUFFER_API_KEY: 'buf_test_key',
        BUFFER_CHANNEL_IDS: 'ch_fb',
        BUFFER_POST_MODE: 'draft',
      },
      { slug: 'draft-test', title: 'Draft Test', deck: 'Summary' }
    );
    assert.equal(result.postedCount, 1);
    assert.equal(capturedInput?.saveToDraft, true);
    assert.equal(capturedInput?.mode, 'addToQueue');
  } finally {
    globalThis.fetch = originalFetch;
  }
});
