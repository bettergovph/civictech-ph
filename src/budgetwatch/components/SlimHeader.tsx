import { BRAND, logoWidthFor } from '../../brand';

const LOGO_HEIGHT = 42;

/** The site's header without its menus, search and sign-in, which this page does not load. */
export function SlimHeader({ motion = false }: { motion?: boolean }) {
  return (
    <header className="bw-header" aria-label="Site">
      <a href="#main-content" className="skip-link">Skip to main content</a>
      <div className="bw-header-inner">
        <a href="/" className="site-brand-link">
          <img
            src={BRAND.logoOnDark}
            alt="CivicTech Journal, home"
            className="site-brand-logo"
            width={logoWidthFor(LOGO_HEIGHT)}
            height={LOGO_HEIGHT}
            decoding="async"
          />
        </a>
        <nav aria-label="Site">
          <ul className="bw-header-links">
            <li><a href="/">Home</a></li>
            <li><a href="/category">Articles</a></li>
          </ul>
        </nav>
        {/* The script shows it where something moves by itself. */}
        {motion && (
          <button type="button" className="bw-pause" hidden>
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path className="bw-pause-pause" d="M4 2.5h3v11H4zM9 2.5h3v11H9z" />
              <path className="bw-pause-play" d="M4 2l9.5 6L4 14z" />
            </svg>
            <span>Pause motion</span>
          </button>
        )}
      </div>
    </header>
  );
}
