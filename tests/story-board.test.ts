import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';
import { getPlatformProxy } from 'wrangler';
import worker, { type Env } from '../worker/index';
import { STORY_LIMITS } from '../functions/api/story-ideas';
import { parseStorySheet, parseTsv } from '../src/lib/storySheet';

test('story rows pasted from a spreadsheet keep their columns, line breaks and quotes', () => {
  assert.deepEqual(parseTsv('a\t"two\nlines"\t"say ""hi"""\r\n\t\t\r\nb\tc\t'), [
    ['a', 'two lines', 'say "hi"'],
    ['b', 'c', ''],
  ]);

  const sheet = [
    'No.\tPillar\tStory angle (working title)\tPlain-words hook (a 7-year-old gets it)\tFormat\tVoice / lens\tWhat the reader takes away\tPeople or sources to tap\tVideo add-on?\tOwner\tStatus',
    '1\t1a. Apps\tEagle Eye: what it watches\tLike a lifeguard for public data.\tExplainer\tAll\tHow to read it\tEagle Eye builders\tYes\tTina\tIdea',
    '2\t1a. Apps\tNo owner yet\tA hook.\tList\tAll\t\t\tNo\t\tIdea',
    '3\t1a. Apps\t\tRow without a title\tList\tAll\t\t\tNo\t\tIdea',
  ].join('\n');
  assert.deepEqual(parseStorySheet(sheet, STORY_LIMITS), [
    {
      title: 'Eagle Eye: what it watches',
      angle: 'Like a lifeguard for public data.',
      format: 'Explainer',
      sources: 'Talk to: Eagle Eye builders\nReader takes away: How to read it\nWriter in the sheet: Tina',
    },
    { title: 'No owner yet', angle: 'A hook.', format: 'List', sources: '' },
  ]);
  // Without the header row the columns are a guess, so ask for it instead.
  assert.equal(parseStorySheet('1\tApps\tEagle Eye\tA hook', STORY_LIMITS), null);
});

