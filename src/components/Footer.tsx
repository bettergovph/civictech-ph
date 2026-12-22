import type { MouseEvent, ReactNode } from 'react';
import { BRAND, LICENSES, SOCIAL_LINKS, logoWidthFor } from '../brand';
import { SocialIcon } from './SocialIcon';
import { TRANSLATIONS, pickLang, type Lang } from '../data/i18n';
import type { InfoPageSlug } from '../data/infoPages';

interface FooterProps {
  lang: Lang;
  onBackHome: () => void;
  onOpenCivicTools: () => void;
  onOpenSubmit: (hash?: string) => void;
  onOpenInfo: (slug: InfoPageSlug) => void;
}

const FOOTER_LOGO_HEIGHT = 48;
/** BetterGov.ph artwork is 1200 × 300; CSS sets the rendered height (36px, 32px on mobile). */
const PARENT_LOGO_HEIGHT = 36;
const PARENT_LOGO_WIDTH = PARENT_LOGO_HEIGHT * 4;

function ExternalLink({
  href,
  lang,
  children,
}: {
  href: string;
  lang: Lang;
  children: ReactNode;
}) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="site-footer-external">
      {children}
      <svg
        width="11"
        height="11"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M7 17 17 7" />
        <path d="M8 7h9v9" />
      </svg>
      <span className="sr-only">
        {pickLang({ en: ' (opens in a new tab)', fil: ' (magbubukas sa bagong tab)', ceb: ' (moabli sa bag-ong tab)', ilo: ' (aglukat iti baro a tab)' }, lang)}
      </span>
    </a>
  );
}

function LicenseLink({ label, url, lang }: { label: string; url: string; lang: Lang }) {
  return (
    <a href={url} target="_blank" rel="license noreferrer" className="site-footer-license">
      {label}
      <span className="sr-only">
        {pickLang({ en: ' (opens in a new tab)', fil: ' (magbubukas sa bagong tab)', ceb: ' (moabli sa bag-ong tab)', ilo: ' (aglukat iti baro a tab)' }, lang)}
      </span>
    </a>
  );
}

