import { Turnstile } from '../components/Turnstile';
import { useUser } from '@clerk/react';
import { useState, type FormEvent } from 'react';
import { Footer } from '../components/Footer';
import { SiteHeader } from '../components/SiteHeader';
import type { CategorySlug } from '../data/articles';
import { TRANSLATIONS, pickLang, type Lang } from '../data/i18n';
import type { InfoPageSlug } from '../data/infoPages';

const ACCENT = '#0A44BD';
const HAS_CLERK = Boolean(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY);

interface NewsletterPageProps {
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  onBackHome: () => void;
  onOpenCivicTools: () => void;
  onOpenSubmit: (hash?: string) => void;
  onOpenCategory: (slug: CategorySlug) => void;
  onOpenInfo: (slug: InfoPageSlug) => void;
}

function NewsletterSignupCard({ lang, firstName }: { lang: Lang; firstName?: string }) {
  const t = TRANSLATIONS[lang];
  const isEn = lang !== 'fil';
  const [turnstileToken, setTurnstileToken] = useState('');
  const [verificationReset, setVerificationReset] = useState(0);
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [subscribedEmail, setSubscribedEmail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = email.trim();
    if (!clean) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: clean, lang, turnstileToken, firstName: firstName || undefined }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || pickLang({ en: 'Could not submit. Please try again.', fil: 'Hindi naisumite. Pakisubukang muli.', ceb: 'Wala masumiter. Palihug sulayi pag-usab.', ilo: 'Saan a naisumite. Pangngaasi ta padasen manen.' }, lang));
        return;
      }
      setSubscribedEmail(clean);
    } catch {
      setError(pickLang({ en: 'Network error. Please try again.', fil: 'May error sa koneksyon. Pakisubukang muli.', ceb: 'Naay error sa koneksyon. Palihug sulayi pag-usab.', ilo: 'Adda error iti koneksion. Pangngaasi ta padasen manen.' }, lang));
    } finally {
      setSubmitting(false);
      setVerificationReset(value => value + 1);
    }
  };

  return (
    <aside
      aria-labelledby="newsletter-signup-heading"
      className="newsletter-page-aside"
      style={{
        flex: '1 1 300px',
        minWidth: 0,
        background: '#F4F6FA',
        border: '1px solid #DDE3EE',
        borderTop: `3px solid ${ACCENT}`,
        padding: '28px 26px',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <p
        style={{
          margin: '0 0 8px',
          fontSize: 11,
          fontWeight: 700,
          letterSpacing: '0.14em',
          textTransform: 'uppercase',
          color: ACCENT,
        }}
      >
        {pickLang({ en: 'Free Weekly Dispatch', fil: 'Libreng Lingguhang Balita', ceb: 'Libreng Senemanang Balita', ilo: 'Libre a Linawas a Damag' }, lang)}
      </p>
      <h2
        id="newsletter-signup-heading"
        style={{
          margin: 0,
          fontFamily: 'var(--font-sans)',
          fontSize: 26,
          fontWeight: 600,
          lineHeight: 1.15,
        }}
      >
        {t.home.nlTitle}
      </h2>
      <p style={{ margin: '10px 0 0', fontSize: 15, lineHeight: 1.55, color: '#444' }}>
        {t.home.nlDesc}
      </p>

      {subscribedEmail ? (
        <div
          role="status"
          style={{
            marginTop: 20,
            padding: '14px 16px',
            background: '#fff',
            borderLeft: `3px solid ${ACCENT}`,
            fontSize: 14,
            lineHeight: 1.5,
            color: '#1A1A1A',
          }}
        >
          <p style={{ margin: 0, fontWeight: 600 }}>
            {pickLang(
              {
                en: `Check your inbox (${subscribedEmail}).`,
                fil: `Tingnan ang iyong inbox (${subscribedEmail}).`,
                ceb: `Tan-awa ang imong inbox (${subscribedEmail}).`,
                ilo: `Kitaen ti inbox-mo (${subscribedEmail}).`,
              },
              lang
            )}
          </p>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: '#555' }}>
            {pickLang(
              {
                en: 'If confirmation is needed, follow the link in your email to finish subscribing.',
                fil: 'Kung kailangan ng kumpirmasyon, sundan ang link sa iyong email upang makumpleto ang subscription.',
                ceb: 'Kon gikinahanglan ang kumpirmasyon, sunda ang link sa imong email aron mahuman ang pag-subscribe.',
                ilo: 'No kasapulan ti kumpirmasion, suroten ti link iti email-mo tapno malpas ti panag-subscribe.',
              },
              lang
            )}
          </p>
          <button
            type="button"
            onClick={() => {
              setSubscribedEmail(null);
              setEmail('');
            }}
            style={{
              marginTop: 10,
              border: 'none',
              background: 'transparent',
              padding: 0,
              color: ACCENT,
              fontWeight: 600,
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            {pickLang({ en: 'Subscribe another email', fil: 'Mag-subscribe ng ibang email', ceb: 'Mag-subscribe og lain nga email', ilo: 'Ag-subscribe iti sabali nga email' }, lang)}
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} style={{ marginTop: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <label
            htmlFor="newsletter-page-email"
            style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#333' }}
          >
            {isEn ? 'Email address' : 'Email address'}
          </label>
          <input
            id="newsletter-page-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t.home.nlPlaceholder}
            style={{
              width: '100%',
              minHeight: 46,
              padding: '0 14px',
              border: '1px solid #111',
              background: '#fff',
              fontFamily: 'inherit',
              fontSize: 15,
              boxSizing: 'border-box',
            }}
          />
          <Turnstile action="newsletter" onToken={setTurnstileToken} resetKey={verificationReset} />
          <button
            type="submit"
            disabled={submitting || !turnstileToken}
            style={{
              width: '100%',
              minHeight: 46,
              border: 'none',
              background: ACCENT,
              color: '#fff',
              fontFamily: 'inherit',
              fontSize: 15,
              fontWeight: 600,
              cursor: submitting ? 'wait' : 'pointer',
              opacity: submitting ? 0.75 : 1,
            }}
          >
            {submitting ? pickLang({ en: 'Subscribing…', fil: 'Sine-save…', ceb: 'Gina-save…', ilo: 'Ise-save…' }, lang) : t.home.nlSignUp}
          </button>
          {error && (
            <p role="alert" style={{ margin: 0, fontSize: 13, color: '#C62828' }}>
              {error}
            </p>
          )}
        </form>
      )}

      <div style={{ marginTop: 'auto', paddingTop: 24, borderTop: '1px solid #DDE3EE' }}>
        <p
          style={{
            margin: '0 0 10px',
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            color: '#555',
          }}
        >
          {pickLang({ en: 'What arrives every Friday', fil: 'Ano ang darating tuwing Biyernes', ceb: 'Unsa ang moabot matag Biyernes', ilo: 'Ania ti sumangpet tunggal Biernes' }, lang)}
        </p>
        <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 14, lineHeight: 1.5, color: '#333' }}>
          <li>
            {pickLang(
              {
                en: 'Open data releases, budget analyses, and procurement trackers',
                fil: 'Mga bagong open data, pagsusuri sa badyet, at procurement tracker',
                ceb: 'Bag-ong mga open data, pagtuki sa badyet, ug procurement tracker',
                ilo: 'Dagiti baro nga open data, panagsukimat iti badyet, ken procurement tracker',
              },
              lang
            )}
          </li>
          <li>
            {pickLang(
              {
                en: 'Dispatches on Philippine digital government & public services',
                fil: 'Mga ulat tungkol sa digital na pamahalaan at serbisyong publiko',
                ceb: 'Mga taho bahin sa digital nga pangagamhanan ug serbisyong publiko',
                ilo: 'Dagiti damag maipapan iti digital a gobierno ken publiko a serbisio',
              },
              lang
            )}
          </li>
          <li>
            {pickLang(
              {
                en: 'Community spotlights, civic tech tools, fellowships, and events',
                fil: 'Mga tampok na builder, civic tech tool, fellowship, at event',
                ceb: 'Mga tampok nga builder, civic tech tool, fellowship, ug hitabo',
                ilo: 'Dagiti tampok a builder, civic tech tool, fellowship, ken pasamak',
              },
              lang
            )}
          </li>
        </ul>
      </div>
    </aside>
  );
}

