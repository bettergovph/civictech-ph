import rawDirectory from '../../src/data/directory.generated.json';
import { ENTRY_KINDS, LIMITS, STATUSES, type DirectoryEntry, type EntryKind, type Status } from '../../src/data/schema';
import { SECTORS, type Sector } from '../../src/data/sectors';
import type { D1Database } from '../_lib/apiKeys';
import { verifyApiOrClerkRequest } from '../_lib/clerkAuth';
import { verifyTurnstile, type TurnstileConfig } from '../_lib/turnstile';

export interface DirectoryEnv extends TurnstileConfig {
  DB?: D1Database;
  CLERK_ISSUER?: string;
  CLERK_SECRET_KEY?: string;
  CLERK_AUTHORIZED_PARTIES?: string;
}

interface DirectoryEntryRow {
  slug: string;
  kind: string;
  title: string;
  summary: string;
  status: string;
  sectors_json: string;
  tags_json: string;
  maintainers_json: string;
  website: string;
  repo_url: string;
  license: string;
  body: string;
  date_added: string;
  last_updated: string;
  is_deleted: number;
}

interface DirectorySubmissionRow {
  id: string;
  action: string;
  target_slug: string;
  kind: string;
  payload_json: string;
  change_note: string;
  submitter_id: string;
  submitter_name: string;
  submitter_email: string;
  status: string;
  reviewed_by: string;
  review_note: string;
  created_at: string;
  reviewed_at: string;
}

const STATIC_ENTRIES = rawDirectory as DirectoryEntry[];
const VALID_SECTORS = new Set<string>(SECTORS);
const VALID_STATUSES = new Set<string>(STATUSES);
const VALID_KINDS = new Set<string>(ENTRY_KINDS);

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

let ensuredDirectoryTables = false;
export async function ensureDirectoryTables(db: D1Database) {
  if (ensuredDirectoryTables) return;
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS directory_entries (
        slug TEXT PRIMARY KEY,
        kind TEXT NOT NULL,
        title TEXT NOT NULL,
        summary TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'beta',
        sectors_json TEXT NOT NULL DEFAULT '[]',
        tags_json TEXT NOT NULL DEFAULT '[]',
        maintainers_json TEXT NOT NULL DEFAULT '[]',
        website TEXT NOT NULL DEFAULT '',
        repo_url TEXT NOT NULL DEFAULT '',
        license TEXT NOT NULL DEFAULT '',
        body TEXT NOT NULL DEFAULT '',
        date_added TEXT NOT NULL DEFAULT '',
        last_updated TEXT NOT NULL DEFAULT '',
        is_deleted INTEGER NOT NULL DEFAULT 0,
        updated_by_id TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`
    )
    .run();
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS directory_submissions (
        id TEXT PRIMARY KEY,
        action TEXT NOT NULL,
        target_slug TEXT NOT NULL DEFAULT '',
        kind TEXT NOT NULL DEFAULT 'project',
        payload_json TEXT NOT NULL,
        change_note TEXT NOT NULL DEFAULT '',
        submitter_id TEXT NOT NULL DEFAULT '',
        submitter_name TEXT NOT NULL DEFAULT '',
        submitter_email TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'pending',
        reviewed_by TEXT NOT NULL DEFAULT '',
        review_note TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        reviewed_at TEXT NOT NULL DEFAULT ''
      )`
    )
    .run();
  await db
    .prepare(
      `CREATE INDEX IF NOT EXISTS idx_directory_submissions_status
       ON directory_submissions (status, created_at DESC)`
    )
    .run();
  ensuredDirectoryTables = true;
}

function slugify(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
}

function safeArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function safeHttpUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const url = new URL(trimmed);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch {
    return '';
  }
}

function rowToEntry(row: DirectoryEntryRow): DirectoryEntry {
  const sectors = safeArray(row.sectors_json).filter((s): s is Sector => VALID_SECTORS.has(s));
  const kind: EntryKind = VALID_KINDS.has(row.kind) ? (row.kind as EntryKind) : 'project';
  const status: Status = VALID_STATUSES.has(row.status) ? (row.status as Status) : 'beta';
  return {
    slug: row.slug,
    kind,
    title: row.title,
    summary: row.summary,
    status,
    sectors: sectors.length > 0 ? sectors : ['Government Services'],
    legacySectors: [],
    tags: safeArray(row.tags_json),
    maintainers: safeArray(row.maintainers_json),
    dateAdded: row.date_added || new Date().toISOString().slice(0, 10),
    ...(row.last_updated ? { lastUpdated: row.last_updated } : {}),
    ...(row.website ? { website: row.website } : {}),
    ...(row.repo_url ? { repoUrl: row.repo_url } : {}),
    ...(row.license ? { license: row.license } : {}),
    ...(row.body ? { body: row.body } : {}),
  };
}