export function Footer({
  lang,
  onBackHome,
  onOpenCivicTools,
  onOpenSubmit,
  onOpenInfo,
}: FooterProps) {
  const t = TRANSLATIONS[lang];

  const handleBackHome = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    onBackHome();
  };

  const handleOpenCivicTools = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    onOpenCivicTools();
  };

  const handleOpenSubmit =
    (hash?: string) => (e: MouseEvent<HTMLAnchorElement>) => {
      e.preventDefault();
      onOpenSubmit(hash);
    };

  const handleOpenInfo =
    (slug: InfoPageSlug) => (e: MouseEvent<HTMLAnchorElement>) => {
      e.preventDefault();
      onOpenInfo(slug);
    };

  const handleOpenContact = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    window.history.pushState(null, '', '/contact');
    window.dispatchEvent(new PopStateEvent('popstate'));
    window.scrollTo({ top: 0 });
  };

  return (
    <footer className="site-footer">
      <div className="footer-main-inner">
        <div className="footer-brand">
          <a href="/" onClick={handleBackHome} className="site-footer-logo-link">
            <img
              src={BRAND.logoOnDark}
              alt={BRAND.name}
              width={logoWidthFor(FOOTER_LOGO_HEIGHT)}
              height={FOOTER_LOGO_HEIGHT}
              loading="lazy"
              decoding="async"
              className="site-footer-logo"
            />
          </a>
          <p className="site-footer-desc">{t.footer.desc}</p>
          <ul className="footer-social" aria-label={t.footer.social}>
            {SOCIAL_LINKS.map(({ id, label, url }) => (
              <li key={id}>
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="footer-social-link"
                  aria-label={`${BRAND.name} ${t.footer.socialOn} ${label} ${
                    pickLang({ en: '(opens in a new tab)', fil: '(magbubukas sa bagong tab)', ceb: '(moabli sa bag-ong tab)', ilo: '(aglukat iti baro a tab)' }, lang)
                  }`}
                  title={label}
                >
                  <SocialIcon id={id} />
                </a>
              </li>
            ))}
          </ul>
        </div>

        <nav
          className="footer-links"
          aria-label={pickLang({ en: 'Footer', fil: 'Footer na nabigasyon', ceb: 'Nabigasyon sa footer', ilo: 'Nabigasion iti footer' }, lang)}
        >
          <div className="site-footer-col">
            <h2 className="site-footer-heading">{t.footer.directory}</h2>
            <ul>
              <li>
                <a href="/civictools" onClick={handleOpenCivicTools}>
                  {t.footer.civicTools}
                </a>
              </li>
              <li>
                <a href="/civictools/submit" onClick={handleOpenSubmit()}>
                  {t.footer.submitEntry}
                </a>
              </li>
              <li>
                <a href="/civictools/submit#update" onClick={handleOpenSubmit('#update')}>
                  {t.footer.postUpdate}
                </a>
              </li>
            </ul>
          </div>

          <div className="site-footer-col">
            <h2 className="site-footer-heading">{t.footer.about}</h2>
            <ul>
              <li>
                <ExternalLink href="https://about.bettergov.ph" lang={lang}>
                  {t.footer.aboutBetterGov}
                </ExternalLink>
              </li>
              <li>
                <a href="/mission" onClick={handleOpenInfo('mission')}>
                  {t.footer.ourMission}
                </a>
              </li>
              <li>
                <a href="/editorial-standards" onClick={handleOpenInfo('editorial-standards')}>
                  {t.footer.editorialStandards}
                </a>
              </li>
              <li>
                <a href="/corrections" onClick={handleOpenInfo('corrections')}>
                  {t.footer.corrections}
                </a>
              </li>
            </ul>
          </div>

          <div className="site-footer-col">
            <h2 className="site-footer-heading">{t.footer.getInvolved}</h2>
            <ul>
              <li>
                <a href="/volunteer" onClick={handleOpenInfo('volunteer')}>
                  {t.footer.volunteer}
                </a>
              </li>
              <li>
                <ExternalLink href="https://www.facebook.com/groups/bettergovph" lang={lang}>
                  {t.footer.facebookGroup}
                </ExternalLink>
              </li>
              <li>
                <a href="/contact" onClick={handleOpenContact}>
                  {t.footer.contact}
                </a>
              </li>
            </ul>
          </div>

          <div className="site-footer-col">
            <h2 className="site-footer-heading">{t.footer.source}</h2>
            <ul>
              <li>
                <ExternalLink href={BRAND.repoUrl} lang={lang}>
                  {t.footer.github}
                </ExternalLink>
              </li>
              <li>
                <ExternalLink href="https://discord.gg/bettergovph" lang={lang}>
                  {t.footer.discord}
                </ExternalLink>
              </li>
              <li>
                <ExternalLink href={`${BRAND.repoUrl}/issues`} lang={lang}>
                  {t.footer.reportProblem}
                </ExternalLink>
              </li>
            </ul>
          </div>
        </nav>
      </div>

      <div className="site-footer-legal">
        <div className="footer-legal-inner">
          <p className="site-footer-copyright">
            <span className="site-footer-copyright-part">
              © 2026 {BRAND.name}.
            </span>{' '}
            <span className="site-footer-copyright-part">
              {t.footer.codeLicense}: <LicenseLink {...LICENSES.code} lang={lang} />.
            </span>
          </p>
          <div className="footer-legal-end">
            <nav
              className="footer-legal-links"
              aria-label={pickLang({ en: 'Legal links', fil: 'Mga legal na link', ceb: 'Mga legal nga link', ilo: 'Dagiti legal a link' }, lang)}
            >
              <a href="/privacy" onClick={handleOpenInfo('privacy')}>
                {t.footer.privacyPolicy}
              </a>
              <a href="/terms" onClick={handleOpenInfo('terms')}>
                {t.footer.termsOfUse}
              </a>
            </nav>
            <p className="footer-parent">
              <span className="footer-parent-label">{t.footer.projectOf}</span>
              <a
                href={BRAND.parentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="footer-parent-link"
              >
                <img
                  src={BRAND.parentLogo}
                  alt={BRAND.parent}
                  width={PARENT_LOGO_WIDTH}
                  height={PARENT_LOGO_HEIGHT}
                  loading="lazy"
                  decoding="async"
                  className="footer-parent-logo"
                />
                <span className="sr-only">
                  {pickLang({ en: ' (opens in a new tab)', fil: ' (magbubukas sa bagong tab)', ceb: ' (moabli sa bag-ong tab)', ilo: ' (aglukat iti baro a tab)' }, lang)}
                </span>
              </a>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
