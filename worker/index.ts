import { secureApiRequest, RequestError } from './requestSecurity';
import * as newsletterConfirm from '../functions/api/newsletter/confirm';
import * as articles from '../functions/api/articles';
import * as articleComments from '../functions/api/article-comments';
import * as banners from '../functions/api/banners';
import * as bookmarks from '../functions/api/bookmarks';
import * as contact from '../functions/api/contact';
import * as directory from '../functions/api/directory';
import * as inquiries from '../functions/api/inquiries';
import * as keys from '../functions/api/keys';
import * as mcp from '../functions/api/mcp';
import * as media from '../functions/api/media';
import * as newsletter from '../functions/api/newsletter';
import * as newsletterSend from '../functions/api/newsletter/send';
import * as unsubscribe from '../functions/api/newsletter/unsubscribe';
import * as seeder from '../functions/api/seeder';
import * as storyIdeas from '../functions/api/story-ideas';
import * as uploadImage from '../functions/api/upload-image';
import * as uploadVideo from '../functions/api/upload-video';
import * as users from '../functions/api/users';
import * as volunteers from '../functions/api/volunteers';
import { onRequestGet as articlePage } from '../functions/article/[slug]';
import { articlesSitemap, rssFeed } from '../functions/feeds';
import { serveMedia } from './media';
import { publishDueArticles } from '../functions/_lib/scheduledPublishing';
import { NEWS_DESK_CRON, PUBLISH_CRON } from './crons';
import { runNewsDesk } from '../functions/_lib/newsDesk/pipeline';

export interface Env {
  DB: D1Database;
  API_RATE_LIMITER: RateLimit;
  FORM_RATE_LIMITER: RateLimit;
  USER_RATE_LIMITER: RateLimit;
  TURNSTILE_SECRET_KEY?: string;
  ASSETS: Fetcher;
  UPLOADS: R2Bucket;
  CLERK_ISSUER?: string;
  CLERK_AUTHORIZED_PARTIES?: string;
  CLERK_SECRET_KEY?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;
  RESEND_AUDIENCE_ID?: string;
  NEWSLETTER_SIGNING_SECRET?: string;
  CONTACT_TO_EMAIL?: string;
  SITE_URL?: string;
  /** News desk (see docs/NEWS_DESK.md): runs only when NEWS_DESK_ENABLED is "true". */
  ANTHROPIC_API_KEY?: string;
  NEWS_DESK_ENABLED?: string | boolean;
  NEWS_DESK_MODEL?: string;
  NEWS_DESK_MAX_DRAFTS?: string;
}

type Handler = (context: { request: Request; env: Env }) => Promise<Response>;
const routes: Record<string, Record<string, Handler>> = {
  '/api/articles': { GET: articles.onRequestGet, POST: articles.onRequestPost, PATCH: articles.onRequestPatch, DELETE: articles.onRequestDelete },
  '/api/article-comments': {
    GET: articleComments.onRequestGet,
    POST: articleComments.onRequestPost,
    PATCH: articleComments.onRequestPatch,
    DELETE: articleComments.onRequestDelete,
  },
  '/api/banners': { GET: banners.onRequestGet, PUT: banners.onRequestPut },
  '/api/bookmarks': { GET: bookmarks.onRequestGet, POST: bookmarks.onRequestPost, DELETE: bookmarks.onRequestDelete },
  '/api/contact': { POST: contact.onRequestPost },
  '/api/directory': { GET: directory.onRequestGet, POST: directory.onRequestPost, PATCH: directory.onRequestPatch, DELETE: directory.onRequestDelete },
  '/api/inquiries': {
    GET: inquiries.onRequestGet,
    PATCH: inquiries.onRequestPatch,
    DELETE: inquiries.onRequestDelete,
  },
  '/api/keys': { GET: keys.onRequestGet, POST: keys.onRequestPost, DELETE: keys.onRequestDelete },
  '/api/mcp': { GET: mcp.onRequestGet, POST: mcp.onRequestPost, OPTIONS: mcp.onRequestOptions },
  '/api/media': { GET: media.onRequestGet },
  '/api/newsletter': { GET: newsletter.onRequestGet, POST: newsletter.onRequestPost },
  '/api/newsletter/send': { GET: newsletterSend.onRequestGet, POST: newsletterSend.onRequestPost },
  '/api/newsletter/confirm': { GET: newsletterConfirm.onRequestGet, POST: newsletterConfirm.onRequestPost },
  '/api/newsletter/unsubscribe': { GET: unsubscribe.onRequestGet, POST: unsubscribe.onRequestPost },
  '/api/seeder': { GET: seeder.onRequestGet },
  '/api/story-ideas': {
    GET: storyIdeas.onRequestGet,
    POST: storyIdeas.onRequestPost,
    PATCH: storyIdeas.onRequestPatch,
    DELETE: storyIdeas.onRequestDelete,
  },
  '/api/upload-image': { POST: uploadImage.onRequestPost },
  '/api/upload-video': { POST: uploadVideo.onRequestPost },
  '/api/users': { GET: users.onRequestGet, PATCH: users.onRequestPatch },
  '/api/volunteers': {
    GET: volunteers.onRequestGet,
    POST: volunteers.onRequestPost,
    PATCH: volunteers.onRequestPatch,
    DELETE: volunteers.onRequestDelete,
  },
};

