export interface BufferEnv {
  BUFFER_API_KEY?: string;
  BUFFER_CHANNEL_IDS?: string;
  BUFFER_POST_MODE?: string;
  SITE_URL?: string;
  UPLOADS?: R2Bucket;
}

export interface BufferPublishInput {
  slug: string;
  title: string;
  deck: string;
  photoUrl?: string;
  videoPoster?: string;
  category?: string;
}

export interface BufferPublishResult {
  attempted: boolean;
  postedCount: number;
  errors: string[];
}

const BUFFER_GRAPHQL_URL = 'https://api.buffer.com';
const BUFFER_UPLOADS_URL = 'https://uploads.buffer.com/uploads';

const ACCOUNT_ORG_QUERY = `
  query GetOrganization {
    account {
      organizations {
        id
      }
    }
  }
`;

const CHANNELS_QUERY = `
  query GetChannels($organizationId: OrganizationId!) {
    channels(input: { organizationId: $organizationId }) {
      id
      service
    }
  }
`;

const CREATE_POST_MUTATION = `
  mutation CreatePost($input: CreatePostInput!) {
    createPost(input: $input) {
      ... on PostActionSuccess {
        post {
          id
          text
          dueAt
        }
      }
      ... on MutationError {
        message
      }
    }
  }
`;

function buildSocialText(
  input: BufferPublishInput,
  siteUrl: string,
  service?: string
): string {
  const base = siteUrl.replace(/\/+$/, '');
  const articleUrl = `${base}/article/${encodeURIComponent(input.slug)}`;
  const title = input.title.trim();
  const deck = input.deck.trim();
  const full = deck ? `${title}\n\n${deck}\n\n${articleUrl}` : `${title}\n\n${articleUrl}`;

  if (service && service !== 'twitter') {
    const maxLen = 2000;
    if (full.length <= maxLen) return full;
    if (deck) {
      const overhead = title.length + articleUrl.length + 5; // "\n\n" x2 + ellipsis
      const maxDeck = maxLen - overhead;
      if (maxDeck >= 40) {
        return `${title}\n\n${deck.slice(0, maxDeck).trimEnd()}…\n\n${articleUrl}`;
      }
    }
    const compact = `${title}\n\n${articleUrl}`;
    if (compact.length <= maxLen) return compact;
    const maxTitle = Math.max(40, maxLen - articleUrl.length - 5);
    return `${title.slice(0, maxTitle).trimEnd()}…\n\n${articleUrl}`;
  }

  if (full.length <= 275) return full;
  const compact = `${title}\n\n${articleUrl}`;
  if (compact.length <= 275) return compact;
  const maxTitle = Math.max(40, 270 - articleUrl.length);
  return `${title.slice(0, maxTitle).trimEnd()}…\n\n${articleUrl}`;
}

function resolveCoverImageUrl(input: BufferPublishInput, siteUrl: string): string | null {
  const base = siteUrl.replace(/\/+$/, '');
  const candidate =
    input.category === 'videos' && input.videoPoster?.trim()
      ? input.videoPoster.trim()
      : input.photoUrl?.trim() || '';
  if (!candidate) return null;
  if (/\.(mp4|webm|mov)(\?|$)/i.test(candidate)) return null;
  if (/^https?:\/\//i.test(candidate)) return candidate;
  if (candidate.startsWith('/')) return `${base}${candidate}`;
  return null;
}

function toBase64Utf8(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (const b of bytes) {
    binary += String.fromCharCode(b);
  }
  return btoa(binary);
}

async function fetchOrganizationId(apiKey: string): Promise<string | null> {
  try {
    const res = await fetch(BUFFER_GRAPHQL_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ query: ACCOUNT_ORG_QUERY }),
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      data?: { account?: { organizations?: Array<{ id?: string }> } };
    };
    return data.data?.account?.organizations?.[0]?.id?.trim() || null;
  } catch {
    return null;
  }
}

async function fetchChannelServices(
  apiKey: string,
  organizationId: string
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  try {
    const res = await fetch(BUFFER_GRAPHQL_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        query: CHANNELS_QUERY,
        variables: { organizationId },
      }),
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return map;
    const data = (await res.json()) as {
      data?: { channels?: Array<{ id?: string; service?: string }> };
    };
    for (const ch of data.data?.channels || []) {
      if (ch.id && ch.service) {
        map.set(ch.id.trim(), ch.service.trim().toLowerCase());
      }
    }
  } catch {
    // Non-fatal: falls back to short text if channel services cannot be queried.
  }
  return map;
}

