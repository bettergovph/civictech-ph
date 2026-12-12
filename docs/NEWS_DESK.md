# News desk (AI-assisted drafts from biasd.news)

Every 4 hours the Worker's cron trigger pulls recent story clusters from the public [biasd.news API](https://biasd.news/developer). Claude picks the stories that fit CivicTech Journal's beat (civic tech, open data, budget transparency, digital government; not partisan politics), and writes a short, neutral brief for each one. Briefs go into the editorial review queue as **Pending review**. Nothing is published until an editor approves it.

## What a draft looks like

- **Author:** CivicTech Journal Newsroom (owned by no writer, so only reviewers, editors and admins see it).
- **Body:** a 150–350 word brief, then a **Sources** list and an AI-assistance disclosure. Claude sees only the headlines and excerpts of the listed articles (one per outlet, at most 8, one per news site first so a station network cannot fill the list), so every outlet it cites is in Sources. The code strips every link, URL, email and square bracket from the model's text, so the only links are the source links from biasd.news.
- **Editor checklist:** why the story was picked and which claims to verify, stored in `news_desk_stories.editor_notes` (joined to the article by `article_slug`). It is not put in the article's review note, which the review flow shows as "Revision requested" and clears on "Tag ready". The review queue does not show the checklist yet.
- **Cover image:** the site default. Outlet photos are not reused; pick one from the media library.

## Settings

| Name | Where | Meaning |
|---|---|---|
| `NEWS_DESK_ENABLED` | Worker variable | `true` turns the desk on. Anything else, or unset, leaves it off. Off by default in production. |
| `ANTHROPIC_API_KEY` | Worker secret | Claude API key. Without it the desk logs `missing_key` and does nothing. |
| `NEWS_DESK_MODEL` | Worker variable, optional | Defaults to `claude-opus-5-5`. |
| `NEWS_DESK_MAX_DRAFTS` | Worker variable, optional | Drafts per run, 1–10. Default 3. |

## Run it locally

1. Put `ANTHROPIC_API_KEY=...` and `NEWS_DESK_ENABLED=true` in `.dev.vars` (git-ignored).
2. Apply migrations to the local database: `npm run db:migrate:local`.
3. Start the Worker with cron testing on: `npx wrangler dev --test-scheduled`. If another `wrangler dev` for this project is already running, stop it first, or give this one its own name with `--name news-desk-test`: the trigger below goes to the Worker by name.
4. Fire the trigger: `curl -X POST "http://127.0.0.1:5563/cdn-cgi/local/explorer/api/local/scheduled?worker=civictech-ph" -H 'content-type: application/json' -d '{"cron":"0 */4 * * *"}'`
5. Each run logs one line starting with `[news-desk]` with the outcome. Drafts appear under `/archive/pending`.

## Turning it on in production

1. `npm run db:migrate:remote` (adds `news_desk_stories`; the code also creates it if missing).
2. `wrangler secret put ANTHROPIC_API_KEY`
3. Set `NEWS_DESK_ENABLED` to `true` in the Worker's variables.

## How it avoids repeats and runaway cost

- Every story the model has seen is stored in `news_desk_stories` (`drafted`, `skipped` or `failed`) and never sent again.
- The pick step also gets the titles of the site's 60 newest articles in any state (published, in review, writers' drafts), and skips stories one of them already covers unless there is a clearly new development.
- Sports, entertainment, crime and world stories are dropped before the model sees them.
- At most `NEWS_DESK_MAX_DRAFTS` drafts per run. Extra on-beat picks wait for the next run. A failed draft is retried on later runs, up to 3 attempts within 2 days.
- A run stops starting new drafts after 8 minutes, and each Claude call is capped at 90 seconds with one retry, so a run ends inside Cloudflare's 15-minute cron limit. Unstarted stories wait for the next run.
- If biasd.news changes its response shape or is down, the run stops and records nothing, so the next run starts clean.

## Code

`functions/_lib/newsDesk/` (`biasd.ts` API client, `drafter.ts` Claude calls, `pipeline.ts` the run), the `scheduled` handler in `worker/index.ts`, the cron in `wrangler.jsonc`, and `tests/news-desk.test.ts`.
