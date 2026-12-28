# Scheduled publishing

Editors and admins can choose when an article goes live. It then publishes by itself within 5 minutes of that time.

- **From the archive:** Schedule, Reschedule, Cancel schedule or Publish now on the article's card.
- **From the editor:** set Status to "Schedule for later" and pick a time.

Times are always Philippine time, wherever the editor is.

## Rules

- Scheduling needs the same checks as publishing: an article body, and open review comments resolved or accepted.
- When it goes live, the scheduled time becomes the article's date, so it is listed as new.
- An editor's changes keep the schedule. A writer's changes cancel it and send the article back to review.
- An article scheduled as the homepage lead or long read replaces the current one only when it goes live.

## How it works

A scheduled article has the status `ready_to_publish` and a UTC time in `articles.publish_at`. The `*/5 * * * *` cron trigger in `wrangler.jsonc` runs `publishDueArticles` in `functions/_lib/scheduledPublishing.ts`. The news desk has its own trigger, and the Worker tells the two apart by their exact cron strings, so change `wrangler.jsonc` and `worker/crons.ts` together.

Through the API, send `publishAt` (ISO time with an offset, such as `2027-01-05T07:00:00+08:00`) with `reviewAction: "schedule"`, or with `status: "ready_to_publish"` when creating or updating.

## Deploy it

Run `npm run db:migrate:remote` before deploying. The code also adds the column if it is missing, so deploying first makes migration `0015` fail with "duplicate column".

## Run it locally

Start the Worker with `npx wrangler dev --test-scheduled`, then:

```
curl -X POST "http://127.0.0.1:5563/cdn-cgi/local/explorer/api/local/scheduled?worker=civictech-ph" -H 'content-type: application/json' -d '{"cron":"*/5 * * * *"}'
```
