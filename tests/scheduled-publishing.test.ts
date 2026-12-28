import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';
import { getPlatformProxy } from 'wrangler';
import * as entry from '../worker/index';
import { NEWS_DESK_CRON, PUBLISH_CRON } from '../worker/crons';
import { parsePublishAt, publishDueArticles, toSqlTime } from '../functions/_lib/scheduledPublishing';
import { formatManilaTime, fromManilaInput, toManilaDate, toManilaInput } from '../src/lib/manilaTime';

test('schedule times are read and shown in Philippine time', () => {
  const now = new Date('2027-01-01T00:00:00Z');
  assert.deepEqual(parsePublishAt(fromManilaInput('2027-01-05T07:00'), now), { ok: true, publishAt: '2027-01-04 23:00:00' });
  assert.equal(toManilaInput('2027-01-04 23:00:00'), '2027-01-05T07:00');
  assert.match(formatManilaTime('2027-01-04 23:00:00', 'en'), /Jan 5, 2027.*7:00/);
  // Readers see the Philippine date, even for a morning article that is still "yesterday" in UTC.
  assert.equal(toManilaDate('2027-01-04 23:00:00'), '2027-01-05');
  assert.equal(toManilaDate('2027-01-04 15:59:59'), '2027-01-04');
  assert.equal(toManilaDate('2027-01-04'), '2027-01-04');

  for (const bad of [undefined, '', 'tomorrow', '2027-01-05T07:00', '2027-01-05', '2026-12-31T23:00:00Z', '2028-06-01T00:00:00Z']) {
    assert.equal(parsePublishAt(bad, now).ok, false, String(bad));
  }
});

const worker = entry.default;
type Env = entry.Env;

test('the Worker entry file exports only what the Workers runtime accepts', () => {
  for (const [name, value] of Object.entries(entry)) {
    if (name !== 'default') assert.equal(typeof value, 'function', `${name} would stop the Worker from starting`);
  }
});