test('writers pitch and claim, editors approve, and the card follows the draft to publication', async (t) => {
  const platform = await getPlatformProxy<Env>({ persist: false });
  const issuer = 'https://story-board.clerk.test';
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
    const jwk = { ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid: 'stories-test', use: 'sig', alg: 'RS256' };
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
      reader: makeUser('reader', ''),
      unnamed: { ...makeUser('unnamed', 'writer'), first_name: '', last_name: '' },
    };
    t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
      const url = new URL(input instanceof Request ? input.url : input);
      if (url.href === `${issuer}/.well-known/jwks.json`) return Response.json({ keys: [jwk] });
      const id = decodeURIComponent(url.pathname.split('/').pop() || '') as keyof typeof users;
      return users[id] ? Response.json(users[id]) : new Response(null, { status: 404 });
    });

    const tokens = new Map<string, string>();
    for (const id of Object.keys(users)) {
      const header = Buffer.from(JSON.stringify({ alg: 'RS256', kid: 'stories-test' })).toString('base64url');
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
    type Story = {
      id: string; title: string; status: string; claimedById: string; claimedByName: string; reviewNote: string;
      articleSlug: string; articleStatus: string; sources: string;
    };
    const path = '/api/story-ideas';
    const board = async (id: string) => ((await (await req(id, 'GET', path)).json()) as { stories: Story[] }).stories;
    const find = async (id: string, storyId: string) => (await board(id)).find((s) => s.id === storyId);
    const pitch = async (id: string, body: object) => {
      const res = await req(id, 'POST', path, body);
      assert.equal(res.status, 201);
      return ((await res.json()) as { story: Story }).story;
    };
    const act = async (id: string, storyId: string, action: string, extra: object = {}) =>
      req(id, 'PATCH', path, { id: storyId, action, ...extra });

    // Staff only, and a pitch needs a title and an angle.
    const idea = { title: 'How we review a bill', angle: 'Our checklist, in plain words.', category: 'policy', sources: 'Policy team' };
    assert.equal((await req(null, 'GET', path)).status, 401);
    assert.equal((await req('reader', 'GET', path)).status, 403);
    assert.equal((await req('reader', 'POST', path, idea)).status, 403);
    assert.equal((await req('writer', 'POST', path, { ...idea, title: '  ' })).status, 400);
    assert.equal((await req('writer', 'POST', path, { ...idea, angle: '' })).status, 400);
    assert.equal((await req('writer', 'POST', path, { ...idea, title: 'x'.repeat(161) })).status, 400);
    assert.equal((await req('writer', 'POST', path, { ...idea, sources: 5 })).status, 400);
    assert.equal((await req('writer', 'POST', path, { ...idea, category: '<b>' })).status, 400);

    // A pitch waits for an editor. Nobody can claim it, or approve it, before that.
    const first = await pitch('writer', idea);
    assert.equal(first.status, 'pitched');
    assert.equal((await act('writer', first.id, 'approve')).status, 403);
    assert.equal((await act('reviewer', first.id, 'approve')).status, 403);
    assert.equal((await act('other', first.id, 'claim')).status, 409);
    assert.equal((await act('other', first.id, 'edit', idea)).status, 403);
    assert.equal((await act('writer', first.id, 'edit', { ...idea, title: 'How we read a bill' })).status, 200);
    assert.equal((await act('writer', first.id, 'nonsense')).status, 400);
    assert.equal((await act('writer', 'missing', 'claim')).status, 404);

    // Approved without "I want to write this": open to everyone. Only one writer gets it.
    assert.equal((await act('editor', first.id, 'approve')).status, 200);
    assert.equal((await find('other', first.id))?.status, 'open');
    assert.equal((await act('editor', first.id, 'approve')).status, 409);
    assert.equal((await act('reviewer', first.id, 'claim')).status, 403);
    const claims = await Promise.all([act('writer', first.id, 'claim'), act('other', first.id, 'claim')]);
    assert.deepEqual(claims.map((r) => r.status).sort(), [200, 409]);
    const owner = (await find('editor', first.id))!.claimedById;
    const loser = owner === 'writer' ? 'other' : 'writer';
    assert.equal((await act(loser, first.id, 'release')).status, 403);
    assert.equal((await act(loser, first.id, 'start_draft')).status, 403);

    // Starting a draft fills in the title and angle, belongs to the claimer, and happens once.
    const starts = await Promise.all([act(owner, first.id, 'start_draft'), act(owner, first.id, 'start_draft')]);
    assert.deepEqual(starts.map((r) => r.status).sort(), [201, 409]);
    const drafts = await env.DB.prepare('SELECT slug, title_en, deck_en, body_en, category, status, author_email FROM articles').all();
    assert.deepEqual(drafts.results, [
      { slug: 'how-we-read-a-bill', title_en: 'How we read a bill', deck_en: idea.angle, body_en: '', category: 'policy', status: 'draft', author_email: `${owner}@example.org` },
    ]);
    assert.equal((await find('editor', first.id))?.articleStatus, 'draft');

    // An empty draft cannot be approved or tagged ready.
    assert.equal((await req('editor', 'PATCH', '/api/articles', { slug: 'how-we-read-a-bill', reviewAction: 'approve' })).status, 400);
    assert.equal((await req('reviewer', 'PATCH', '/api/articles', { slug: 'how-we-read-a-bill', reviewAction: 'mark_ready' })).status, 400);

    // The card follows the article through a slug rename and publication.
    const saved = await req(owner, 'PATCH', '/api/articles', {
      slug: 'how-we-read-a-bill', newSlug: 'reading-a-bill', title: 'How we read a bill', deck: idea.angle, category: 'policy', content: 'Body text.', status: 'pending_review',
    });
    assert.equal(saved.status, 200);
    assert.deepEqual([(await find('editor', first.id))?.articleSlug, (await find('editor', first.id))?.articleStatus], ['reading-a-bill', 'pending_review']);
    assert.equal((await req('admin', 'PATCH', '/api/articles', { slug: 'reading-a-bill', transferToUserId: 'editor' })).status, 200);
    assert.equal((await find('writer', first.id))?.claimedByName, 'editor Staff');
    assert.equal((await req('editor', 'PATCH', '/api/articles', { slug: 'reading-a-bill', reviewAction: 'approve' })).status, 200);
    assert.equal((await find('writer', first.id))?.articleStatus, 'published');
    assert.equal((await act('editor', first.id, 'release')).status, 409);

    // Deleting the article hands the story back to its writer without a draft.
    assert.equal((await req('admin', 'DELETE', '/api/articles?slug=reading-a-bill')).status, 200);
    assert.deepEqual([(await find('editor', first.id))?.status, (await find('editor', first.id))?.articleSlug], ['claimed', '']);
    assert.equal((await act('editor', first.id, 'release')).status, 200);
    assert.deepEqual([(await find('editor', first.id))?.status, (await find('editor', first.id))?.claimedById], ['open', '']);

    // "I want to write this" assigns the story to the pitcher on approval.
    const mine = await pitch('writer', { title: 'My own story', angle: 'I will write it.', wantsToWrite: true });
    assert.equal(mine.status, 'pitched');
    assert.equal((await act('admin', mine.id, 'approve')).status, 200);
    assert.deepEqual([(await find('other', mine.id))?.status, (await find('other', mine.id))?.claimedById], ['claimed', 'writer']);

    // Declined pitches and their notes stay between the pitcher and the editors, and can be approved later.
    const declined = await pitch('writer', { title: 'Maybe later', angle: 'An idea.' });
    assert.equal((await act('editor', declined.id, 'decline', { note: 'x'.repeat(501) })).status, 400);
    assert.equal((await act('editor', declined.id, 'decline', { note: 'Covered last week' })).status, 200);
    assert.equal((await find('writer', declined.id))?.reviewNote, 'Covered last week');
    assert.equal(await find('other', declined.id), undefined);
    assert.equal((await act('other', declined.id, 'claim')).status, 404);
    assert.equal((await act('editor', declined.id, 'approve')).status, 200);
    assert.equal((await find('other', declined.id))?.status, 'open');

    // Writers withdraw only their own unapproved pitches; editors can remove any card.
    const withdrawn = await pitch('writer', { title: 'Never mind', angle: 'An idea.' });
    assert.equal((await req('other', 'DELETE', `${path}?id=${withdrawn.id}`)).status, 403);
    assert.equal((await req('writer', 'DELETE', `${path}?id=${withdrawn.id}`)).status, 200);
    assert.equal((await req('writer', 'DELETE', `${path}?id=${declined.id}`)).status, 403);
    assert.equal((await req('editor', 'DELETE', `${path}?id=${declined.id}`)).status, 200);

    // Editors' own ideas skip the queue, and they can import a list. Known titles are skipped.
    assert.equal((await pitch('editor', { title: 'Editor idea', angle: 'Open to all.' })).status, 'open');
    const ideas = [{ title: 'EDITOR IDEA' }, { title: 'Kapwa Help', sources: 'Talk to: Kapwa Help' }, { title: 'kapwa help' }];
    assert.equal((await req('writer', 'POST', path, { ideas })).status, 403);
    assert.equal((await req('editor', 'POST', path, { ideas: [] })).status, 400);
    assert.equal((await req('editor', 'POST', path, { ideas: Array(51).fill({ title: 'x' }) })).status, 400);
    const before = (await board('editor')).length;
    assert.equal((await req('editor', 'POST', path, { ideas: [{ title: 'Good row' }, { title: '' }] })).status, 400);
    assert.equal((await board('editor')).length, before);
    const imported = (await (await req('editor', 'POST', path, { ideas })).json()) as { added: number; skipped: number };
    assert.deepEqual([imported.added, imported.skipped], [1, 2]);

    // An account without a name must not show its email, on the board or in the public byline.
    const unnamed = await pitch('unnamed', { title: 'No name set', angle: 'An idea.', wantsToWrite: true });
    assert.equal((await act('editor', unnamed.id, 'approve')).status, 200);
    assert.equal((await act('unnamed', unnamed.id, 'start_draft')).status, 201);
    const byline = await env.DB.prepare("SELECT author_name FROM articles WHERE slug = 'no-name-set'").first<{ author_name: string }>();
    assert.equal(byline?.author_name, 'CivicTech Journal Newsroom');

    // Account details are never part of the board.
    assert.ok(!JSON.stringify(await board('editor')).includes('@example.org'));
  } finally {
    await platform.dispose();
  }
});
