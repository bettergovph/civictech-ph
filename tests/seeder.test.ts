import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fetchRecentStoriesWindow, type StorySummary } from '../functions/_lib/newsDesk/biasd';
import { evaluateStoryForSeeder, filterStoriesForSeeder } from '../functions/_lib/seederFilter';
import { getPlatformProxy } from 'wrangler';
import { handleBookmarksDelete, handleBookmarksGet, handleBookmarksPost } from '../functions/api/bookmarks';
import { handleSeederGet } from '../functions/api/seeder';
import type { Env } from '../worker/index';

const NOW = Date.parse('2026-12-13T08:00:00Z');
const hoursAgo = (h: number) => new Date(NOW - h * 3_600_000).toISOString();

function story(overrides: Partial<StorySummary>): StorySummary {
  return {
    storyId: overrides.storyId ?? 's-1',
    headline: overrides.headline ?? '',
    category: overrides.category ?? '',
    outlets: overrides.outlets ?? ['inquirer'],
    outletCount: overrides.outletCount ?? 1,
    lastSeenAt: overrides.lastSeenAt ?? hoursAgo(2),
    entities: overrides.entities ?? [],
  };
}

test('seeder filter accepts all 10 CivicTech PH categories when anchored to civic tech & governance', () => {
  const positiveCases: Array<{ expected: string; item: StorySummary }> = [
    {
      expected: 'open-data',
      item: story({ storyId: 'od', headline: 'DBM launches machine-readable Open Data portal for local budgets', category: 'technology' }),
    },
    {
      expected: 'budget',
      item: story({ storyId: 'bg', headline: 'Watchdogs urge Congress to open bicameral General Appropriations Act deliberations', category: 'politics' }),
    },
    {
      expected: 'elections',
      item: story({ storyId: 'el', headline: 'Comelec and PPCRV test transparency server for automated election returns', category: 'nation' }),
    },
    {
      expected: 'policy',
      item: story({ storyId: 'po', headline: 'Senate committee advances Freedom of Information bill and E-Governance Act', category: 'politics' }),
    },
    {
      expected: 'digital-services',
      item: story({ storyId: 'ds', headline: 'DICT rolls out eGovPH app update for PhilSys digital ID verification', category: 'technology' }),
    },
    {
      expected: 'tools',
      item: story({ storyId: 'tl', headline: 'Volunteers release open-source PhilGEPS budget tracker on GitHub', category: 'technology' }),
    },
    {
      expected: 'opinion',
      item: story({ storyId: 'op', headline: 'Opinion: Why eGovPH and Open Data portals still fail mobile-first citizens', category: 'opinion' }),
    },
    {
      expected: 'community',
      item: story({ storyId: 'cm', headline: 'BetterGov and PH-OGP civil society groups launch barangay transparency drive', category: 'nation' }),
    },
    {
      expected: 'videos',
      item: story({ storyId: 'vd', headline: 'Recorded public forum: Explaining COA audit findings and PhilGEPS procurement', category: 'nation' }),
    },
    {
      expected: 'events',
      item: story({ storyId: 'ev', headline: 'Open Data Day hackathon invites civic tech volunteers to build LGU budget tools', category: 'technology' }),
    },
  ];

  for (const { expected, item } of positiveCases) {
    const res = evaluateStoryForSeeder(item);
    assert.equal(res.accepted, true, `Expected "${item.headline}" to be accepted`);
    assert.equal(res.match.category, expected, `Expected "${item.headline}" -> ${expected}, got ${res.match.category}`);
  }
});

