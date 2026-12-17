import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getPlatformProxy } from 'wrangler';
import {
  handleDirectoryDelete,
  handleDirectoryGet,
  handleDirectoryPatch,
  handleDirectoryPost,
} from '../functions/api/directory';
import type { Env } from '../worker/index';

const adminUser = async () => ({ userId: 'u-admin', email: 'admin@civictech.ph', name: 'Admin', role: 'admin' });
const editorUser = async () => ({ userId: 'u-editor', email: 'editor@civictech.ph', name: 'Editor', role: 'editor' });
const writerUser = async () => ({ userId: 'u-writer', email: 'writer@civictech.ph', name: 'Writer', role: 'writer' });
const anonUser = async () => null;

test('GET /api/directory includes newly added budget transparency CSOs', async () => {
  const platform = await getPlatformProxy<Env>();
  try {
    const res = await handleDirectoryGet(new Request('https://civictech.ph/api/directory'), platform.env, anonUser);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { ok: boolean; entries: Array<{ slug: string; kind: string }> };
    assert.equal(body.ok, true);
    const slugs = new Set(body.entries.map((e) => e.slug));
    for (const expected of [
      'peoples-budget-coalition',
      'social-watch-philippines',
      'wesolve-foundation',
      'qadena-foundation',
      'bantay-kita',
    ]) {
      assert.equal(slugs.has(expected), true, `Expected ${expected} in directory`);
    }
  } finally {
    await platform.dispose();
  }
});

test('public submissions & change requests require admin approval, while admin and editor can CRUD directly', async (t) => {
  const platform = await getPlatformProxy<Env>();
  const env = { ...platform.env, TURNSTILE_SECRET_KEY: 'turnstile-test', SITE_URL: 'https://civictech.ph' };
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    assert.equal(url, 'https://challenges.cloudflare.com/turnstile/v0/siteverify');
    return Response.json({ success: true, hostname: 'civictech.ph', action: 'directory_submit' });
  });
  try {
    await platform.env.DB.prepare("DELETE FROM directory_entries WHERE slug IN ('open-budget-watch-ph', 'direct-editor-tool')").run().catch(() => {});
    await platform.env.DB.prepare("DELETE FROM directory_submissions WHERE target_slug IN ('open-budget-watch-ph', 'direct-editor-tool')").run().catch(() => {});
    // 1. Public submission goes to pending queue
    const subRes = await handleDirectoryPost(
      new Request('https://civictech.ph/api/directory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          turnstileToken: 'test-token',
          action: 'create',
          kind: 'cso',
          title: 'Open Budget Watch PH',
          summary: 'Tracks LGU appropriations and procurement.',
          status: 'beta',
          sectors: ['Transparency & Procurement'],
          website: 'https://openbudgetwatch.ph',
        }),
      }),
      env,
      anonUser
    );
    assert.equal(subRes.status, 201);
    const subBody = (await subRes.json()) as { ok: boolean; mode: string; submissionId: string };
    assert.equal(subBody.mode, 'pending');

    // Not yet live in GET /api/directory
    const beforeApprove = (await (
      await handleDirectoryGet(new Request('https://civictech.ph/api/directory'), platform.env, anonUser)
    ).json()) as { entries: Array<{ slug: string }> };
    assert.equal(beforeApprove.entries.some((e) => e.slug === 'open-budget-watch-ph'), false);

    // 2. Editor cannot approve submissions (admin only), but admin can approve
    const editorApprove = await handleDirectoryPatch(
      new Request('https://civictech.ph/api/directory', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ submissionId: subBody.submissionId, decision: 'approve' }),
      }),
      env,
      editorUser
    );
    assert.equal(editorApprove.status, 403);

    const adminApprove = await handleDirectoryPatch(
      new Request('https://civictech.ph/api/directory', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ submissionId: subBody.submissionId, decision: 'approve' }),
      }),
      env,
      adminUser
    );
    assert.equal(adminApprove.status, 200);

    const afterApprove = (await (
      await handleDirectoryGet(new Request('https://civictech.ph/api/directory'), platform.env, anonUser)
    ).json()) as { entries: Array<{ slug: string; title: string }> };
    assert.equal(afterApprove.entries.some((e) => e.slug === 'open-budget-watch-ph'), true);

    // 3. Public change request -> pending -> admin approves
    const changeRes = await handleDirectoryPost(
      new Request('https://civictech.ph/api/directory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          turnstileToken: 'test-token',
          action: 'update',
          targetSlug: 'open-budget-watch-ph',
          summary: 'Updated summary after launch.',
          changeNote: 'Launched v1',
        }),
      }),
      env,
      anonUser
    );
    assert.equal(changeRes.status, 201);
    const changeBody = (await changeRes.json()) as { submissionId: string; mode: string };
    assert.equal(changeBody.mode, 'pending');

    const approveChange = await handleDirectoryPatch(
      new Request('https://civictech.ph/api/directory', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ submissionId: changeBody.submissionId, decision: 'approve' }),
      }),
      env,
      adminUser
    );
    assert.equal(approveChange.status, 200);

    // 4. Editor can directly add, edit, and delete without approval
    const editorCreate = await handleDirectoryPost(
      new Request('https://civictech.ph/api/directory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          kind: 'project',
          title: 'Direct Editor Tool',
          summary: 'Created directly by an editor.',
          status: 'alpha',
          sectors: ['Government Services'],
        }),
      }),
      env,
      editorUser
    );
    assert.equal(editorCreate.status, 201);
    const editorCreateBody = (await editorCreate.json()) as { mode: string; slug: string };
    assert.equal(editorCreateBody.mode, 'direct');

    const editorEdit = await handleDirectoryPatch(
      new Request('https://civictech.ph/api/directory', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: 'direct-editor-tool', status: 'stable' }),
      }),
      env,
      editorUser
    );
    assert.equal(editorEdit.status, 200);

    // Writer cannot directly edit or delete
    const writerDelete = await handleDirectoryDelete(
      new Request('https://civictech.ph/api/directory?slug=direct-editor-tool', { method: 'DELETE' }),
      env,
      writerUser
    );
    assert.equal(writerDelete.status, 403);

    const editorDelete = await handleDirectoryDelete(
      new Request('https://civictech.ph/api/directory?slug=direct-editor-tool', { method: 'DELETE' }),
      env,
      editorUser
    );
    assert.equal(editorDelete.status, 200);

    const afterDelete = (await (
      await handleDirectoryGet(new Request('https://civictech.ph/api/directory'), platform.env, anonUser)
    ).json()) as { entries: Array<{ slug: string }> };
    assert.equal(afterDelete.entries.some((e) => e.slug === 'direct-editor-tool'), false);
  } finally {
    await platform.dispose();
  }
});