function NewsletterSignupWithClerk({ lang }: { lang: Lang }) {
  const { user } = useUser();
  return <NewsletterSignupCard lang={lang} firstName={user?.firstName || undefined} />;
}

export function NewsletterPage({
  lang,
  onLangChange,
  onBackHome,
  onOpenCivicTools,
  onOpenSubmit,
  onOpenCategory,
  onOpenInfo,
}: NewsletterPageProps) {
  const isEn = lang !== 'fil';

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        fontFamily: 'var(--font-sans)',
        color: '#111',
        background: '#fff',
      }}
    >
      <SiteHeader
        lang={lang}
        onLangChange={onLangChange}
        onBackHome={onBackHome}
        onOpenCategory={onOpenCategory}
        onOpenCivicTools={onOpenCivicTools}
      />

      <main
        id="main-content"
        className="newsletter-page-main"
        style={{
          flex: '1 0 auto',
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
            {pickLang({ en: 'CivicTech Journal · By BetterGov.ph', fil: 'CivicTech Journal · Ng BetterGov.ph', ceb: 'CivicTech Journal · Sa BetterGov.ph', ilo: 'CivicTech Journal · Babaen ti BetterGov.ph' }, lang)}
          </p>
          <h1
            className="newsletter-page-title"
            style={{
              margin: 0,
              fontFamily: 'var(--font-sans)',
              fontSize: 35,
              fontWeight: 600,
              lineHeight: 1.12,
            }}
          >
            {pickLang({ en: 'Newsletter & About CivicTech Journal', fil: 'Newsletter at Tungkol sa CivicTech Journal', ceb: 'Newsletter ug Mahitungod sa CivicTech Journal', ilo: 'Newsletter ken Maipapan iti CivicTech Journal' }, lang)}
          </h1>
          <p style={{ margin: '12px auto 0', maxWidth: 720, fontSize: 17, lineHeight: 1.55, color: '#444' }}>
            {isEn
              ? 'Independent reporting, open data briefings, and community updates from the BetterGov.ph volunteer newsroom—delivered free every Friday.'
              : 'Malayang pag-uulat, mga briefing sa open data, at balita mula sa boluntaryong newsroom ng BetterGov.ph—libre tuwing Biyernes.'}
          </p>
        </div>

        <div className="newsletter-page-grid" style={{ display: 'flex', flexWrap: 'wrap', gap: 48, alignItems: 'stretch' }}>
          {/* About, Mission & Vision */}
          <div style={{ flex: '1.35 1 300px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 28 }}>
            <section style={{ borderBottom: '1px solid #E5E5E5', paddingBottom: 24 }}>
              <h2
                style={{
                  margin: '0 0 10px',
                  fontSize: 12,
                  fontWeight: 700,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  color: ACCENT,
                }}
              >
                {pickLang({ en: 'About CivicTech Journal', fil: 'Tungkol sa CivicTech Journal', ceb: 'Mahitungod sa CivicTech Journal', ilo: 'Maipapan iti CivicTech Journal' }, lang)}
              </h2>
              <p style={{ margin: 0, fontSize: 16, lineHeight: 1.65, color: '#333' }}>
                {pickLang(
                  {
                    en: 'CivicTech Journal is an independent public-interest newsroom and open directory run by BetterGov.ph volunteers. We document how engineers, researchers, journalists, and civil society groups across the Philippines build digital tools that make government data and public services easier for everyone to use.',
                    fil: 'Ang CivicTech Journal ay isang malayang newsroom at bukas na direktoryo na pinapatakbo ng mga boluntaryo ng BetterGov.ph. Idinodokumento namin kung paano gumagawa ang mga engineer, mananaliksik, mamamahayag, at civil society group ng mga digital tool para gawing mas malinaw at madaling gamitin ang pampublikong datos at serbisyo.',
                    ceb: 'Ang CivicTech Journal usa ka independenteng newsroom ug bukas nga direktoryo nga gidumala sa mga boluntaryo sa BetterGov.ph. Gidokumento namo kon giunsa sa mga engineer, tigdukiduki, tigbalita, ug civil society group sa Pilipinas ang paghimo og mga digital tool aron mas sayon gamiton ang pampublikong datos ug serbisyo.',
                    ilo: 'Ti CivicTech Journal ket maysa nga independiente a newsroom ken nalukatan a direktorio nga imatonan dagiti boluntario ti BetterGov.ph. Dokdokumentuenmi no kasano nga aramiden dagiti engineer, agsuksukisok, agiwarwarnak, ken civil society group dagiti digital tool tapno nalaklaka a maawatan ken mausar ti publiko a datos ken serbisio.',
                  },
                  lang
                )}
              </p>
            </section>

            <section style={{ borderBottom: '1px solid #E5E5E5', paddingBottom: 24 }}>
              <h2
                style={{
                  margin: '0 0 10px',
                  fontSize: 12,
                  fontWeight: 700,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  color: ACCENT,
                }}
              >
                {pickLang({ en: 'Our Mission', fil: 'Aming Misyon', ceb: 'Atong Misyon', ilo: 'Ti Misionmi' }, lang)}
              </h2>
              <p style={{ margin: 0, fontSize: 16, lineHeight: 1.65, color: '#333' }}>
                {pickLang(
                  {
                    en: 'To make Philippine governance, public budgets, and digital public services transparent, understandable, and actionable—connecting citizens and builders with open datasets, practical field guides, and independent reporting.',
                    fil: 'Gawing malinaw, madaling maunawaan, at kapaki-pakinabang ang pamamahala, pampublikong badyet, at mga serbisyong digital sa Pilipinas—sa pamamagitan ng pag-uugnay ng mga mamamayan at builder sa open data, praktikal na gabay, at malayang pag-uulat.',
                    ceb: 'Himuong klaro, sayon sabton, ug magamit ang pangagamhanan, pampublikong badyet, ug digital nga serbisyo sa Pilipinas—pinaagi sa pagdugtong sa mga lungsoranon ug builder sa open data, praktikal nga giya, ug independenteng pagtaho.',
                    ilo: 'Pagbalinen a nalawag, nalaka a maawatan, ken makatulong ti panagturay, publiko a badyet, ken digital a serbisio idiay Pilipinas—babaen ti panangikonekta kadagiti umili ken builder iti open data, praktikal a giya, ken independiente a panagipadamag.',
                  },
                  lang
                )}
              </p>
            </section>

            <section>
              <h2
                style={{
                  margin: '0 0 10px',
                  fontSize: 12,
                  fontWeight: 700,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  color: ACCENT,
                }}
              >
                {pickLang({ en: 'Our Vision', fil: 'Aming Bisyon', ceb: 'Atong Panan-awon', ilo: 'Ti Sirmata mi' }, lang)}
              </h2>
              <p style={{ margin: 0, fontSize: 16, lineHeight: 1.65, color: '#333' }}>
                {pickLang(
                  {
                    en: 'A Philippines where public institutions are open by default, government websites and services work reliably for every Filipino, and communities everywhere have the data and tools to participate in democracy.',
                    fil: 'Isang Pilipinas kung saan bukas ang mga pampublikong institusyon, maaasahan ang mga serbisyo at website ng gobyerno para sa bawat Pilipino, at may sapat na datos at kasangkapan ang bawat komunidad upang makilahok sa demokrasya.',
                    ceb: 'Usa ka Pilipinas diin bukas ang mga pampublikong institusyon, kasaligan ang mga website ug serbisyo sa gobyerno alang sa matag Pilipino, ug adunay datos ug himan ang matag komunidad aron makaapil sa demokrasya.',
                    ilo: 'Maysa a Pilipinas a nalukatan dagiti publiko nga institusion, mapagtalkan dagiti website ken serbisio ti gobierno para iti tunggal Pilipino, ken addaan iti datos ken ramit ti tunggal komunidad tapno makipaset iti demokrasia.',
                  },
                  lang
                )}
              </p>
            </section>
          </div>

          {HAS_CLERK ? (
            <NewsletterSignupWithClerk lang={lang} />
          ) : (
            <NewsletterSignupCard lang={lang} />
          )}
        </div>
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
