import { verifyApiOrClerkRequest, type VerifiedClerkUser } from '../functions/_lib/clerkAuth';
import type { Env } from './index';

export class RequestError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export async function boundedBytes(request: Request, limit: number): Promise<Uint8Array> {
  if (Number(request.headers.get('Content-Length') || 0) > limit) throw new RequestError('Request body is too large.', 413);
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new RequestError('Request body timed out.', 408)), 10_000); });
  try {
    for (;;) {
      const { done, value } = await Promise.race([reader.read(), timeout]);
      if (done) break;
      length += value.byteLength;
      if (length > limit) throw new RequestError('Request body is too large.', 413);
      chunks.push(value);
    }
  } catch (error) { void reader.cancel().catch(() => {}); throw error; }
  finally { clearTimeout(timer); reader.releaseLock(); }
  const result = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { result.set(chunk, offset); offset += chunk.byteLength; }
  return result;
}

async function quota(binding: RateLimit | undefined, key: string) {
  if (!binding) throw new RequestError('Service temporarily unavailable.', 503);
  if (!(await binding.limit({ key })).success) throw new RequestError('Too many requests. Please try again in a minute.', 429);
}

export async function secureApiRequest(request: Request, env: Env, path: string): Promise<Request> {
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  await quota(env.API_RATE_LIMITER, `ip:${ip}`);
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return request;
  const publicForm =
    ['/api/contact', '/api/newsletter'].includes(path) ||
    (['/api/volunteers', '/api/directory'].includes(path) && request.method === 'POST');
  const signedLink = ['/api/newsletter/unsubscribe', '/api/newsletter/confirm'].includes(path);
  let user: VerifiedClerkUser | null = null;
  if (!publicForm && !signedLink) {
    // Reject unauthenticated large MCP/upload/article payloads before reading them.
    user = await verifyApiOrClerkRequest(request, env);
    if (!user) throw new RequestError('Authentication required.', 401);
    await quota(env.USER_RATE_LIMITER, `user:${user.userId}`);
  }
  if (publicForm) await quota(env.FORM_RATE_LIMITER, `ip:${ip}`);
  if (path === '/api/upload-video') return request;
  const large = ['/api/upload-image', '/api/mcp'].includes(path);
  const editorial = ['/api/articles', '/api/newsletter/send'].includes(path);
  const bytes = await boundedBytes(request, large ? 7 * 1024 * 1024 : editorial ? 512 * 1024 : 32 * 1024);
  if (!bytes.length) return new Request(request.url, { method: request.method, headers: request.headers });
  const type = (request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  if (type === 'application/json') {
    let body: Record<string, unknown>;
    try { body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); }
    catch { throw new RequestError('Invalid JSON body.', 400); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new RequestError('A JSON object is required.', 400);
    const strings = ['email', 'name', 'topic', 'message', 'lang', 'action', 'firstName', 'turnstileToken', 'title', 'deck',
      'content', 'category', 'kicker', 'slug', 'authorName', 'authorBio', 'photoUrl', 'videoAspect', 'videoPoster', 'status', 'eventDate', 'eventLocation', 'eventUrl',
      'subject', 'html', 'text', 'testEmail', 'base64', 'mimeType', 'filename', 'userId', 'role', 'label', 'transferToUserId',
      'location', 'background', 'availability', 'adminNotes', 'quote', 'quotePrefix', 'comment', 'parentId', 'commentId'];
    for (const field of strings) {
      if (body[field] !== undefined && typeof body[field] !== 'string') throw new RequestError(`Invalid ${field}.`, 400);
    }
  } else if (!(signedLink && ['application/x-www-form-urlencoded', 'multipart/form-data'].includes(type)) && !(path === '/api/upload-image' && type === 'multipart/form-data')) {
    throw new RequestError('Use application/json.', 415);
  }
  const headers = new Headers(request.headers);
  headers.delete('Content-Length');
  return new Request(request.url, { method: request.method, headers, body: bytes });
}