export async function getMergedDirectoryEntries(db?: D1Database): Promise<DirectoryEntry[]> {
  const bySlug = new Map<string, DirectoryEntry>();
  for (const entry of STATIC_ENTRIES) {
    bySlug.set(entry.slug, entry);
  }
  if (!db) return [...bySlug.values()];

  await ensureDirectoryTables(db);
  const { results } = await db
    .prepare(
      `SELECT slug, kind, title, summary, status, sectors_json, tags_json, maintainers_json,
              website, repo_url, license, body, date_added, last_updated, is_deleted
       FROM directory_entries`
    )
    .all<DirectoryEntryRow>();

  for (const row of results ?? []) {
    if (row.is_deleted) {
      bySlug.delete(row.slug);
    } else {
      bySlug.set(row.slug, rowToEntry(row));
    }
  }
  return [...bySlug.values()].sort((a, b) => a.title.localeCompare(b.title));
}

function sanitizeStringList(input: unknown, maxItems: number, maxLen: number): string[] {
  if (Array.isArray(input)) {
    return input
      .filter((x): x is string => typeof x === 'string')
      .map((s) => s.trim().slice(0, maxLen))
      .filter(Boolean)
      .slice(0, maxItems);
  }
  if (typeof input === 'string') {
    return input
      .split(',')
      .map((s) => s.trim().slice(0, maxLen))
      .filter(Boolean)
      .slice(0, maxItems);
  }
  return [];
}

interface ParsedEntryPayload {
  kind: EntryKind;
  title: string;
  summary: string;
  status: Status;
  sectors: Sector[];
  tags: string[];
  maintainers: string[];
  website: string;
  repoUrl: string;
  license: string;
  body: string;
}

function parseCreatePayload(body: Record<string, unknown>): { ok: true; data: ParsedEntryPayload } | { ok: false; error: string } {
  const kindRaw = String(body.kind || 'project').trim().toLowerCase();
  const kind: EntryKind = kindRaw === 'cso' || kindRaw.includes('civil society') ? 'cso' : 'project';
  const title = typeof body.title === 'string' ? body.title.trim().slice(0, LIMITS.title) : '';
  const summary = typeof body.summary === 'string' ? body.summary.trim().slice(0, LIMITS.summary) : '';
  if (!title || !summary) {
    return { ok: false, error: 'Title and summary are required.' };
  }

  const statusRaw = String(body.status || 'beta').trim().toLowerCase();
  const status: Status = VALID_STATUSES.has(statusRaw) ? (statusRaw as Status) : 'beta';

  const rawSectors = sanitizeStringList(body.sectors ?? body.sector, 5, 60);
  const sectors = rawSectors.filter((s): s is Sector => VALID_SECTORS.has(s));
  if (sectors.length === 0) sectors.push('Government Services');

  const website = safeHttpUrl(body.website);
  if (typeof body.website === 'string' && body.website.trim() && !website) {
    return { ok: false, error: 'Website must be a valid http(s) URL.' };
  }
  const repoUrl = safeHttpUrl(body.repoUrl ?? body.repository);
  if (typeof (body.repoUrl ?? body.repository) === 'string' && String(body.repoUrl ?? body.repository).trim() && !repoUrl) {
    return { ok: false, error: 'Repository must be a valid http(s) URL.' };
  }

  return {
    ok: true,
    data: {
      kind,
      title,
      summary,
      status,
      sectors,
      tags: sanitizeStringList(body.tags, LIMITS.tags, LIMITS.tag),
      maintainers: sanitizeStringList(body.maintainers, 10, 60),
      website,
      repoUrl,
      license: typeof body.license === 'string' ? body.license.trim().slice(0, LIMITS.license) : '',
      body: typeof body.body === 'string' ? body.body.trim().slice(0, LIMITS.description) : '',
    },
  };
}

