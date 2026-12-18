/** Public read access is limited to uploaded images and videos; the bucket stays private. */
const ALLOWED_MEDIA_RE =
  /^(?:images\/[a-zA-Z0-9_-]+\.(?:webp|png|jpe?g)|videos\/[a-zA-Z0-9_-]+\.(?:mp4|webm|ogg|mov))$/;

export async function serveMedia(request: Request, bucket?: R2Bucket): Promise<Response> {
  if (!['GET', 'HEAD'].includes(request.method)) {
    return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  if (!bucket) return new Response('Media storage is not configured', { status: 503 });

  let key: string;
  try {
    key = decodeURIComponent(new URL(request.url).pathname.slice('/media/'.length));
  } catch {
    return new Response('Not found', { status: 404 });
  }
  if (!ALLOWED_MEDIA_RE.test(key)) return new Response('Not found', { status: 404 });

  const rangeHeader = request.headers.get('Range');
  let object: R2Object | null;
  let body: ReadableStream | null = null;
  let isPartial = false;
  let rangeOffset = 0;
  let rangeLength = 0;

  if (request.method === 'HEAD') {
    object = await bucket.head(key);
  } else if (rangeHeader) {
    const content = await bucket.get(key, { range: request.headers });
    object = content;
    body = content?.body ?? null;
    if (content?.range && 'offset' in content.range && typeof content.range.offset === 'number') {
      isPartial = true;
      rangeOffset = content.range.offset;
      rangeLength = content.range.length ?? Math.max(0, content.size - rangeOffset);
    }
  } else {
    const content = await bucket.get(key);
    object = content;
    body = content?.body ?? null;
  }

  if (!object) return new Response('Not found', { status: 404 });

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('ETag', object.httpEtag);
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('Accept-Ranges', 'bytes');

  if (isPartial) {
    const end = Math.max(rangeOffset, rangeOffset + rangeLength - 1);
    headers.set('Content-Range', `bytes ${rangeOffset}-${end}/${object.size}`);
    headers.set('Content-Length', String(rangeLength));
    return new Response(body, { status: 206, headers });
  }

  const etags = (request.headers.get('If-None-Match') || '')
    .split(',')
    .map((tag) => tag.trim().replace(/^W\//, ''));
  if (etags.includes('*') || etags.includes(object.httpEtag)) {
    return new Response(null, { status: 304, headers });
  }

  headers.set('Content-Length', String(object.size));
  return new Response(body, { headers });
}