function inferImageContentType(pathOrUrl: string): string {
  if (/\.png(\?|$)/i.test(pathOrUrl)) return 'image/png';
  if (/\.(jpe?g)(\?|$)/i.test(pathOrUrl)) return 'image/jpeg';
  return 'image/webp';
}

async function loadCoverImageBytes(
  env: BufferEnv,
  imageUrl: string,
  siteUrl: string
): Promise<{ bytes: Uint8Array; contentType: string } | null> {
  const base = siteUrl.replace(/\/+$/, '');
  const mediaPrefix = `${base}/media/`;
  const r2Key = imageUrl.startsWith(mediaPrefix)
    ? decodeURIComponent(imageUrl.slice(mediaPrefix.length))
    : imageUrl.startsWith('/media/')
      ? decodeURIComponent(imageUrl.slice('/media/'.length))
      : '';

  if (r2Key && env.UPLOADS) {
    try {
      const obj = await env.UPLOADS.get(r2Key);
      if (obj) {
        const bytes = new Uint8Array(await obj.arrayBuffer());
        const contentType =
          (obj.httpMetadata?.contentType || inferImageContentType(r2Key)).split(';')[0].trim();
        if (bytes.byteLength > 0 && contentType.startsWith('image/')) {
          return { bytes, contentType };
        }
      } else {
        console.error(`[bufferPost] R2 object not found for key: ${r2Key}`);
      }
    } catch (err) {
      console.error(`[bufferPost] R2 read failed for key ${r2Key}:`, err);
    }
  }

  const imgRes = await fetch(imageUrl, { signal: AbortSignal.timeout(8000) });
  if (!imgRes.ok) {
    console.error(`[bufferPost] Cover image fetch failed (${imgRes.status}): ${imageUrl}`);
    return null;
  }
  const contentType = (imgRes.headers.get('content-type') || inferImageContentType(imageUrl))
    .split(';')[0]
    .trim();
  if (!contentType.startsWith('image/')) {
    console.error(`[bufferPost] Non-image content-type (${contentType}): ${imageUrl}`);
    return null;
  }

  const bytes = new Uint8Array(await imgRes.arrayBuffer());
  if (bytes.byteLength === 0) {
    console.error(`[bufferPost] Empty cover image body: ${imageUrl}`);
    return null;
  }
  return { bytes, contentType };
}

async function uploadImageToBuffer(
  env: BufferEnv,
  apiKey: string,
  organizationId: string,
  imageUrl: string,
  siteUrl: string
): Promise<string | null> {
  try {
    const loaded = await loadCoverImageBytes(env, imageUrl, siteUrl);
    if (!loaded) return null;
    const { bytes, contentType } = loaded;

    const ext = contentType.includes('png')
      ? 'png'
      : contentType.includes('jpeg') || contentType.includes('jpg')
        ? 'jpg'
        : 'webp';
    const meta = [
      `filename ${toBase64Utf8(`cover.${ext}`)}`,
      `filetype ${toBase64Utf8(contentType)}`,
      `organizationId ${toBase64Utf8(organizationId)}`,
    ].join(',');

    const createRes = await fetch(BUFFER_UPLOADS_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Tus-Resumable': '1.0.0',
        'Content-Type': 'application/offset+octet-stream',
        'Upload-Length': String(bytes.byteLength),
        'Upload-Metadata': meta,
      },
      body: bytes,
      signal: AbortSignal.timeout(12000),
    });
    if (!createRes.ok) {
      const errBody = await createRes.text().catch(() => '');
      console.error(`[bufferPost] tus upload failed (${createRes.status}): ${errBody.slice(0, 300)}`);
      return null;
    }

    let assetId =
      createRes.headers.get('asset-id') ||
      createRes.headers.get('Asset-Id') ||
      createRes.headers.get('x-asset-id');

    if (!assetId) {
      const rawBody = await createRes.text().catch(() => '');
      if (rawBody.trim().startsWith('{')) {
        try {
          const parsed = JSON.parse(rawBody) as { id?: string; assetId?: string; asset_id?: string };
          assetId = parsed.assetId || parsed.asset_id || parsed.id || null;
        } catch {
          // ignore non-JSON body
        }
      }
      if (!assetId) {
        const location = createRes.headers.get('location') || createRes.headers.get('Location') || '';
        console.error(
          `[bufferPost] tus upload missing asset-id header (status=${createRes.status}, location=${location}, body=${rawBody.slice(0, 200)})`
        );
        return null;
      }
    }

    return assetId;
  } catch (err) {
    console.error('[bufferPost] uploadImageToBuffer error:', err);
    return null;
  }
}

