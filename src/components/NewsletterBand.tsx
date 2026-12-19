import { Turnstile } from './Turnstile';
import { useUser } from '@clerk/react';
import { useState, type FormEvent } from 'react';
import { TRANSLATIONS, pickLang, type Lang } from '../data/i18n';

const ACCENT = '#0A44BD';
const HAS_CLERK = Boolean(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY);

interface NewsletterBandProps {
  lang: Lang;
  fullBleed?: boolean;
}

function NewsletterBandInner({
  lang,
  firstName,
  fullBleed = false,
}: NewsletterBandProps & { firstName?: string }) {
  const t = TRANSLATIONS[lang];
  const [turnstileToken, setTurnstileToken] = useState('');
  const [verificationReset, setVerificationReset] = useState(0);
  const [error, setError] = useState('');
  const [nlEmail, setNlEmail] = useState('');
  const [nlSubmitting, setNlSubmitting] = useState(false);
  const [nlSubscribed, setNlSubscribed] = useState<string | null>(null);

  const handleNlSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = nlEmail.trim();
    if (!clean) return;
    setError('');
    setNlSubmitting(true);
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: clean, lang, turnstileToken, firstName: firstName || undefined }),
      });
      const data = await res.json() as { ok?: boolean; error?: string };
      if (res.ok && data.ok) {
        setNlSubscribed(clean);
        return;
      }
      setError(data.error || 'Could not submit. Please try again.');
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setNlSubmitting(false);
      setVerificationReset(value => value + 1);
    }
  };

  return (
    <section
      id="newsletter"
      aria-labelledby="nl"
      className={fullBleed ? 'newsletter-band newsletter-band--bleed' : 'newsletter-band'}
      style={{
        margin: fullBleed ? '40px 0 0' : '40px 0',
        padding: '36px 24px',
        background: '#F4F6FA',
        border: fullBleed ? 'none' : '1px solid #E5E5E5',
        borderTop: `3px solid ${ACCENT}`,
        textAlign: 'center',
      }}
    >
      <h2
        id="nl"
        style={{
          margin: 0,
          fontFamily: 'var(--font-sans)',
          fontSize: 32,
          fontWeight: 600,
          lineHeight: 1.15,
        }}
      >
        {t.home.nlTitle}
      </h2>
      <p
        style={{
          margin: '10px auto 0',
          maxWidth: 520,
          fontSize: 16,
          lineHeight: 1.5,
          color: '#444',
        }}
      >
        {t.home.nlDesc}
      </p>
      {nlSubscribed ? (
        <div
          role="status"
          style={{
            margin: '20px auto 0',
            maxWidth: 520,
            padding: '14px 16px',
            background: '#fff',
            borderLeft: `3px solid ${ACCENT}`,
            textAlign: 'left',
            fontSize: 14,
            lineHeight: 1.5,
            color: '#1A1A1A',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <span>
            {pickLang(
              {
                en: `Check your inbox (${nlSubscribed}) to confirm if needed.`,
                fil: `Tingnan ang inbox (${nlSubscribed}) upang kumpirmahin kung kailangan.`,
                ceb: `Tan-awa ang imong inbox (${nlSubscribed}) aron makumpirma kon gikinahanglan.`,
                ilo: `Kitaen ti inbox-mo (${nlSubscribed}) tapno makumpirma no kasapulan.`,
              },
              lang
            )}
          </span>
          <button
            type="button"
            onClick={() => {
              setNlSubscribed(null);
              setNlEmail('');
            }}
            style={{
              border: 'none',
              background: 'transparent',
              color: ACCENT,
              fontWeight: 600,
              fontSize: 13,
              cursor: 'pointer',
              padding: 0,
            }}
          >
            {pickLang({ en: 'Change email', fil: 'Palitan ang email', ceb: 'Ilisi ang email', ilo: 'Sukatan ti email' }, lang)}
          </button>
        </div>
      ) : (
        <div>
        <form
          onSubmit={handleNlSubmit}
          className="newsletter-form"
          style={{
            margin: '20px auto 0',
            maxWidth: 520,
            display: 'flex',
            flexWrap: 'nowrap',
            gap: 8,
            textAlign: 'left',
          }}
        >
          <label
            htmlFor="nl-email"
            style={{
              position: 'absolute',
              width: 1,
              height: 1,
              overflow: 'hidden',
              clip: 'rect(0 0 0 0)',
            }}
          >
            {t.home.nlEmailLabel}
          </label>
          <input
            id="nl-email"
            type="email"
            required
            value={nlEmail}
            onChange={(e) => setNlEmail(e.target.value)}
            placeholder={t.home.nlPlaceholder}
            style={{
              flex: '1 1 0',
              minWidth: 0,
              minHeight: 48,
              padding: '0 16px',
              border: '1px solid #111',
              background: '#fff',
              font: '400 16px var(--font-sans)',
              boxSizing: 'border-box',
            }}
          />
          <button
            type="submit"
            disabled={nlSubmitting || !turnstileToken}
            className="newsletter-submit"
            style={{
              flex: 'none',
              minHeight: 48,
              padding: '0 24px',
              border: 0,
              background: ACCENT,
              color: '#fff',
              font: '600 15px var(--font-sans)',
              whiteSpace: 'nowrap',
              cursor: nlSubmitting ? 'wait' : 'pointer',
              opacity: nlSubmitting ? 0.7 : 1,
            }}
          >
            {nlSubmitting ? pickLang({ en: 'Saving…', fil: 'Sine-save…', ceb: 'Gina-save…', ilo: 'Ise-save…' }, lang) : t.home.nlSignUp}
          </button>
        </form>
        <Turnstile action="newsletter" onToken={setTurnstileToken} resetKey={verificationReset} />
        {error && <p role="alert">{error}</p>}
        </div>
      )}
    </section>
  );
}

function NewsletterBandWithClerk({ lang, fullBleed }: NewsletterBandProps) {
  const { user } = useUser();
  return (
    <NewsletterBandInner
      lang={lang}
      firstName={user?.firstName || undefined}
      fullBleed={fullBleed}
    />
  );
}

export function NewsletterBand({ lang, fullBleed }: NewsletterBandProps) {
  if (HAS_CLERK) {
    return <NewsletterBandWithClerk lang={lang} fullBleed={fullBleed} />;
  }
  return <NewsletterBandInner lang={lang} fullBleed={fullBleed} />;
}
