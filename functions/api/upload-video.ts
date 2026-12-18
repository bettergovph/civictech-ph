import type { D1Database } from '../_lib/apiKeys';
import { verifyApiOrClerkRequest } from '../_lib/clerkAuth';

interface Env {
  DB?: D1Database;
  UPLOADS?: R2Bucket;
  CLERK_ISSUER?: string;
  CLERK_SECRET_KEY?: string;
  CLERK_AUTHORIZED_PARTIES?: string;
}

const MAX_VIDEO_BYTES = 100 * 1024 * 1024; // 100 MB (Cloudflare Workers request body limit)
const CACHE_CONTROL = 'public, max-age=31536000, immutable';

const MIME_TO_EXT: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/ogg': 'ogg',
  'video/quicktime': 'mov',
};

function sanitizeBaseName(raw: string): string {
  return (
    raw
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\.[^.]+$/, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'video'
  );
}

export async function onRequestPost({ request, env }: { request: Request; env: Env }) {
  const user = await verifyApiOrClerkRequest(request, env);
  if (!user) return Response.json({ ok: false, error: 'Authentication required.' }, { status: 401 });
  if (!['admin', 'editor', 'writer'].includes(user.role)) {
    return Response.json(
      { ok: false, error: 'Only admin, editor, or writer accounts can upload videos.' },
      { status: 403 }
    );
  }
  if (!env.UPLOADS) {
    return Response.json({ ok: false, error: 'R2 bucket binding (UPLOADS) is not configured.' }, { status: 503 });
  }

  const contentType = (request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  const ext = MIME_TO_EXT[contentType];
  if (!ext) {
    return Response.json(
      { ok: false, error: 'Upload a valid MP4, WebM, OGG, or MOV video.' },
      { status: 415 }
    );
  }

  const contentLength = Number(request.headers.get('Content-Length') || 0);
  if (!Number.isFinite(contentLength) || contentLength <= 0) {
    return Response.json({ ok: false, error: 'Video content length is required.' }, { status: 411 });
  }
  if (contentLength > MAX_VIDEO_BYTES) {
    return Response.json({ ok: false, error: 'Video exceeds the 100 MB upload limit.' }, { status: 413 });
  }
  if (!request.body) {
    return Response.json({ ok: false, error: 'Video body is missing.' }, { status: 400 });
  }

  const rawName = request.headers.get('X-Filename') || 'video';
  const path = `videos/${sanitizeBaseName(rawName)}-${crypto.randomUUID()}.${ext}`;

  try {
    const payload =
      typeof FixedLengthStream === 'function'
        ? request.body.pipeThrough(new FixedLengthStream(contentLength))
        : await request.arrayBuffer();
    await env.UPLOADS.put(path, payload, {
      httpMetadata: { contentType, cacheControl: CACHE_CONTROL },
      customMetadata: { uploadedBy: user.userId },
    });
  } catch {
    return Response.json({ ok: false, error: 'Video storage is unavailable. Please try again.' }, { status: 502 });
  }

  return Response.json({ ok: true, url: `/media/${path}`, path }, { status: 201 });
}
