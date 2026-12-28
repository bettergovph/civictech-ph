import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { getPlatformProxy } from 'wrangler';
import worker, { type Env } from '../worker/index';

test('public article lists include every published article, not just the newest 50', async () => {
  const platform = await getPlatformProxy<Env>({ persist: false });
  const env = { ...platform.env, API_RATE_LIMITER: { limit: async () => ({ success: true }) } };
  try {
    const schema = await readFile(new URL('../db/migrations/0001_initial.sql', import.meta.url), 'utf8');
    await env.DB.batch(schema.split(';').map((sql) => sql.trim()).filter(Boolean).map((sql) => env.DB.prepare(sql)));
    await env.DB.prepare('DELETE FROM articles').run();

    const add = (slug: string, status: string, createdAt: string) =>
      env.DB.prepare(
        `INSERT INTO articles (slug, category, kicker_en, kicker_fil, title_en, title_fil, deck_en, deck_fil, body_en, body_fil,
          author_name, author_email, author_bio, status, created_at)
         VALUES (?, 'policy', 'Policy', 'Patakaran', ?, ?, 'Deck', 'Buod', 'Body', 'Nilalaman', 'Author', 'author@example.org', '', ?, ?)`
      ).bind(slug, slug, slug, status, createdAt);
    const day = (n: number) => new Date(Date.UTC(2026, 0, 1 + n)).toISOString();
    await env.DB.batch([
      ...Array.from({ length: 120 }, (_, n) => add(`story-${n}`, 'published', day(n))),
      add('hidden-draft', 'draft', day(200)),
    ]);

    for (const path of ['/api/articles', '/api/articles?category=policy']) {
      const response = await worker.fetch(new Request(`https://civictech.test${path}`), env);
      assert.equal(response.status, 200, path);
      const { articles } = (await response.json()) as { articles: { slug: string }[] };
      assert.equal(articles.length, 120, path);
      assert.equal(articles[0].slug, 'story-119', 'Newest article comes first');
      assert.equal(articles[119].slug, 'story-0', 'Oldest article is still listed');
      assert.equal(articles.some((article) => article.slug === 'hidden-draft'), false, 'Drafts stay private');
    }
  } finally {
    await platform.dispose();
  }
});
