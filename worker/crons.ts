/**
 * Cron triggers. Each must match its entry in wrangler.jsonc exactly.
 * Kept out of index.ts: the Workers runtime won't start if the entry file exports plain values.
 */
export const PUBLISH_CRON = '*/5 * * * *';
export const NEWS_DESK_CRON = '0 */4 * * *';
