import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getPlatformProxy } from 'wrangler';
import worker, { type Env } from '../worker/index';

// Goes through worker.fetch so the request-security filter is exercised, not just the handler.
test('logged-out directory submissions reach the handler without Turnstile and are form rate limited', async () => {
  const platform = await getPlatformProxy<Env>({ persist: false });
  const allow = { limit: async () => ({ success: true }) };
  const env = { ...platform.env, API_RATE_LIMITER: allow, FORM_RATE_LIMITER: allow, USER_RATE_LIMITER: allow,
    SITE_URL: 'https://civictech.test' } as Env;
  const submission = { action: 'create', kind: 'project', title: 'Public Submit Probe', summary: 'Suggested by a logged-out visitor.', status: 'alpha' };
  const post = (body: Record<string, unknown>, overrides: Partial<Env> = {}) => worker.fetch(new Request('https://civictech.test/api/directory', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  }), { ...env, ...overrides } as Env);
  const pending = async () => (await env.DB.prepare("SELECT COUNT(*) AS n FROM directory_submissions WHERE status = 'pending'").first<{ n: number }>())!.n;
  try {
    const ok = await post(submission);
    assert.equal(ok.status, 201);
    assert.equal(((await ok.json()) as { mode: string }).mode, 'pending');
    assert.equal(await pending(), 1);

    const limited = await post(submission, { FORM_RATE_LIMITER: { limit: async () => ({ success: false }) } } as Partial<Env>);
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