test('seeder filter strictly rejects off-beat noise, crime, sports, showbiz, weather, and unanchored generics', () => {
  const rejectedCases: StorySummary[] = [
    story({ storyId: 'n1', headline: 'UAAP: FEU-Diliman sweeps UST in volleyball Finals', category: 'sports' }),
    story({ storyId: 'n2', headline: 'Suspect arrested in Quezon City buy-bust operation', category: '' }),
    story({ storyId: 'n3', headline: 'PAGASA warns of LPA and thunderstorm advisory over Visayas', category: 'region' }),
    story({ storyId: 'n4', headline: 'Showbiz couple headlines new teleserye concert', category: 'entertainment' }),
    story({ storyId: 'n5', headline: 'Opinion: Why Gilas needs a new point guard for FIBA', category: 'opinion' }),
    story({ storyId: 'n6', headline: 'Tech event launches new iPhone and MacBook Pro in Manila', category: 'technology' }),
    story({ storyId: 'n7', headline: 'Pulse Asia survey shows shifting senatorial bet trust ratings', category: 'politics' }),
    story({ storyId: 'n8', headline: 'Peso hits record low as PSEi drops amid Wall Street selloff', category: 'business' }),
    story({ storyId: 'n9', headline: 'Trump and Biden trade barbs in foreign policy speech', category: 'world' }),
    story({ storyId: 'n10', headline: 'Local community holds weekend food festival and raffle', category: 'region' }),
  ];

  for (const item of rejectedCases) {
    const res = evaluateStoryForSeeder(item);
    assert.equal(res.accepted, false, `Expected "${item.headline}" to be rejected`);
  }

  // Exception: disaster-tech / open-data tool story SHOULD be accepted
  const noah = evaluateStoryForSeeder(
    story({ storyId: 'ok-noah', headline: 'Project NOAH open data portal adds real-time typhoon flood maps', category: 'technology' })
  );
  assert.equal(noah.accepted, true);
});

test('fetchRecentStoriesWindow paginates up to 48 hours and deduplicates stories', async () => {
  const page0 = Array.from({ length: 100 }, (_, i) => ({
    story_id: `p0-${i}`,
    headline: `DICT eGovPH service update ${i}`,
    category_code: 'technology',
    outlet: ['inquirer'],
    outlet_count: 1,
    last_seen_at: hoursAgo(i * 0.3), // 0h .. 29.7h
  }));
  const page1 = [
    {
      story_id: 'p0-99', // duplicate across page boundary
      headline: 'DICT eGovPH service update 99',
      category_code: 'technology',
      outlet: ['inquirer'],
      outlet_count: 1,
      last_seen_at: hoursAgo(29.7),
    },
    {
      story_id: 'p1-40h',
      headline: 'COA flags unprogrammed funds in DPWH audit report',
      category_code: 'politics',
      outlet: ['gma-news'],
      outlet_count: 1,
      last_seen_at: hoursAgo(40),
    },
    {
      story_id: 'p1-55h-too-old',
      headline: 'Old FOI bill story',
      category_code: 'politics',
      outlet: ['rappler'],
      outlet_count: 1,
      last_seen_at: hoursAgo(55),
    },
  ];

  const seenOffsets: string[] = [];
  const mockFetch = async (input: string) => {
    const url = new URL(input);
    const offset = url.searchParams.get('offset') || '0';
    seenOffsets.push(offset);
    return Response.json({ row: offset === '0' ? page0 : page1 });
  };

  const stories = await fetchRecentStoriesWindow(mockFetch, 48, NOW, 5);
  assert.deepEqual(seenOffsets, ['0', '100']);
  assert.equal(stories.length, 101);
  assert.equal(stories.some((s) => s.storyId === 'p1-40h'), true);
  assert.equal(stories.some((s) => s.storyId === 'p1-55h-too-old'), false);

  const filtered = filterStoriesForSeeder(stories, 'budget');
  assert.equal(filtered.topics.some((t) => t.storyId === 'p1-40h'), true);
});

