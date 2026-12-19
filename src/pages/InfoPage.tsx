import type { MouseEvent } from 'react';
import { Footer } from '../components/Footer';
import { SiteHeader } from '../components/SiteHeader';
import { type CategorySlug } from '../data/articles';
import { pickLang, type Lang } from '../data/i18n';
import { INFO_PAGES, type InfoPageSlug } from '../data/infoPages';

const ACCENT = '#0A44BD';

interface InfoPageProps {
  slug: InfoPageSlug;
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  onBackHome: () => void;
  onOpenCivicTools: () => void;
  onOpenSubmit: (hash?: string) => void;
  onOpenCategory: (slug: CategorySlug) => void;
  onOpenInfo: (slug: InfoPageSlug) => void;
}

export function InfoPage({
  slug,
  lang,
  onLangChange,
  onBackHome,
  onOpenCivicTools,
  onOpenSubmit,
  onOpenCategory,
  onOpenInfo,
}: InfoPageProps) {
  const page = INFO_PAGES[slug];

  const handleCta = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    if (!page.cta) return;
    if (page.cta.route === 'civictools') onOpenCivicTools();
    else if (page.cta.route === 'contact') {
      window.history.pushState(null, '', '/contact');
      window.dispatchEvent(new PopStateEvent('popstate'));
      window.scrollTo({ top: 0 });
    } else if (page.cta.route === 'submit') {
      const hashIdx = page.cta.href.indexOf('#');
      onOpenSubmit(hashIdx >= 0 ? page.cta.href.slice(hashIdx) : undefined);
    } else onBackHome();
  };

  return (
    <div style={{ fontFamily: 'var(--font-sans)', color: '#111', background: '#fff' }}>
      <SiteHeader
        lang={lang}
        onLangChange={onLangChange}
        onBackHome={onBackHome}
        onOpenCategory={onOpenCategory}
        onOpenCivicTools={onOpenCivicTools}
      />

      <main id="main-content"
        className="info-main"
        style={{
          width: '100%',
          maxWidth: 1380,
          margin: '0 auto',
          padding: '40px 24px 72px',
          boxSizing: 'border-box',
        }}
      >
        <div className="category-desk-band" style={{ textAlign: 'center' }}>
          <p
            style={{
              margin: '0 0 8px',
              fontSize: 12,
              fontWeight: 700,
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              color: ACCENT,
            }}
          >
            {pickLang(page.kicker, lang)}
          </p>
          <h1
            className="info-title"
            style={{
              margin: 0,
              fontFamily: 'var(--font-sans)',
              fontWeight: 600,
              fontSize: 35,
              lineHeight: 1.1,
              letterSpacing: '-0.02em',
            }}
          >
            {pickLang(page.title, lang)}
          </h1>
          <p
            className="info-deck"
            style={{
              margin: '12px auto 0',
              maxWidth: 720,
              fontSize: 16,
              lineHeight: 1.55,
              color: '#444',
            }}
          >
            {pickLang(page.deck, lang)}
          </p>
        </div>

        <div
          className="info-body"
          style={{
            marginTop: 28,
            fontSize: 16,
            lineHeight: 1.65,
            color: '#222',
          }}
        >
          {page.sections.map((section) => (
            <section key={section.heading.en} style={{ marginBottom: 28 }}>
              <h2
                style={{
                  margin: '0 0 10px',
                  fontFamily: 'var(--font-sans)',
                  fontSize: 19,
                  lineHeight: 1.25,
                  fontWeight: 600,
                  color: '#111',
                }}
              >
                {pickLang(section.heading, lang)}
              </h2>
              {pickLang(section.paragraphs, lang).map((p, i) => (
                <p key={i} style={{ margin: '0 0 12px' }}>
                  {p}
                </p>
              ))}
            </section>
          ))}
        </div>

        {page.cta && (
          <div style={{ marginTop: 32, paddingTop: 24, borderTop: '1px solid #E5E5E5' }}>
            <a
              href={page.cta.href}
              onClick={handleCta}
              className="info-cta"
              style={{
                background: ACCENT,
                color: '#fff',
                padding: '0 20px',
                minHeight: 44,
                display: 'inline-flex',
                alignItems: 'center',
                fontWeight: 600,
                fontSize: 14,
              }}
            >
              {pickLang(page.cta.label, lang)}
            </a>
          </div>
        )}
      </main>

      <Footer
        lang={lang}
        onBackHome={onBackHome}
        onOpenCivicTools={onOpenCivicTools}
        onOpenSubmit={onOpenSubmit}
        onOpenInfo={onOpenInfo}
      />
    </div>
  );
}