function secureResponse(response: Response, head: boolean, api: boolean): Response {
  const headers = new Headers(response.headers);
  headers.set('X-Content-Type-Options', 'nosniff');
  if (!headers.has('Referrer-Policy')) headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  headers.set('Strict-Transport-Security', 'max-age=31536000');
  if (api) headers.set('Cache-Control', 'no-store');
  return new Response(head ? null : response.body, { status: response.status, statusText: response.statusText, headers });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    const api = path === '/api' || path.startsWith('/api/');
    const head = request.method === 'HEAD';
    const method = head ? 'GET' : request.method;
    let response: Response;
    try {
      if (api) {
        const handlers = routes[path];
        if (!handlers) {
          response = Response.json({ ok: false, error: 'API route not found.' }, { status: 404 });
        } else if (!handlers[method]) {
          response = Response.json({ ok: false, error: 'Method not allowed.' }, {
            status: 405,
            headers: { Allow: [...Object.keys(handlers), ...(handlers.GET ? ['HEAD'] : [])].join(', ') },
          });
        } else {
          const safeRequest = await secureApiRequest(request, env, path);
          response = await handlers[method]({ request: safeRequest, env });
        }
      } else if (path.startsWith('/media/')) {
        response = await serveMedia(request, env.UPLOADS);
      } else if (path === '/feed.xml' || path === '/sitemap-articles.xml') {
        response = method === 'GET'
          ? await (path === '/feed.xml' ? rssFeed : articlesSitemap)({ request, env })
          : new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
      } else {
        const article = path.match(/^\/article\/([^/]+)$/);
        response = article && method === 'GET'
          ? await articlePage({ request, env, params: { slug: decodeURIComponent(article[1]) }, next: () => env.ASSETS.fetch(request) })
          : await env.ASSETS.fetch(request);
      }
    } catch (error) {
      if (error instanceof RequestError) {
        response = Response.json({ ok: false, error: error.message }, { status: error.status, headers: error.status === 429 ? { 'Retry-After': '60' } : {} });
      } else response = Response.json({ ok: false, error: 'The request could not be completed.' }, { status: 500 });
    }
    return secureResponse(response, head, api);
  },

  /** Cron triggers (wrangler.jsonc): publish scheduled articles, and draft civic-tech briefs from biasd.news. */
  // Awaited, not waitUntil: work in waitUntil is cut off about 30 s after the handler returns,
  // while a scheduled handler itself may run up to 15 minutes.
  async scheduled(controller: ScheduledController, env: Env): Promise<void> {
    if (controller.cron === PUBLISH_CRON) {
      // publish_at might not exist yet right after a deploy
      await articles.ensureReviewColumns(env.DB);
      const slugs = await publishDueArticles(env.DB);
      if (slugs.length > 0) {
        console.log(`[scheduled-publishing] published: ${slugs.join(', ')}`);
        for (const slug of slugs) {
          await articles.triggerSocialAutopostIfNeeded(env.DB, env, slug);
        }
      }
    } else if (controller.cron === NEWS_DESK_CRON) {
      // The news desk calls a paid API, so it must never run on the 5-minute trigger.
      await runNewsDesk(env);
    }
  },
};
