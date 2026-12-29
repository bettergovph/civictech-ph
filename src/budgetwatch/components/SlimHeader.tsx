import { BRAND, logoWidthFor } from '../../brand';

const LOGO_HEIGHT = 42;

/** The site's header without its menus, search and sign-in, which this page does not load. */
export function SlimHeader() {
  return (
    <header className="bw-header" aria-label="Site">
      <a href="#main-content" className="skip-link">Skip to main content</a>
      <div className="bw-header-inner">
        <a href="/" className="site-brand-link">
          <img
            src={BRAND.logoOnLight}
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
      </div>
    </header>
  );
}