async function upsertEntry(db: D1Database, slug: string, data: ParsedEntryPayload, actorId: string, existingDateAdded?: string) {
  const today = new Date().toISOString().slice(0, 10);
  await db
    .prepare(
      `INSERT INTO directory_entries (
         slug, kind, title, summary, status, sectors_json, tags_json, maintainers_json,
         website, repo_url, license, body, date_added, last_updated, is_deleted, updated_by_id, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, datetime('now'))
       ON CONFLICT(slug) DO UPDATE SET
         kind = excluded.kind,
         title = excluded.title,
         summary = excluded.summary,
         status = excluded.status,
         sectors_json = excluded.sectors_json,
         tags_json = excluded.tags_json,
         maintainers_json = excluded.maintainers_json,
         website = excluded.website,
         repo_url = excluded.repo_url,
         license = excluded.license,
         body = excluded.body,
         last_updated = excluded.last_updated,
         is_deleted = 0,
         updated_by_id = excluded.updated_by_id,
         updated_at = datetime('now')`
    )
    .bind(
      slug,
      data.kind,
      data.title,
      data.summary,
      data.status,
      JSON.stringify(data.sectors),
      JSON.stringify(data.tags),
      JSON.stringify(data.maintainers),
      data.website,
      data.repoUrl,
      data.license,
      data.body,
      existingDateAdded || today,
      today,
      actorId
    )
    .run();
}

export async function handleDirectoryGet(
  request: Request,
  env: DirectoryEnv,
  verifyUser: typeof verifyApiOrClerkRequest = verifyApiOrClerkRequest
): Promise<Response> {
  const url = new URL(request.url);
  if (url.searchParams.get('submissions') === '1') {
    const user = await verifyUser(request, env);
    if (!user) return json({ ok: false, error: 'Authentication required.' }, 401);
    if (user.role !== 'admin' && user.role !== 'editor') {
      return json({ ok: false, error: 'Admin or editor role required.' }, 403);
    }
    if (!env.DB) return json({ ok: false, error: 'Database is not configured.' }, 503);
    await ensureDirectoryTables(env.DB);
    const { results } = await env.DB.prepare(
      `SELECT id, action, target_slug, kind, payload_json, change_note, submitter_id,
              submitter_name, submitter_email, status, reviewed_by, review_note, created_at, reviewed_at
       FROM directory_submissions
       ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END, created_at DESC
       LIMIT 100`
    ).all<DirectorySubmissionRow>();

    const submissions = (results ?? []).map((r) => ({
      id: r.id,
      action: r.action,
      targetSlug: r.target_slug,
      kind: r.kind,
      payload: (() => {
        try {
          return JSON.parse(r.payload_json) as Record<string, unknown>;
        } catch {
          return {};
        }
      })(),
      changeNote: r.change_note,
      submitterName: r.submitter_name,
      submitterEmail: r.submitter_email,
      status: r.status,
      reviewedBy: r.reviewed_by,
      reviewNote: r.review_note,
      createdAt: r.created_at,
      reviewedAt: r.reviewed_at,
    }));
    return json({ ok: true, submissions });
  }

  const entries = await getMergedDirectoryEntries(env.DB);
  return json({ ok: true, entries });
}