async function sendCreatePost(
  apiKey: string,
  input: Record<string, unknown>
): Promise<{ postId?: string; errorMessage?: string }> {
  const res = await fetch(BUFFER_GRAPHQL_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      query: CREATE_POST_MUTATION,
      variables: { input },
    }),
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    return { errorMessage: `HTTP ${res.status}` };
  }

  const payload = (await res.json()) as {
    errors?: Array<{ message?: string }>;
    data?: {
      createPost?: {
        post?: { id?: string };
        message?: string;
      };
    };
  };

  if (payload.errors?.length) {
    return { errorMessage: payload.errors[0]?.message || 'GraphQL error' };
  }

  const result = payload.data?.createPost;
  if (result?.post?.id) {
    return { postId: result.post.id };
  }
  return { errorMessage: result?.message || 'Unknown Buffer error' };
}

/**
 * Posts a newly published article to all configured Buffer channels,
 * uploading its cover image via Buffer's tus endpoint when available
 * so X, Facebook, and Instagram Business channels all receive the post.
 * Never throws so Buffer outages never block article publishing.
 */
export async function postArticleToBuffer(
  env: BufferEnv,
  article: BufferPublishInput
): Promise<BufferPublishResult> {
  const apiKey = (env.BUFFER_API_KEY || '').trim();
  const channelIds = (env.BUFFER_CHANNEL_IDS || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);

  if (!apiKey || channelIds.length === 0) {
    return { attempted: false, postedCount: 0, errors: [] };
  }

  const siteUrl = (env.SITE_URL || 'https://civictech.ph').trim();
  const postMode = (env.BUFFER_POST_MODE || '').trim();
  const isDraft = postMode === 'draft';
  const mode = postMode === 'shareNow' ? 'shareNow' : 'addToQueue';

  const orgId = await fetchOrganizationId(apiKey);
  const channelServices = orgId ? await fetchChannelServices(apiKey, orgId) : new Map<string, string>();

  let assetId: string | null = null;
  const coverImageUrl = resolveCoverImageUrl(article, siteUrl);
  if (coverImageUrl && orgId) {
    assetId = await uploadImageToBuffer(env, apiKey, orgId, coverImageUrl, siteUrl);
  }

  let postedCount = 0;
  const errors: string[] = [];

  await Promise.all(
    channelIds.map(async (channelId) => {
      try {
        const service = channelServices.get(channelId);
        const text = buildSocialText(article, siteUrl, service);
        const baseInput: Record<string, unknown> = {
          text,
          channelId,
          schedulingType: 'automatic',
          mode,
          ...(isDraft ? { saveToDraft: true } : {}),
          ...(assetId ? { assets: [{ image: { id: assetId } }] } : {}),
        };

        let outcome = await sendCreatePost(apiKey, baseInput);

        if (
          !outcome.postId &&
          outcome.errorMessage &&
          /instagram.*require.*type/i.test(outcome.errorMessage)
        ) {
          outcome = await sendCreatePost(apiKey, {
            ...baseInput,
            metadata: {
              instagram: {
                type: 'post',
                shouldShareToFeed: true,
              },
            },
          });
        } else if (
          !outcome.postId &&
          outcome.errorMessage &&
          /facebook.*require.*type/i.test(outcome.errorMessage)
        ) {
          outcome = await sendCreatePost(apiKey, {
            ...baseInput,
            metadata: {
              facebook: {
                type: 'post',
              },
            },
          });
        }

        if (outcome.postId) {
          postedCount += 1;
        } else {
          errors.push(`Channel ${channelId}: ${outcome.errorMessage || 'Unknown Buffer error'}`);
        }
      } catch (err) {
        errors.push(
          `Channel ${channelId}: ${err instanceof Error ? err.message : 'Request failed'}`
        );
      }
    })
  );

  if (errors.length > 0) {
    console.error('[bufferPost] Channel errors:', errors);
  }

  return { attempted: true, postedCount, errors };
}
