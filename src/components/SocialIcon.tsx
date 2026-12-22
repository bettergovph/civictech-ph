import type { SocialId } from '../brand';

/** Monoline brand glyphs on a 24px grid, drawn to match the site's other stroke icons. */
export function SocialIcon({ id }: { id: SocialId }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {id === 'instagram' && (
        <>
          <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <path d="M17.5 6.5h.01" />
        </>
      )}
      {id === 'tiktok' && (
        <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5" />
      )}
      {id === 'youtube' && (
        <>
          <rect x="2" y="5" width="20" height="14" rx="4" ry="4" />
          <polygon points="10 9 16 12 10 15 10 9" fill="currentColor" stroke="none" />
        </>
      )}
      {id === 'facebook' && (
        <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
      )}
      {id === 'twitter' && (
        <>
          <path d="M4 4l16 16" />
          <path d="M20 4L4 20" />
        </>
      )}
    </svg>
  );
}