export async function handleDirectoryPost(
  request: Request,
  env: DirectoryEnv,
  verifyUser: typeof verifyApiOrClerkRequest = verifyApiOrClerkRequest
): Promise<Response> {
  if (!env.DB) return json({ ok: false, error: 'Database is not configured.' }, 503);
  await ensureDirectoryTables(env.DB);

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: 'Invalid JSON body.' }, 400);
  }

  const user = await verifyUser(request, env);
  const isPrivileged = Boolean(user && (user.role === 'admin' || user.role === 'editor'));

  // Public (unauthenticated) submissions must always pass Turnstile; verifyTurnstile
  // fails closed when the secret is missing, so a misconfigured deploy rejects them.
  if (!user) {
    const okTurnstile = await verifyTurnstile(request, body.turnstileToken, env, 'directory_submit');
    if (!okTurnstile) {
      return json({ ok: false, error: 'Please complete the verification check and try again.' }, 400);
    }
  }

  const action = body.action === 'update' ? 'update' : 'create';
  const currentEntries = await getMergedDirectoryEntries(env.DB);

  if (action === 'update') {
    const targetSlug = typeof body.targetSlug === 'string' ? body.targetSlug.trim() : '';
    const existing = currentEntries.find((e) => e.slug === targetSlug);
    if (!existing) {
      return json({ ok: false, error: 'Target directory entry was not found.' }, 404);
    }

    const changeNote = typeof body.changeNote === 'string' ? body.changeNote.trim().slice(0, 1200) : '';
    const patchPayload: Record<string, unknown> = {};
    if (typeof body.title === 'string' && body.title.trim()) patchPayload.title = body.title.trim().slice(0, LIMITS.title);
    if (typeof body.summary === 'string' && body.summary.trim()) patchPayload.summary = body.summary.trim().slice(0, LIMITS.summary);
    if (typeof body.status === 'string' && VALID_STATUSES.has(body.status.trim().toLowerCase())) {
      patchPayload.status = body.status.trim().toLowerCase();
    }
    if (body.sectors !== undefined) {
      const s = sanitizeStringList(body.sectors, 5, 60).filter((x): x is Sector => VALID_SECTORS.has(x));
      if (s.length > 0) patchPayload.sectors = s;
    }
    if (typeof body.website === 'string' && body.website.trim()) {
      const w = safeHttpUrl(body.website);
      if (!w) return json({ ok: false, error: 'Website must be a valid http(s) URL.' }, 400);
      patchPayload.website = w;
    }
    if (typeof (body.repoUrl ?? body.repository) === 'string' && String(body.repoUrl ?? body.repository).trim()) {
      const r = safeHttpUrl(body.repoUrl ?? body.repository);
      if (!r) return json({ ok: false, error: 'Repository must be a valid http(s) URL.' }, 400);
      patchPayload.repoUrl = r;
    }
    if (typeof body.license === 'string') patchPayload.license = body.license.trim().slice(0, LIMITS.license);
    if (typeof body.body === 'string') patchPayload.body = body.body.trim().slice(0, LIMITS.description);

    if (Object.keys(patchPayload).length === 0 && !changeNote) {
      return json({ ok: false, error: 'Please specify at least one change or note.' }, 400);
    }

    if (isPrivileged && user) {
      const merged: ParsedEntryPayload = {
        kind: existing.kind,
        title: (patchPayload.title as string) ?? existing.title,
        summary: (patchPayload.summary as string) ?? existing.summary,
        status: (patchPayload.status as Status) ?? existing.status,
        sectors: (patchPayload.sectors as Sector[]) ?? existing.sectors,
        tags: existing.tags,
        maintainers: existing.maintainers,
        website: (patchPayload.website as string) ?? existing.website ?? '',
        repoUrl: (patchPayload.repoUrl as string) ?? existing.repoUrl ?? '',
        license: (patchPayload.license as string) ?? existing.license ?? '',
        body: (patchPayload.body as string) ?? existing.body ?? '',
      };
      await upsertEntry(env.DB, existing.slug, merged, user.userId, existing.dateAdded);
      return json({ ok: true, mode: 'direct', slug: existing.slug });
    }

    const id = `dirsub-${crypto.randomUUID()}`;
    await env.DB.prepare(
      `INSERT INTO directory_submissions (
         id, action, target_slug, kind, payload_json, change_note,
         submitter_id, submitter_name, submitter_email, status
       ) VALUES (?, 'update', ?, ?, ?, ?, ?, ?, ?, 'pending')`
    )
      .bind(
        id,
        existing.slug,
        existing.kind,
        JSON.stringify(patchPayload),
        changeNote,
        user?.userId || '',
        user?.name || (typeof body.submitterName === 'string' ? body.submitterName.trim().slice(0, 80) : ''),
        user?.email || (typeof body.submitterEmail === 'string' ? body.submitterEmail.trim().slice(0, 120) : '')
      )
      .run();

    return json({ ok: true, mode: 'pending', submissionId: id }, 201);
  }

  // Create new entry
  const parsed = parseCreatePayload(body);
  if (!parsed.ok) return json({ ok: false, error: parsed.error }, 400);

  const baseSlug = slugify(typeof body.slug === 'string' && body.slug.trim() ? body.slug : parsed.data.title);
  if (!baseSlug) return json({ ok: false, error: 'Could not derive a valid slug from title.' }, 400);

  const usedSlugs = new Set(currentEntries.map((e) => e.slug));
  let slug = baseSlug;
  let n = 2;
  while (usedSlugs.has(slug)) {
    slug = `${baseSlug}-${n++}`;
  }

  if (isPrivileged && user) {
    await upsertEntry(env.DB, slug, parsed.data, user.userId);
    return json({ ok: true, mode: 'direct', slug }, 201);
  }

  const id = `dirsub-${crypto.randomUUID()}`;
  await env.DB.prepare(
    `INSERT INTO directory_submissions (
       id, action, target_slug, kind, payload_json, change_note,
       submitter_id, submitter_name, submitter_email, status
     ) VALUES (?, 'create', ?, ?, ?, '', ?, ?, ?, 'pending')`
  )
    .bind(
      id,
      slug,
      parsed.data.kind,
      JSON.stringify(parsed.data),
      user?.userId || '',
      user?.name || (typeof body.submitterName === 'string' ? body.submitterName.trim().slice(0, 80) : ''),
      user?.email || (typeof body.submitterEmail === 'string' ? body.submitterEmail.trim().slice(0, 120) : '')
    )
    .run();

  return json({ ok: true, mode: 'pending', submissionId: id }, 201);
}

