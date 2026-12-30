<div align="center">

<a href="https://civictech.ph/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="branding/civictech-journal_civictech-journal-logo-dark-bacground.svg" />
    <img src="branding/civictech-journal_civictech-journal-logo-light-bacground.svg" alt="CivicTech Journal" width="320" />
  </picture>
</a>

### Independent reporting and an open directory for Philippine civic technology

An initiative of [BetterGov.ph](https://bettergov.ph/), the volunteer-run movement for government transparency in the Philippines.

[![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers%20%2B%20D1%20%2B%20R2-F38020?logo=cloudflare&logoColor=white)](https://developers.cloudflare.com/workers/)
[![Clerk](https://img.shields.io/badge/Auth-Clerk-6C47FF?logo=clerk&logoColor=white)](https://clerk.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-0A44BD.svg)](LICENSE)

[Live site](https://civictech.ph/) · [Report a bug](https://github.com/bettergovph/civictech-ph/issues) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

</div>

---

## Table of contents

- [About](#about)
- [Features](#features)
- [Technology stack](#technology-stack)
- [Architecture](#architecture)
- [Repository structure](#repository-structure)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Scripts](#scripts)
- [Quality checks and testing](#quality-checks-and-testing)
- [Deployment](#deployment)
- [Brand assets](#brand-assets)
- [Contributing](#contributing)
- [Security](#security)
- [License](#license)
- [Acknowledgments](#acknowledgments)

## About

**CivicTech Journal** is an independent, bilingual (English and Filipino) newsroom and public directory covering civic technology, open data, and digital government in the Philippines.

It has two jobs:

1. **Report.** Explainers, analysis, videos, and event coverage on how public data and digital services affect Filipinos, published under clear [editorial standards](https://civictech.ph/editorial-standards) with a public [corrections](https://civictech.ph/corrections) policy.
2. **Map the ecosystem.** An open, community-maintained directory of 200+ Philippine civic tech projects and civil society organizations (CSOs) across 15 public-interest sectors, so citizens, journalists, and builders can find and support each other's work.

CivicTech Journal is built and run by volunteers as part of [BetterGov.ph](https://bettergov.ph/). The code is open source so that anyone can audit how it works, reuse it, or help improve it.

## Features

**Newsroom**

- Homepage with headlines, top stories, latest articles, videos, events, a long-read feature, Opinion, and a bilingual publication masthead.
- Article sections for Open Data, Budget, Elections, Policy, Digital Services, Tools, Opinion, and Community, plus Videos and Events.
- Long-form article reader with YouTube/Vimeo/direct video embeds, reading progress, share actions, author pages, and related stories.
- Site-wide search across articles and directory entries.
- English and Filipino interface, with the reader's language choice remembered in the browser.

**Civic Tools & CSO directory** (`/civictools`)

- 200+ projects and CSOs sourced from Markdown files in [`content/`](content/), filterable by sector and searchable.
- Submissions and updates through [GitHub issue forms](.github/ISSUE_TEMPLATE/); the [`issue-to-pr`](.github/workflows/issue-to-pr.yml) workflow turns each submission into a pull request for volunteer review.

**Newsroom Studio and accounts** (Clerk authentication, role-based)

- `/login` and `/signup` use Clerk’s managed components for verification, Device Trust, MFA, and password reset. Hash routing keeps each authentication step on the existing SPA routes; social providers follow the production instance settings.

- `/write`: draft, publish, edit, and delete articles, with client-side WebP image conversion and uploads to the assets CDN. Roles: `admin`, `editor`, `writer`.
- Admins can transfer existing articles to another active staff author from the editor, updating the public byline, biography and editing ownership without changing the content or publication status.
- `/profile`: reader profile and newsletter preferences, plus staff panels for team roles, homepage banners, the newsletter studio, and personal API keys.
- A private REST API and remote MCP server (`/api/mcp`) for managing articles. See [`docs/API_AND_MCP.md`](docs/API_AND_MCP.md).

**Platform**

- Newsletter sign-up and broadcast, and a contact form, sent through [Resend](https://resend.com/). Live email delivery is waiting on sender-domain verification.
- Search and answer-engine readiness (SEO, GEO, AEO): pre-rendered HTML for 26 static routes with titles, descriptions, canonical URLs, Open Graph/X tags, and `WebPage`/`BreadcrumbList` JSON-LD; site-wide `NewsMediaOrganization` and `WebSite` JSON-LD with editorial, corrections, and mission policies; server-rendered `NewsArticle` JSON-LD and article meta for every story; a sitemap index (static pages plus a live article and author sitemap); an RSS feed at `/feed.xml`; and an `llms.txt` guide for AI assistants.
- Accessibility: skip link, semantic landmarks, visible focus states, keyboard-trapped dialogs that restore focus, reduced-motion support, and WCAG 2.2 AA color contrast.

## Technology stack

| Layer | Technology |
| --- | --- |
| UI | [React 19](https://react.dev/) and [TypeScript 5.8](https://www.typescriptlang.org/), with plain CSS ([`src/index.css`](src/index.css)) and design tokens |
| Build | [Vite 6](https://vite.dev/) with `@vitejs/plugin-react` |
| Typography | [DM Sans](https://fonts.google.com/specimen/DM+Sans) via Google Fonts (variable weight and optical size) |
| Hosting | One [Cloudflare Worker](https://developers.cloudflare.com/workers/static-assets/) with static assets from `dist/` |
| API | [`worker/index.ts`](worker/index.ts) routes the existing handlers in [`functions/`](functions/) |
| Database | [Cloudflare D1](https://developers.cloudflare.com/d1/) (SQLite), schema in [`db/schema.sql`](db/schema.sql) |
| Authentication | [Clerk](https://clerk.com/) (`@clerk/react`) |
| Email | [Resend](https://resend.com/) HTTP API |
| Image storage | Private [Cloudflare R2](https://developers.cloudflare.com/r2/) bucket, public images served at `/media/images/*` |
| Automation | GitHub Actions (directory submission to pull request) |

The app is a single-page application with a small custom router in [`src/App.tsx`](src/App.tsx). It does not use a client-side routing library.

## Architecture

```mermaid
flowchart LR
  Reader([Reader / Staff]) -->|HTTPS| Worker[Cloudflare Worker<br/>static SPA + APIs + article SEO]
  Worker --> D1[(D1: civictech-db)]
  Worker --> R2[(R2: civictech-uploads)]
  Worker --> Clerk[Clerk session verification + current roles]
  Worker --> Resend[Resend email API]
  Content[content/*.md] -->|npm run build| Worker
  Issues[GitHub issue forms] --> PR[Pull request] --> Content
```

- **Articles, banners, newsletter subscribers, contact messages, and API keys** live in D1 and are read and written through `functions/api/*`. The browser caches the article list (`src/data/articlesCache.ts`) so pages paint immediately and then revalidate.
- **Directory entries** are Markdown files in `content/`. At build time, `scripts/build-directory-index.mjs` compiles them into `src/data/directory.generated.json`.
- **SEO, GEO, and AEO**: after `vite build`, `scripts/prerender-seo.mjs` writes per-route HTML with page JSON-LD, the `sitemap.xml` index, `sitemap-pages.xml`, and `robots.txt`. At request time the Worker serves `/article/:slug` with article meta and `NewsArticle` JSON-LD (`functions/article/[slug].ts`), plus `/sitemap-articles.xml` and `/feed.xml` from D1 (`functions/feeds.ts`). `public/llms.txt` summarizes the publication for AI assistants. The canonical origin is `https://civictech.ph`.

## Repository structure

```text
civictech-ph/
├── branding/                 Official CivicTech Journal and BetterGov.ph brand assets (source of truth)
├── content/
│   ├── projects/<slug>/      Civic tech project entries (Markdown + front matter)
│   ├── csos/<slug>/          Civil society organization entries
│   └── pages/                Directory copy (about, mission, submit, …)
├── db/                       D1 schema snapshot and numbered migrations
├── docs/API_AND_MCP.md       Private REST API and MCP server reference
├── worker/                   Single Worker router and public R2 image serving
├── wrangler.jsonc            Worker, D1, R2, static assets, and local port bindings
├── functions/                API handlers reused by the Worker
│   ├── _lib/                 Clerk session verification, API-key and site/SEO helpers
│   ├── api/                  articles, banners, contact, keys, mcp, newsletter, upload-image, users
│   ├── article/[slug].ts     Server-side meta and NewsArticle JSON-LD for article URLs
│   └── feeds.ts              RSS feed and article sitemap from D1
├── public/                   Static files served as-is (favicons, app icons, social card, manifest, llms.txt, images)
├── scripts/                  Build-time scripts (directory index, SEO pre-rendering, brand assets)
├── src/
│   ├── brand.ts              Brand constants; imports logos from branding/
│   ├── components/           Site header, footer, mobile menu, search, newsletter band, rich text
│   ├── data/                 i18n strings, categories, SEO metadata, directory data, caches
│   ├── lib/                  Image conversion, dialog focus management
│   ├── pages/                Route-level views (home, article, category, directory, studio, …)
│   ├── App.tsx               Router and route-level SEO
│   └── index.css             Design tokens, global styles, responsive rules
├── .github/                  Issue forms, issue-to-PR workflow, README assets
├── index.html                App shell, fonts, base metadata
└── vite.config.ts            Fixed dev port; local proxies for /api and /media
```

## Getting started

Use Node.js 22.16+ (Node 22 LTS recommended), npm 10+, and Python 3 for the dump conversion tool.

```bash
npm ci
npm run auth:configure -- /path/to/Clerk.env
npm run db:migrate:local
npm run db:prepare-import -- /path/to/civictech-db-dump.sql
npm run db:import:local
npm run assets:migrate:local
npm run build
npm run dev:worker
```

Keep the Worker running. In a second terminal:

```bash
npm run dev -- --host 100.79.209.24
```

On Jason's VM, open the private Tailscale preview at <http://100.79.209.24:5164/>. Vite uses fixed port **5164** and proxies `/api` and `/media` to the local Worker on fixed loopback port **5563**. Both reservations are recorded in `~/projects/ports.md`. Default Vite binding is loopback; the explicit `--host` above limits preview access to Tailscale. Local development uses local D1/R2 and does not submit forms to the old Pages deployment.

The site uses DM Sans for editorial text, navigation, forms, and authentication screens. The Google Fonts stylesheet includes regular, bold, and italic weights.

For a fresh empty development database, skip the dump preparation/import and image migration steps. An existing database import is refused if any application table already contains data. See [the migration runbook](docs/CLOUDFLARE_MIGRATION.md) for remote setup and verification.

## Configuration

Copy [`.env.example`](.env.example) to an ignored local file and add the matching Clerk keys, then run `npm run auth:configure -- /path/to/Clerk.env`. The helper derives the issuer from the publishable key and writes only ignored, owner-readable `.env.local` and `.dev.vars` files. It preserves existing configuration. Do not copy the full BetterGov environment into this project.

| Setting | Location | Purpose |
| --- | --- | --- |
| `VITE_CLERK_PUBLISHABLE_KEY` | Build `.env.local` | Clerk browser SDK. |
| `VITE_TURNSTILE_SITE_KEY` | Build `.env.local` | Public Turnstile widget key for the deployed hostname. |
| `TURNSTILE_SECRET_KEY` | Runtime secret | Server-side public-form verification; never prefix the secret with `VITE_`. |
| `VITE_SITE_URL` | Build `.env.local` | Final public origin for canonical URLs, sitemap, robots, and social metadata. Defaults to `https://civictech.ph`. |
| `DB` | D1 binding in `wrangler.jsonc` | `civictech-db`; real resource ID is committed, with no credentials. |
| `UPLOADS` | R2 binding in `wrangler.jsonc` | Private `civictech-uploads` bucket. |
| `CLERK_SECRET_KEY` | Runtime secret | Resolve current user roles/email and manage team roles. Never prefix this with `VITE_`. |
| `CLERK_ISSUER` | Runtime setting | Issuer derived from the same publishable key; no hardcoded instance fallback. |
| `CLERK_AUTHORIZED_PARTIES` | Runtime setting | Comma-separated allowed browser origins. Local helper uses the reserved local preview origins; set the actual site origin for deployment. |
| `RESEND_API_KEY` | Runtime secret | Required for anonymous double opt-in confirmation and email delivery. Verified signed-in owners can manage their subscription without email delivery. |
| `RESEND_FROM_EMAIL` | Runtime setting | Verified sender address. |
| `RESEND_AUDIENCE_ID` | Runtime setting | Optional Resend audience sync. |
| `NEWSLETTER_SIGNING_SECRET` | Runtime secret | At least 32 random characters; required for newsletter broadcasts and signed unsubscribe links. Preserve it across migration so old links keep working. |
| `CONTACT_TO_EMAIL` | Runtime setting | Contact-form recipient. |
| `SITE_URL` | Runtime setting | Final origin used in email links. |

Runtime settings are loaded from `.dev.vars` locally. For deployment, configure them as Worker variables/secrets; `.dev.vars` is not uploaded. The upload route uses the R2 binding and needs no GitHub token, R2 access key, or public bucket domain.

Use matching `pk_live_` / `sk_live_` keys for production; the current deployment uses the verified production instance. Clerk session signatures, issuer, expiration, and authorized party are verified before fetching current `public_metadata.role` and primary email from the Backend API. No custom JWT template is required with the secret configured. For a new Clerk instance, sign up, then set the first administrator's public metadata to `{ "role": "admin" }` in the Clerk dashboard. That administrator can manage subsequent roles in `/profile/roles`.

See [security remediation and remaining configuration](docs/SECURITY_REMEDIATION.md) for deployment checks, rate limits, and key reissuance.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite on fixed loopback port 5164, with local API/media proxies. |
| `npm run dev:worker` | Full Worker on loopback port 5563 with local D1 and R2. Requires a built `dist/`. |
| `npm run auth:check-production` | Reject development/mismatched Clerk keys and verify the civictech.ph production instance before deployment. |
| `npm run auth:configure -- <file>` | Configure ignored Clerk build/runtime files from a matching key pair. |
| `npm run db:migrate:local` / `db:migrate:remote` | Apply numbered D1 migrations. |
| `npm run db:prepare-import -- <dump>` | Generate ignored, data-only `.local/d1-import.sql`, preserving IDs and sequence values. |
| `npm run db:import:local` / `db:import:remote` | Import into an empty, migrated database. |
| `npm run assets:migrate:local` / `assets:migrate:remote` | Copy legacy GitHub-hosted images to R2, verify bytes, then update D1 references. |
| `npm run test:auth` | Build and replay device verification, MFA, password reset, and Filipino/mobile auth UI in Chromium. Run `npx playwright install chromium` once first. |
| `npm test` | Signed Clerk-token checks and integration tests using isolated real local D1/R2 bindings. |
| `npm run typecheck` | Type-check the frontend, API handlers, and Worker. |
| `npm run sync:directory` | Build the directory index from Markdown. |
| `npm run brand:assets` | Regenerate favicons, app icons, the social card, and the server-page logo in `public/` from `branding/`. |
| `npm run build` | Build the frontend and pre-render SEO HTML, the sitemap index, and robots.txt. |
| `npm run build:preview` | Build without the production keys, for a local preview. |
| `npm run budgetwatch:check` | Scan `/budgetwatch` for typed figures and raw styles. See [`src/budgetwatch/README.md`](src/budgetwatch/README.md). |
| `npm run budgetwatch:facts` | Regenerate the figures `/budgetwatch` may show. |
| `npm run deploy:check` | Bundle the Worker and validate bindings without publishing. |
| `npm run deploy` | Build and publish the single Worker with static assets. |
| `npm run preview` | Static frontend preview on fixed loopback port 5164; does not execute APIs. |

## Quality checks and testing

```bash
npm run typecheck
npm test
npm run build
npm run deploy:check
```

Tests use disposable D1/R2 stores and generated signatures to exercise draft access, current API-key authority, newsletter consent and confirmation, public-form verification, request limits, CSV/HTML safety, remote-image restrictions, and JSON/multipart/MCP uploads. Signed-token tests cover issuer/origin checks, expiry, signature verification, current Clerk roles, and blocked users. They do not send real email or create Clerk accounts.

`npm run test:auth` loads the real Clerk UI with its public production configuration and intercepts all sign-in writes. It checks code entry, incorrect-code handling, resumed verification, authenticator MFA, password-reset code/new-password fields, and Filipino/mobile layout without sending email, changing an account, or activating a session. It requires network access to Clerk’s public scripts/configuration.

For UI changes, also check English/Filipino, keyboard navigation, and phone/tablet/desktop layouts. The browser sign-in flow still needs a real Clerk user.

## Deployment

Native Cloudflare Git builds require the public Clerk and Turnstile keys in **Settings → Builds → Build variables and secrets**, separately from Worker runtime secrets. GitHub Actions deployment has been removed; manual deployment remains available. See [production deployment](docs/DEPLOYMENT.md) for build settings, manual deployment, and rollback.

The target is **Cloudflare Workers with static assets**, configured in [`wrangler.jsonc`](wrangler.jsonc). The custom domain is `civictech.ph`; the previous Pages URL remains independent. The Cloudflare account needs `civictech-db` and `civictech-uploads`; both were created and populated for this migration. Do not replace the configured D1 ID with a placeholder or apply the private dump to an occupied database.

Before publishing, configure Worker runtime settings, set `VITE_SITE_URL` to the final public origin, set the runtime `SITE_URL` and `CLERK_AUTHORIZED_PARTIES`, and run the quality checks. Apply any pending migrations with `npm run db:migrate:remote`, then publish with `npm run deploy`. See [the runbook](docs/CLOUDFLARE_MIGRATION.md) for the exact sequence and rollback boundaries.

`assets.not_found_handling` handles SPA routes, while `/api/*`, `/article/*`, `/media/*`, `/feed.xml`, and `/sitemap-articles.xml` invoke the Worker first. `public/_headers` sets static security/cache headers; the Worker sets corresponding headers for dynamic responses. Existing API paths and JSON image uploads remain available to REST/MCP clients.

## Brand assets

The [`branding/`](branding/) folder is the official, version-controlled reference for the CivicTech Journal identity. Don't edit these files in place. Replace them with new official exports. The name is always written **CivicTech Journal** ("CivicTech" is one word), and the official website is **https://civictech.ph/**.

| Asset | Used for |
| --- | --- |
| `civictech-journal_civictech-journal-logo-light-bacground.svg` | Site header, mobile menu, and the README in light mode |
| `civictech-journal_civictech-journal-logo-dark-bacground.svg` | Site footer (on brand blue) and the README in dark mode |
| `civictech-journal_civictech-journal-logo-light-bacground.png` | Newsletter unsubscribe and confirmation pages (copied to `public/brand/`) |
| `civictech-journal_civictech-journal-favicon.svg` | Source for `public/favicon.svg`, `favicon.ico`, `favicon.png`, `icon-192.png`, and `icon-512.png` |
| `civictech-journal_civictech-journal-icon.svg` | Source for `public/apple-touch-icon.png` and `icon-maskable-512.png` |
| `civictech-journal_civictech-journal-*.png` (others) | Reserved for other channels (social, print, partners) |
| `bettergovph-logo.svg` | BetterGov.ph parent-organization mark (white, wordmark outlined), shown in the footer's "A Project of" credit |

How the assets reach the site:

- **Logos** are imported from `branding/` in [`src/brand.ts`](src/brand.ts), and Vite fingerprints them at build time. Replace the SVG in `branding/` and rebuild. The lockup's proportions (`LOGO_RATIO`), the offset that aligns "by BetterGov.ph" with the wordmark's "C" on the newsletter pages (`0.995 ×` logo height), and the footer credit's clear-space margins (`.footer-parent-link` in `src/index.css`) come from the SVGs' geometry. Recheck them if the artwork changes.
- **Social card:** `public/civictech-opengraph.png` (1200 × 630) is the Open Graph and X/Twitter image for every page without its own cover. It's supplied artwork, so replace the file to change it.
- **Files with fixed URLs** (favicons, touch and app icons, and the PNG logo for Worker-rendered pages) live in `public/` because browsers, crawlers, and email clients request them at well-known paths. Regenerate them all from `branding/` with:

  ```bash
  npm run brand:assets
  ```

  The script renders with Playwright. Run `npx playwright install chromium` once first, or set `BRAND_BROWSER_CHANNEL=chrome` to use an installed Google Chrome.

- **Brand color:** `#0A44BD` (`--brand` in `src/index.css`), which has an 8.2:1 contrast ratio with white. The red quill (`#ED1C24`) appears only in the logo and isn't used for text.
- **Typeface:** DM Sans, loaded from Google Fonts in `index.html` and exposed as `--font-sans`.
- `.github/assets/bettergovph-logo-readme.svg` is a README-only copy of the BetterGov.ph mark on a brand-blue plate, so it shows on GitHub's light theme.

## Contributing

Contributions are welcome, including code, design, translations, reporting, and directory entries. Start with [CONTRIBUTING.md](CONTRIBUTING.md), and follow the [Code of Conduct](CODE_OF_CONDUCT.md) in all project spaces.

- **Add or update a directory entry:** use the [submission form](https://civictech.ph/civictools/submit), which opens a pre-filled GitHub issue.
- **Report a bug or suggest an improvement:** [open an issue](https://github.com/bettergovph/civictech-ph/issues).
- **Talk with the community:** the BetterGov.ph [Discord](https://discord.gg/bettergovph) and [Facebook group](https://web.facebook.com/groups/bettergovph).

## Security

Please **don't** report security vulnerabilities in public issues. See [SECURITY.md](SECURITY.md) for how to report privately and what to expect.

## License

- **Code:** the source code is released under the [MIT License](LICENSE).
- **Content:** articles, images, and videos published on the site are licensed under [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/), unless otherwise noted.

Neither license covers:

- **Brand assets** in `branding/`, the CivicTech Journal and BetterGov.ph names and logos, and `.github/assets/`. These identify the project and can't be used to imply endorsement.
- **Third-party material** credited to someone else, such as photos or embeds from other sources. It stays under its owner's terms.
- **Directory entries** in `content/`, which describe third-party projects and organizations. Their names, logos, and linked resources belong to their respective owners.

## Acknowledgments

- The [BetterGov.ph](https://bettergov.ph/) volunteers, reporters, and maintainers who build and run CivicTech Journal.
- [OpenBayan](https://github.com/bettergovph/openbayan.org), the community catalog the directory's original entries were migrated from.
- Every project maintainer and civil society organization listed in the directory.
- [DM Sans](https://fonts.google.com/specimen/DM+Sans), licensed under the SIL Open Font License.
- The open-source tools and services this project runs on: React, Vite, TypeScript, Cloudflare, Clerk, Resend, and jsDelivr.

---

<div align="center">
  <a href="https://bettergov.ph/">
    <img src=".github/assets/bettergovph-logo-readme.svg" alt="BetterGov.PH" width="220" />
  </a>
  <p><strong><a href="https://civictech.ph/">CivicTech Journal</a> by <a href="https://bettergov.ph/">BetterGov.ph</a></strong></p>
</div>
