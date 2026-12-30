export interface BufferEnv {
  BUFFER_API_KEY?: string;
  BUFFER_CHANNEL_IDS?: string;
  BUFFER_POST_MODE?: string;
  SITE_URL?: string;
}

export interface BufferPublishInput {
  slug: string;
  title: string;
  deck: string;
}

export interface BufferPublishResult {
  attempted: boolean;
  postedCount: number;
  errors: string[];
}

const BUFFER_GRAPHQL_URL = 'https://api.buffer.com';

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

function buildSocialText(input: BufferPublishInput, siteUrl: string): string {
  const base = siteUrl.replace(/\/+$/, '');
  const articleUrl = `${base}/article/${encodeURIComponent(input.slug)}`;
  const title = input.title.trim();
  const deck = input.deck.trim();
  const full = deck ? `${title}\n\n${deck}\n\n${articleUrl}` : `${title}\n\n${articleUrl}`;
  if (full.length <= 275) return full;
  const compact = `${title}\n\n${articleUrl}`;
  if (compact.length <= 275) return compact;
  const maxTitle = Math.max(40, 270 - articleUrl.length);
  return `${title.slice(0, maxTitle).trimEnd()}…\n\n${articleUrl}`;
}

/**
 * Posts a newly published article to all configured Buffer channels.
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
  const mode = env.BUFFER_POST_MODE === 'shareNow' ? 'shareNow' : 'addToQueue';
  const text = buildSocialText(article, siteUrl);

  let postedCount = 0;
  const errors: string[] = [];

  await Promise.all(
    channelIds.map(async (channelId) => {
      try {
        const res = await fetch(BUFFER_GRAPHQL_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            query: CREATE_POST_MUTATION,
            variables: {
              input: {
                text,
                channelId,
                schedulingType: 'automatic',
                mode,
              },
            },
          }),
          signal: AbortSignal.timeout(8000),
        });

        if (!res.ok) {
          errors.push(`Channel ${channelId}: HTTP ${res.status}`);
          return;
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
          errors.push(`Channel ${channelId}: ${payload.errors[0]?.message || 'GraphQL error'}`);
          return;
        }

        const result = payload.data?.createPost;
        if (result?.post?.id) {
          postedCount += 1;
        } else {
          errors.push(`Channel ${channelId}: ${result?.message || 'Unknown Buffer error'}`);
        }
      } catch (err) {
        errors.push(
          `Channel ${channelId}: ${err instanceof Error ? err.message : 'Request failed'}`
        );
      }
    })
  );

  return { attempted: true, postedCount, errors };
}