export async function handleDirectoryPatch(
  request: Request,
  env: DirectoryEnv,
  verifyUser: typeof verifyApiOrClerkRequest = verifyApiOrClerkRequest
): Promise<Response> {
  const user = await verifyUser(request, env);
  if (!user) return json({ ok: false, error: 'Authentication required.' }, 401);
  if (user.role !== 'admin' && user.role !== 'editor') {
    return json({ ok: false, error: 'Admin or editor role required.' }, 403);
  }
  if (!env.DB) return json({ ok: false, error: 'Database is not configured.' }, 503);
  await ensureDirectoryTables(env.DB);

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: 'Invalid JSON body.' }, 400);
  }

  // Approve or reject a pending submission (admin only)
  const submissionId = typeof body.submissionId === 'string' ? body.submissionId.trim() : '';
  if (submissionId) {
    if (user.role !== 'admin') {
      return json({ ok: false, error: 'Only admins can approve or reject submissions.' }, 403);
    }
    const decision = body.decision === 'approve' ? 'approved' : body.decision === 'reject' ? 'rejected' : '';
    if (!decision) return json({ ok: false, error: 'decision must be "approve" or "reject".' }, 400);

    const sub = await env.DB.prepare(
      `SELECT id, action, target_slug, kind, payload_json, status
       FROM directory_submissions WHERE id = ?`
    )
      .bind(submissionId)
      .first<Pick<DirectorySubmissionRow, 'id' | 'action' | 'target_slug' | 'kind' | 'payload_json' | 'status'>>();

    if (!sub) return json({ ok: false, error: 'Submission not found.' }, 404);
    if (sub.status !== 'pending') return json({ ok: false, error: 'Submission has already been reviewed.' }, 409);

    const reviewNote = typeof body.reviewNote === 'string' ? body.reviewNote.trim().slice(0, 500) : '';

    if (decision === 'approved') {
      const payload = JSON.parse(sub.payload_json) as Record<string, unknown>;
      const entries = await getMergedDirectoryEntries(env.DB);
      if (sub.action === 'create') {
        const parsed = parseCreatePayload(payload);
        if (!parsed.ok) return json({ ok: false, error: parsed.error }, 400);
        const usedSlugs = new Set(entries.map((e) => e.slug));
        let slug = sub.target_slug || slugify(parsed.data.title);
        let n = 2;
        while (usedSlugs.has(slug)) slug = `${sub.target_slug}-${n++}`;
        await upsertEntry(env.DB, slug, parsed.data, user.userId);
      } else {
        const existing = entries.find((e) => e.slug === sub.target_slug);
        if (!existing) return json({ ok: false, error: 'Target entry no longer exists.' }, 404);
        const merged: ParsedEntryPayload = {
          kind: existing.kind,
          title: typeof payload.title === 'string' ? payload.title : existing.title,
          summary: typeof payload.summary === 'string' ? payload.summary : existing.summary,
          status: typeof payload.status === 'string' && VALID_STATUSES.has(payload.status) ? (payload.status as Status) : existing.status,
          sectors: Array.isArray(payload.sectors) ? (payload.sectors as Sector[]) : existing.sectors,
          tags: existing.tags,
          maintainers: existing.maintainers,
          website: typeof payload.website === 'string' ? payload.website : existing.website ?? '',
          repoUrl: typeof payload.repoUrl === 'string' ? payload.repoUrl : existing.repoUrl ?? '',
          license: typeof payload.license === 'string' ? payload.license : existing.license ?? '',
          body: typeof payload.body === 'string' ? payload.body : existing.body ?? '',
        };
        await upsertEntry(env.DB, existing.slug, merged, user.userId, existing.dateAdded);
      }
    }

    await env.DB.prepare(
      `UPDATE directory_submissions
       SET status = ?, reviewed_by = ?, review_note = ?, reviewed_at = datetime('now')
       WHERE id = ?`
    )
      .bind(decision, user.name || user.email || user.userId, reviewNote, submissionId)
      .run();

    return json({ ok: true, submissionId, status: decision });
  }

  // Direct edit by admin/editor
  const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
  if (!slug) return json({ ok: false, error: 'slug is required.' }, 400);
  const entries = await getMergedDirectoryEntries(env.DB);
  const existing = entries.find((e) => e.slug === slug);
  if (!existing) return json({ ok: false, error: 'Directory entry not found.' }, 404);

  const parsed = parseCreatePayload({
    kind: body.kind ?? existing.kind,
    title: body.title ?? existing.title,
    summary: body.summary ?? existing.summary,
    status: body.status ?? existing.status,
    sectors: body.sectors ?? existing.sectors,
    tags: body.tags ?? existing.tags,
    maintainers: body.maintainers ?? existing.maintainers,
    website: body.website ?? existing.website ?? '',
    repoUrl: body.repoUrl ?? existing.repoUrl ?? '',
    license: body.license ?? existing.license ?? '',
    body: body.body ?? existing.body ?? '',
  });
  if (!parsed.ok) return json({ ok: false, error: parsed.error }, 400);

  await upsertEntry(env.DB, slug, parsed.data, user.userId, existing.dateAdded);
  return json({ ok: true, slug });
}