test('GET /api/seeder enforces staff roles (writer, reviewer, editor, admin) and filters 48h stories', async () => {
  const env = {};

  // Unauthenticated -> 401
  const unauth = await handleSeederGet(
    new Request('https://civictech.ph/api/seeder'),
    env,
    async () => new Response('{}'),
    NOW,
    async () => null
  );
  assert.equal(unauth.status, 401);

  // Reader -> 403
  const readerRes = await handleSeederGet(
    new Request('https://civictech.ph/api/seeder'),
    env,
    async () => new Response('{}'),
    NOW,
    async () => ({ userId: 'u-reader', email: 'reader@example.ph', name: 'Reader', role: '' })
  );
  assert.equal(readerRes.status, 403);

  const mockFetch = async (input: string) => {
    const url = new URL(input);
    if (url.pathname.endsWith('/outlet')) {
      return Response.json({ row: [{ outlet_code: 'inquirer', name: 'Inquirer' }] });
    }
    return Response.json({
      row: [
        {
          story_id: 'good-1',
          headline: 'PhilGEPS launches open data procurement API for LGUs',
          category_code: 'technology',
          outlet: ['inquirer'],
          outlet_count: 1,
          last_seen_at: hoursAgo(4),
        },
        {
          story_id: 'bad-1',
          headline: 'Gilas Pilipinas wins thriller in Manila',
          category_code: 'sports',
          outlet: ['inquirer'],
          outlet_count: 1,
          last_seen_at: hoursAgo(2),
        },
      ],
    });
  };

  for (const role of ['writer', 'reviewer', 'editor', 'admin']) {
    const res = await handleSeederGet(
      new Request('https://civictech.ph/api/seeder'),
      env,
      mockFetch,
      NOW,
      async () => ({ userId: `u-${role}`, email: `${role}@example.ph`, name: role, role })
    );
    assert.equal(res.status, 200, `Expected ${role} to get 200`);
    const body = (await res.json()) as {
      ok: boolean;
      windowHours: number;
      scannedCount: number;
      rejectedCount: number;
      topics: Array<{ storyId: string; category: string }>;
    };
    assert.equal(body.ok, true);
    assert.equal(body.windowHours, 48);
    assert.equal(body.scannedCount, 2);
    assert.equal(body.rejectedCount, 1);
    assert.equal(body.topics.length, 1);
    assert.equal(body.topics[0].storyId, 'good-1');
  }
});

test('GET/POST/DELETE /api/bookmarks enforces staff roles and persists bookmarks in D1', async () => {
  const platform = await getPlatformProxy<Env>();
  try {
    const writerUser = async () => ({ userId: 'u-writer', email: 'writer@example.ph', name: 'Writer One', role: 'writer' });
    const readerUser = async () => ({ userId: 'u-reader', email: 'reader@example.ph', name: 'Reader', role: '' });

    const unauth = await handleBookmarksGet(new Request('https://civictech.ph/api/bookmarks'), platform.env, async () => null);
    assert.equal(unauth.status, 401);

    const forbidden = await handleBookmarksGet(new Request('https://civictech.ph/api/bookmarks'), platform.env, readerUser);
    assert.equal(forbidden.status, 403);

    const postRes = await handleBookmarksPost(
      new Request('https://civictech.ph/api/bookmarks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storyId: 'bm-story-1',
          headline: 'Budget watchdogs allowed in as bicam meet starts',
          category: 'budget',
          outlets: ['inquirer', 'gma-news'],
          outletCount: 2,
          lastSeenAt: hoursAgo(3),
          reasons: ['budget: GAA / bicam / national budget'],
        }),
      }),
      platform.env,
      writerUser
    );
    assert.equal(postRes.status, 200);

    const listRes = await handleBookmarksGet(new Request('https://civictech.ph/api/bookmarks'), platform.env, writerUser);
    assert.equal(listRes.status, 200);
    const listBody = (await listRes.json()) as {
      ok: boolean;
      bookmarks: Array<{ storyId: string; headline: string; category: string; bookmarkedByName: string }>;
    };
    assert.equal(listBody.ok, true);
    const saved = listBody.bookmarks.find((b) => b.storyId === 'bm-story-1');
    assert.ok(saved);
    assert.equal(saved.category, 'budget');
    assert.equal(saved.bookmarkedByName, 'Writer One');

    const delRes = await handleBookmarksDelete(
      new Request('https://civictech.ph/api/bookmarks?storyId=bm-story-1', { method: 'DELETE' }),
      platform.env,
      writerUser
    );
    assert.equal(delRes.status, 200);

    const afterDelRes = await handleBookmarksGet(new Request('https://civictech.ph/api/bookmarks'), platform.env, writerUser);
    const afterDelBody = (await afterDelRes.json()) as { bookmarks: Array<{ storyId: string }> };
    assert.equal(afterDelBody.bookmarks.some((b) => b.storyId === 'bm-story-1'), false);
  } finally {
    await platform.dispose();
  }
});
