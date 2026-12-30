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

test('postArticleToBuffer sends createPost mutations and counts successes vs errors', async () => {
  const originalFetch = globalThis.fetch;
  const requests: Array<{ url: string; text: string; channelId: string; mode: string }> = [];

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body || '{}')) as {
      variables?: { input?: { text?: string; channelId?: string; mode?: string } };
    };
    const vars = body.variables?.input ?? {};
    requests.push({
      url: String(input),
      text: vars.text || '',
      channelId: vars.channelId || '',
      mode: vars.mode || '',
    });

    if (vars.channelId === 'ch_fail') {
      return new Response(
        JSON.stringify({ data: { createPost: { message: 'Channel requires media' } } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ data: { createPost: { post: { id: 'post_123', text: vars.text } } } }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as typeof fetch;

  try {
    const longDeck = 'A'.repeat(300);
    const result = await postArticleToBuffer(
      {
        BUFFER_API_KEY: 'buf_test_key',
        BUFFER_CHANNEL_IDS: 'ch_fb, ch_fail',
        SITE_URL: 'https://civictech.ph/',
      },
      {
        slug: 'budget-2027-audit',
        title: '2027 Budget Audit Released',
        deck: longDeck,
      }
    );

    assert.equal(result.attempted, true);
    assert.equal(result.postedCount, 1);
    assert.equal(result.errors.length, 1);
    assert.match(result.errors[0], /Channel requires media/);
    assert.equal(requests.length, 2);
    assert.equal(requests[0].url, 'https://api.buffer.com');
    assert.equal(requests[0].mode, 'addToQueue');
    assert.ok(requests[0].text.length <= 275);
    assert.ok(requests[0].text.includes('https://civictech.ph/article/budget-2027-audit'));
  } finally {
    globalThis.fetch = originalFetch;
  }
});
