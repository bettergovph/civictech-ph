/**
 * Official CivicTech Journal brand assets and identity constants.
 *
 * The SVGs are imported straight from the repository-level `branding/` folder,
 * which is the single source of truth for the identity. Vite fingerprints them
 * at build time, so replacing a file in `branding/` updates the site on the next
 * build with correct cache-busting.
 *
 * The BetterGov.ph logo (`branding/bettergovph-logo.svg`, white artwork with the
 * wordmark outlined so it renders identically without the Inter font) is shown
 * in the footer's "A Project of" credit.
 *
 * Assets that need stable, well-known URLs (favicon, Apple touch icon, PWA
 * manifest icons, the unsubscribe page logo) live in `public/` and are generated
 * from `branding/civictech-journal_civictech-journal-*.png` — see README › Brand assets.
 */
import logoOnDark from '../branding/civictech-journal_civictech-journal-logo-dark-bacground.svg';
import logoOnLight from '../branding/civictech-journal_civictech-journal-logo-light-bacground.svg';
import parentLogo from '../branding/bettergovph-logo.svg';

/** Intrinsic proportions of the horizontal lockup (SVG viewBox 1391.36 × 349.59). */
const LOGO_RATIO = 1391.36 / 349.59;

const REPO_URL = 'https://github.com/bettergovph/civictech-ph';

export const BRAND = {
  /** Official publication name. "CivicTech" is always one word. */
  name: 'CivicTech Journal',
  parent: 'BetterGov.ph',
  parentUrl: 'https://bettergov.ph/',
  /** White BetterGov.ph lockup for the brand-blue footer (viewBox 1200 × 300). */
  parentLogo,
  /** Canonical production origin (no trailing slash). */
  siteUrl: 'https://civictech.ph',
  repoUrl: REPO_URL,
  logoOnLight,
  logoOnDark,
} as const;

/** CivicTech Journal social profiles, in the order the footer shows them. */
export const SOCIAL_LINKS = [
  { id: 'instagram', label: 'Instagram', url: 'https://www.instagram.com/civictechjournal/' },
  { id: 'tiktok', label: 'TikTok', url: 'https://www.tiktok.com/@civictechjournal' },
  { id: 'youtube', label: 'YouTube', url: 'https://www.youtube.com/@CivictechJournal' },
  { id: 'facebook', label: 'Facebook', url: 'https://www.facebook.com/profile.php?id=61597893811571' },
  { id: 'twitter', label: 'X (Twitter)', url: 'https://x.com/civictechph' },
] as const;

export type SocialId = (typeof SOCIAL_LINKS)[number]['id'];

/** Licenses named in the footer: MIT for source code, CC BY 4.0 for published content. */
export const LICENSES = {
  code: { label: 'MIT', url: `${REPO_URL}/blob/main/LICENSE` },
  content: { label: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
} as const;

/** Width that preserves the lockup's aspect ratio for a given rendered height. */
export function logoWidthFor(height: number): number {
  return Math.round(height * LOGO_RATIO);
}