export async function handleDirectoryDelete(
  request: Request,
  env: DirectoryEnv,
  verifyUser: typeof verifyApiOrClerkRequest = verifyApiOrClerkRequest
): Promise<Response> {
  const user = await verifyUser(request, env);
  if (!user) return json({ ok: false, error: 'Authentication required.' }, 401);
  if (user.role !== 'admin' && user.role !== 'editor') {
    return json({ ok: false, error: 'Admin or editor role required.' }, 403);
  }
  if (!env.DB) return json({ ok: false, error: 'Database is not configured.' }, 503);
  await ensureDirectoryTables(env.DB);

  const slug = (new URL(request.url).searchParams.get('slug') || '').trim();
  if (!slug) return json({ ok: false, error: 'slug query parameter is required.' }, 400);

  const entries = await getMergedDirectoryEntries(env.DB);
  const existing = entries.find((e) => e.slug === slug);
  if (!existing) return json({ ok: false, error: 'Directory entry not found.' }, 404);

  await env.DB.prepare(
    `INSERT INTO directory_entries (slug, kind, title, summary, is_deleted, updated_by_id, updated_at)
     VALUES (?, ?, ?, ?, 1, ?, datetime('now'))
     ON CONFLICT(slug) DO UPDATE SET is_deleted = 1, updated_by_id = excluded.updated_by_id, updated_at = datetime('now')`
  )
    .bind(slug, existing.kind, existing.title, existing.summary, user.userId)
    .run();

  return json({ ok: true, slug });
}

export async function onRequestGet({ request, env }: { request: Request; env: DirectoryEnv }) {
  return handleDirectoryGet(request, env);
}

export async function onRequestPost({ request, env }: { request: Request; env: DirectoryEnv }) {
  return handleDirectoryPost(request, env);
}

export async function onRequestPatch({ request, env }: { request: Request; env: DirectoryEnv }) {
  return handleDirectoryPatch(request, env);
}

export async function onRequestDelete({ request, env }: { request: Request; env: DirectoryEnv }) {
  return handleDirectoryDelete(request, env);
}
