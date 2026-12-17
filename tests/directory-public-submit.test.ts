import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getPlatformProxy } from 'wrangler';
import worker, { type Env } from '../worker/index';

// Goes through worker.fetch so the request-security filter is exercised, not just the handler.
test('logged-out directory submissions reach the handler, need Turnstile, and are form rate limited', async t => {
  const platform = await getPlatformProxy<Env>({ persist: false });
  const allow = { limit: async () => ({ success: true }) };
  const env = { ...platform.env, API_RATE_LIMITER: allow, FORM_RATE_LIMITER: allow, USER_RATE_LIMITER: allow,
    SITE_URL: 'https://civictech.test', TURNSTILE_SECRET_KEY: 'turnstile-test' } as Env;
  let verification = { success: true, hostname: 'civictech.test', action: 'directory_submit' };
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    assert.equal(url, 'https://challenges.cloudflare.com/turnstile/v0/siteverify');
    return Response.json(verification);
  });
  const submission = { action: 'create', kind: 'project', title: 'Public Submit Probe', summary: 'Suggested by a logged-out visitor.', status: 'alpha' };
  const post = (body: Record<string, unknown>, overrides: Partial<Env> = {}) => worker.fetch(new Request('https://civictech.test/api/directory', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  }), { ...env, ...overrides } as Env);
  const pending = async () => (await env.DB.prepare("SELECT COUNT(*) AS n FROM directory_submissions WHERE status = 'pending'").first<{ n: number }>())!.n;
  try {
    assert.equal((await post(submission)).status, 400, 'missing Turnstile token');
    verification = { ...verification, success: false };
    assert.equal((await post({ ...submission, turnstileToken: 'bad-token' })).status, 400, 'failed Turnstile check');
    verification = { ...verification, success: true };
    assert.equal((await post({ ...submission, turnstileToken: 'test-token' }, { TURNSTILE_SECRET_KEY: undefined })).status, 400, 'fails closed without a secret');
    assert.equal(await pending(), 0);

    const ok = await post({ ...submission, turnstileToken: 'test-token' });
    assert.equal(ok.status, 201);
    assert.equal(((await ok.json()) as { mode: string }).mode, 'pending');
    assert.equal(await pending(), 1);

    const limited = await post({ ...submission, turnstileToken: 'test-token' }, { FORM_RATE_LIMITER: { limit: async () => ({ success: false }) } } as Partial<Env>);
    assert.equal(limited.status, 429);
    assert.equal(await pending(), 1);

    // Other directory writes still need a signed-in user.
    for (const method of ['PATCH', 'DELETE']) {
      const res = await worker.fetch(new Request('https://civictech.test/api/directory', { method, headers: { 'Content-Type': 'application/json' }, body: '{}' }), env);
      assert.equal(res.status, 401, method);
    }
  } finally {
    await platform.dispose();
  }
});