test('the Worker recognises every cron trigger in wrangler.jsonc', async () => {
  const config = await readFile(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
  const crons = JSON.parse(`[${config.match(/"crons":\s*\[([^\]]*)\]/)![1]}]`);
  assert.deepEqual(crons.sort(), [PUBLISH_CRON, NEWS_DESK_CRON].sort());
});

test('editors schedule articles, and only approved ones go live when their time comes', async (t) => {
  const platform = await getPlatformProxy<Env>({ persist: false });
  const issuer = 'https://schedule.clerk.test';
  const allow = { limit: async () => ({ success: true }) };
  const env = {
    ...platform.env,
    CLERK_ISSUER: issuer,
    CLERK_SECRET_KEY: 'test-secret',
    CLERK_AUTHORIZED_PARTIES: 'https://civictech.test',
    API_RATE_LIMITER: allow,
    USER_RATE_LIMITER: allow,
    FORM_RATE_LIMITER: allow,
    NEWS_DESK_ENABLED: 'true',
    ANTHROPIC_API_KEY: 'test-key',
  } as Env;

  try {
    for (const name of (await readdir(new URL('../db/migrations/', import.meta.url))).sort()) {
      const sql = await readFile(new URL(`../db/migrations/${name}`, import.meta.url), 'utf8');
      await env.DB.batch(sql.split(';').map((s) => s.trim()).filter(Boolean).map((s) => env.DB.prepare(s)));
    }
    await env.DB.prepare('DELETE FROM articles').run();

    // the timer can run before anything else after a deploy
    const hasColumn = async () =>
      (await env.DB.prepare("SELECT name FROM pragma_table_info('articles') WHERE name = 'publish_at'").all()).results.length === 1;
    assert.equal(await hasColumn(), false, 'No migration adds publish_at');
    await worker.scheduled({ cron: PUBLISH_CRON } as ScheduledController, env);
    assert.equal(await hasColumn(), true, 'The Worker adds publish_at itself');

    const pair = await crypto.subtle.generateKey(
      { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
      true,
      ['sign', 'verify']
    );
    const jwk = { ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid: 'schedule-test', use: 'sig', alg: 'RS256' };
    const roles: Record<string, string> = { admin: 'admin', editor: 'editor', reviewer: 'reviewer', writer: 'writer' };
    const clerkUser = (id: string) => ({
      id, first_name: id, last_name: 'Staff', image_url: '', banned: false, locked: false,
      public_metadata: { role: roles[id] }, unsafe_metadata: {}, primary_email_address_id: `email_${id}`,
      email_addresses: [{ id: `email_${id}`, email_address: `${id}@example.org`, verification: { status: 'verified' } }],
    });
    const outside: string[] = [];
    t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
      const url = new URL(input instanceof Request ? input.url : input);
      if (url.href === `${issuer}/.well-known/jwks.json`) return Response.json({ keys: [jwk] });
      if (url.origin !== 'https://api.clerk.com') {
        outside.push(url.origin);
        return new Response(null, { status: 503 });
      }
      if (url.pathname === '/v1/users') return Response.json(Object.keys(roles).map(clerkUser));
      return Response.json(clerkUser(url.pathname.split('/').pop()!));
    });
    const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const tokens: Record<string, string> = {};
    for (const id of Object.keys(roles)) {
      const unsigned = `${b64({ alg: 'RS256', kid: 'schedule-test' })}.${b64({ sub: id, sid: `sess_${id}`, iss: issuer, exp: Math.floor(Date.now() / 1000) + 600, azp: 'https://civictech.test' })}`;
      const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', pair.privateKey, new TextEncoder().encode(unsigned));
      tokens[id] = `${unsigned}.${Buffer.from(signature).toString('base64url')}`;
    }
    const call = async (id: string, method: string, path: string, body?: unknown) => {
      const response = await worker.fetch(
        new Request(`https://civictech.test${path}`, {
          method,
          headers: { 'Content-Type': 'application/json', ...(tokens[id] ? { Authorization: `Bearer ${tokens[id]}` } : {}) },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        }),
        env
      );
      return { status: response.status, data: (await response.json()) as Record<string, any> };
    };
    const patch = (id: string, body: unknown) => call(id, 'PATCH', '/api/articles', body);
    const row = (slug: string) => env.DB.prepare('SELECT * FROM articles WHERE slug = ?').bind(slug).first<Record<string, any>>();
    const publicSlugs = async () => ((await call('', 'GET', '/api/articles')).data.articles as { slug: string }[]).map((a) => a.slug);
    const add = (slug: string, fields: Record<string, unknown> = {}) => {
      const values: Record<string, unknown> = {
        slug, category: 'policy', kicker_en: 'Policy', title_en: slug, deck_en: 'Deck', body_en: 'Body',
        author_name: 'Writer', author_email: 'writer@example.org', status: 'pending_review', created_at: '2026-01-01 00:00:00', ...fields,
      };
      return env.DB.prepare(`INSERT INTO articles (${Object.keys(values).join(',')}) VALUES (${Object.keys(values).map(() => '?').join(',')})`)
        .bind(...Object.values(values)).run();
    };
    const inHours = (hours: number) => new Date(Date.now() + hours * 3_600_000);
    const edit = (slug: string, more: Record<string, unknown> = {}) => ({ slug, title: slug, deck: 'Deck', content: 'Body', category: 'policy', ...more });

    await add('live-lead', { status: 'published', is_featured: 1, created_at: '2026-06-01 00:00:00' });
    await add('story');
    const when = inHours(2);
    const schedule = { slug: 'story', reviewAction: 'schedule', publishAt: when.toISOString() };

    // Only editors and admins can schedule.
    assert.equal((await patch('', schedule)).status, 401);
    assert.equal((await patch('writer', schedule)).status, 403);
    assert.equal((await patch('reviewer', schedule)).status, 403);
    assert.equal((await patch('editor', { ...schedule, publishAt: inHours(-1).toISOString() })).status, 400);
    assert.equal((await patch('editor', { ...schedule, publishAt: undefined })).status, 400);
    assert.equal((await patch('editor', { ...schedule, slug: 'missing' })).status, 404);
    assert.equal((await patch('editor', { ...schedule, slug: 'live-lead' })).status, 409);
    assert.equal((await patch('editor', edit('live-lead', { status: 'ready_to_publish', publishAt: when.toISOString() }))).status, 409);
    assert.equal((await row('live-lead'))?.status, 'published', 'A live article is never taken offline by scheduling');
    assert.equal((await row('story'))?.publish_at, '');

    // The same checks as publishing apply: an article body, and open comments resolved or accepted.
    await add('empty', { body_en: '' });
    assert.equal((await patch('editor', { ...schedule, slug: 'empty' })).status, 400);
    await add('commented');
    assert.equal((await call('reviewer', 'POST', '/api/article-comments', { slug: 'commented', quote: 'Body', comment: 'Check this figure.' })).status, 201);
    assert.equal((await patch('editor', { ...schedule, slug: 'commented' })).status, 409);
    assert.equal((await patch('editor', { ...schedule, slug: 'commented', acknowledgeOpenComments: true })).status, 200);
    assert.equal((await patch('editor', { slug: 'commented', reviewAction: 'request_changes' })).status, 200);

    const scheduled = await patch('editor', schedule);
    assert.equal(scheduled.status, 200);
    assert.equal(scheduled.data.publishAt, toSqlTime(when));

    // Until then it stays private, including its schedule.
    assert.equal((await call('', 'GET', '/api/articles?slug=story')).status, 404);
    assert.equal((await call('editor', 'GET', '/api/articles?slug=story')).data.article.publish_at, toSqlTime(when));
    assert.deepEqual(await publishDueArticles(env.DB as never, inHours(1)), []);
    assert.deepEqual(await publicSlugs(), ['live-lead']);

    // An editor can fix a typo and keep the schedule. A writer's edit has to be approved again.
    assert.equal((await patch('editor', edit('story', { title: 'Fixed', status: 'ready_to_publish', publishAt: when.toISOString() }))).data.status, 'ready_to_publish');
    assert.equal((await row('story'))?.publish_at, toSqlTime(when));
    assert.equal((await patch('writer', edit('story', { status: 'ready_to_publish', publishAt: when.toISOString() }))).data.status, 'pending_review');
    assert.equal((await row('story'))?.publish_at, '');
    assert.deepEqual(await publishDueArticles(env.DB as never, inHours(3)), [], 'An unapproved edit never goes live by itself');

    // Every way out of "scheduled" clears the time.
    for (const reviewAction of ['mark_ready', 'request_changes', 'unschedule'] as const) {
      assert.equal((await patch('editor', schedule)).status, 200);
      assert.equal((await patch('editor', { slug: 'story', reviewAction })).status, 200, reviewAction);
      assert.equal((await row('story'))?.publish_at, '', reviewAction);
    }
    assert.equal((await patch('editor', { slug: 'story', reviewAction: 'unschedule' })).status, 409);

    // A new article can be scheduled from the form. As the next lead, it leaves the current one in place until it is live.
    const created = await call('editor', 'POST', '/api/articles', {
      title: 'Next lead', deck: 'Deck', content: 'Body', category: 'policy', isFeatured: true, status: 'ready_to_publish', publishAt: when.toISOString(),
    });
    assert.equal(created.status, 201);
    assert.equal((await row('live-lead'))?.is_featured, 1);
    assert.deepEqual(await publicSlugs(), ['live-lead']);

    // Going live: the go-live time becomes the article's date, so it is listed as new.
    assert.equal((await patch('editor', schedule)).status, 200);
    assert.deepEqual((await publishDueArticles(env.DB as never, inHours(2.1))).sort(), ['next-lead', 'story']);
    const live = await row('story');
    assert.equal(live?.status, 'published');
    assert.equal(live?.created_at, toSqlTime(when));
    assert.equal(live?.publish_at, '');
    assert.equal((await row('live-lead'))?.is_featured, 0);
    assert.equal((await row('next-lead'))?.is_featured, 1);
    assert.deepEqual(await publicSlugs(), ['next-lead', 'story', 'live-lead']);
    assert.deepEqual(await publishDueArticles(env.DB as never, inHours(3)), [], 'Runs are safe to repeat');

    // "Publish now" on a scheduled lead takes the homepage spot straight away.
    await add('early', { status: 'ready_to_publish', is_featured: 1, publish_at: toSqlTime(when) });
    assert.equal((await patch('editor', { slug: 'early', reviewAction: 'approve' })).status, 200);
    assert.equal((await row('early'))?.publish_at, '');
    assert.equal((await row('early'))?.is_featured, 1);
    assert.equal((await row('next-lead'))?.is_featured, 0);

    // Two leads due in the same run: the later one takes the spot.
    await add('lead-a', { status: 'ready_to_publish', is_featured: 1, publish_at: toSqlTime(inHours(4)) });
    await add('lead-b', { status: 'ready_to_publish', is_featured: 1, publish_at: toSqlTime(inHours(4.05)) });
    assert.deepEqual((await publishDueArticles(env.DB as never, inHours(5))).sort(), ['lead-a', 'lead-b']);
    assert.deepEqual(
      (await env.DB.prepare('SELECT slug FROM articles WHERE is_featured = 1').all<{ slug: string }>()).results.map((a) => a.slug),
      ['lead-b']
    );

    // The 5-minute trigger publishes and never starts the paid news desk; other triggers publish nothing.
    await add('due', { status: 'ready_to_publish', publish_at: '2026-01-02 00:00:00' });
    outside.length = 0;
    await worker.scheduled({ cron: '1 1 1 1 1' } as ScheduledController, env);
    assert.equal((await row('due'))?.status, 'ready_to_publish');
    await worker.scheduled({ cron: PUBLISH_CRON } as ScheduledController, env);
    assert.equal((await row('due'))?.status, 'published');
    assert.deepEqual(outside, []);
    await worker.scheduled({ cron: NEWS_DESK_CRON } as ScheduledController, env);
    assert.ok(outside.length > 0, 'The news desk still runs on its own trigger');
  } finally {
    await platform.dispose();
  }
});
