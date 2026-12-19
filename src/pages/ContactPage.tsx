import { useState, type FormEvent } from 'react';
import { Footer } from '../components/Footer';
import { FormHoneypot, useFormGuard } from '../components/FormHoneypot';
import { SiteHeader } from '../components/SiteHeader';
import type { CategorySlug } from '../data/articles';
import { pickLang, type Lang } from '../data/i18n';
import type { InfoPageSlug } from '../data/infoPages';

const ACCENT = '#0A44BD';

interface ContactPageProps {
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  onBackHome: () => void;
  onOpenCivicTools: () => void;
  onOpenSubmit: (hash?: string) => void;
  onOpenCategory: (slug: CategorySlug) => void;
  onOpenInfo: (slug: InfoPageSlug) => void;
}

export function ContactPage({
  lang,
  onLangChange,
  onBackHome,
  onOpenCivicTools,
  onOpenSubmit,
  onOpenCategory,
  onOpenInfo,
}: ContactPageProps) {
  const isEn = lang !== 'fil';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('News Tip');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { website, setWebsite, guardFields } = useFormGuard();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSending(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, topic, message, ...guardFields() }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || (isEn ? 'Could not send message.' : 'Hindi maipadala ang mensahe.'));
        return;
      }
      setSent(true);
      setName('');
      setEmail('');
      setMessage('');
    } catch {
      setError(isEn ? 'Network error sending message.' : 'May error sa pagpapadala.');
    } finally {
      setSending(false);
    }
  };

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
          width: '100%',
          maxWidth: 1380,
          margin: '0 auto',
          padding: '40px 24px 72px',
          flex: '1 0 auto',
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
            {pickLang({ en: 'Newsroom & Tip Line', fil: 'Patnugutan at Tip Line', ceb: 'Newsroom ug Tip Line', ilo: 'Newsroom ken Tip Line' }, lang)}
          </p>
          <h1
            className="newsletter-page-title"
            style={{
              margin: 0,
              fontFamily: 'var(--font-sans)',
              fontSize: 35,
              fontWeight: 600,
              lineHeight: 1.1,
            }}
          >
            {pickLang({ en: 'Contact CivicTech Journal', fil: 'Makipag-ugnayan sa CivicTech Journal', ceb: 'Kontaka ang CivicTech Journal', ilo: 'Kontaken ti CivicTech Journal' }, lang)}
          </h1>
          <p style={{ margin: '12px auto 0', maxWidth: 720, fontSize: 16, lineHeight: 1.55, color: '#444' }}>
            {pickLang(
              {
                en: 'Send a story tip, request a correction, suggest a civic tech project, or connect directly with the BetterGov.ph community.',
                fil: 'Magpadala ng tip sa balita, humiling ng pagwawasto, magmungkahi ng proyektong civic tech, o makipag-ugnayan sa komunidad ng BetterGov.ph.',
                ceb: 'Pagpadala og tip sa balita, pangayo og pagtul-id, pag-suggest og proyektong civic tech, o pakig-uban direkta sa komunidad sa BetterGov.ph.',
                ilo: 'Agipatulod iti tip ti damag, agkiddaw iti panagkorehir, agisingasing iti proyekto ti civic tech, wenno makiuman iti komunidad ti BetterGov.ph.',
              },
              lang
            )}
          </p>
        </div>

        <div className="newsletter-page-grid" style={{ display: 'flex', flexWrap: 'wrap', gap: 48, alignItems: 'stretch' }}>
          <div style={{ flex: '1.35 1 300px', minWidth: 0, display: 'flex', flexDirection: 'column' }}>
            {sent ? (
              <div
                role="status"
                style={{
                  padding: 24,
                  background: '#F4F6FA',
                  border: '1px solid #D9E2F2',
                  borderLeft: `4px solid ${ACCENT}`,
                }}
              >
                <h2 style={{ margin: '0 0 8px', fontFamily: 'var(--font-sans)', fontSize: 21 }}>
                  {pickLang({ en: 'Message received', fil: 'Natanggap ang mensahe', ceb: 'Nadawat ang mensahe', ilo: 'Naawat ti mensahe' }, lang)}
                </h2>
                <p style={{ margin: '0 0 16px', fontSize: 15, lineHeight: 1.55, color: '#333' }}>
                  {pickLang(
                    {
                      en: 'Thank you for reaching out. Our editorial team will review your message shortly.',
                      fil: 'Salamat sa pakikipag-ugnayan. Susuriin ng aming patnugutan ang iyong mensahe.',
                      ceb: 'Salamat sa pagkontak kanamo. Susihon sa among editorial team ang imong mensahe sa dili madugay.',
                      ilo: 'Agyaman iti panagkontakmo. Kitaen ti editorial team-mi ti mensahem iti mabiit.',
                    },
                    lang
                  )}
                </p>
                <button
                  type="button"
                  onClick={onBackHome}
                  style={{
                    minHeight: 40,
                    padding: '0 18px',
                    border: 'none',
                    background: ACCENT,
                    color: '#fff',
                    fontFamily: 'inherit',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {pickLang({ en: 'Back to Home', fil: 'Bumalik sa Home', ceb: 'Balik sa Balay', ilo: 'Agsubli iti Home' }, lang)}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 16 }}>
                <FormHoneypot id="contact-website" value={website} onChange={setWebsite} />
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: 16 }}>
                  <div>
                    <label htmlFor="contact-name" style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                      {pickLang({ en: 'Your Name *', fil: 'Pangalan *', ceb: 'Imong Ngalan *', ilo: 'Naganmo *' }, lang)}
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      style={{ width: '100%', padding: '10px 12px', border: '1px solid #D4D4D4', fontFamily: 'inherit', fontSize: 14, boxSizing: 'border-box' }}
                    />
                  </div>
                  <div>
                    <label htmlFor="contact-email" style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                      {isEn ? 'Email Address *' : 'Email Address *'}
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      style={{ width: '100%', padding: '10px 12px', border: '1px solid #D4D4D4', fontFamily: 'inherit', fontSize: 14, boxSizing: 'border-box' }}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="contact-topic" style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                    {pickLang({ en: 'Topic', fil: 'Paksa', ceb: 'Hilisgutan', ilo: 'Topiko' }, lang)}
                  </label>
                  <select
                    id="contact-topic"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    style={{ width: '100%', padding: '10px 12px', border: '1px solid #D4D4D4', background: '#fff', fontFamily: 'inherit', fontSize: 14, boxSizing: 'border-box' }}
                  >
                    <option value="News Tip">{pickLang({ en: 'News Tip / Story Pitch', fil: 'Tip sa Balita', ceb: 'Tip sa Balita / Sugyot nga Estorya', ilo: 'Tip ti Damag / Singasing' }, lang)}</option>
                    <option value="Directory / CSO">{pickLang({ en: 'Directory / CSO Update', fil: 'Update sa Direktoryo / CSO', ceb: 'Update sa Direktoryo / CSO', ilo: 'Update iti Direktorio / CSO' }, lang)}</option>
                    <option value="Corrections">{pickLang({ en: 'Correction Request', fil: 'Hiling na Pagwawasto', ceb: 'Hangyo sa Pagtul-id', ilo: 'Kiddaw ti Panagkorehir' }, lang)}</option>
                    <option value="General Inquiry">{pickLang({ en: 'General Inquiry / Partnership', fil: 'Pangkalahatang Tanong', ceb: 'Kinatibuk-ang Pangutana / Pakigtambayayong', ilo: 'Sapuanan a Saludsod / Pannakitinnulong' }, lang)}</option>
                  </select>
                </div>

                <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                  <label htmlFor="contact-message" style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                    {pickLang({ en: 'Message *', fil: 'Mensahe *', ceb: 'Mensahe *', ilo: 'Mensahe *' }, lang)}
                  </label>
                  <textarea
                    id="contact-message"
                    required
                    rows={6}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={pickLang({ en: 'Share details, links, or questions…', fil: 'Ilagay ang detalye o katanungan…', ceb: 'Ipaambit ang mga detalye, link, o pangutana…', ilo: 'Ibingay dagiti detalye, link, wenno saludsod…' }, lang)}
                    style={{ width: '100%', flex: 1, minHeight: 160, padding: '10px 12px', border: '1px solid #D4D4D4', fontFamily: 'inherit', fontSize: 14, resize: 'vertical', boxSizing: 'border-box' }}
                  />
                </div>

                {error && (
                  <p role="alert" style={{ margin: 0, fontSize: 13, fontWeight: 600, color: '#991B1B' }}>
                    {error}
                  </p>
                )}

                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 14,
                  }}
                >
                  <button
                    type="submit"
                    disabled={sending}
                    style={{
                      minHeight: 44,
                      padding: '0 28px',
                      border: 'none',
                      background: ACCENT,
                      color: '#fff',
                      fontFamily: 'inherit',
                      fontSize: 14,
                      fontWeight: 600,
                      cursor: sending ? 'wait' : 'pointer',
                      opacity: sending ? 0.7 : 1,
                    }}
                  >
                    {sending
                      ? isEn
                        ? 'Sending…'
                        : 'Ipinapadala…'
                      : isEn
                        ? 'Send message'
                        : 'Ipadala ang mensahe'}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Community & Direct Channels */}
          <aside
            aria-labelledby="contact-channels-heading"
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
              {pickLang({ en: 'Community Channels', fil: 'Mga Komunidad', ceb: 'Mga Channel sa Komunidad', ilo: 'Dagiti Channel ti Komunidad' }, lang)}
            </p>
            <h2
              id="contact-channels-heading"
              style={{
                margin: 0,
                fontFamily: 'var(--font-sans)',
                fontSize: 25,
                fontWeight: 600,
                lineHeight: 1.15,
              }}
            >
              {pickLang({ en: 'Join the BetterGov.ph Network', fil: 'Sumali sa BetterGov.ph Network', ceb: 'Apil sa BetterGov.ph Network', ilo: 'Makipaset iti BetterGov.ph Network' }, lang)}
            </h2>
            <p style={{ margin: '10px 0 0', fontSize: 14, lineHeight: 1.55, color: '#444' }}>
              {pickLang(
                {
                  en: 'Connect with civic tech builders, researchers, and volunteers across our official channels.',
                  fil: 'Makipag-ugnayan sa mga builder, mananaliksik, at boluntaryo sa aming mga opisyal na channel.',
                  ceb: 'Pakigkonektar sa mga civic tech builder, tigdukiduki, ug boluntaryo sa among opisyal nga mga channel.',
                  ilo: 'Makikonekta kadagiti civic tech builder, agsuksukisok, ken boluntario kadagiti opisial a channel-mi.',
                },
                lang
              )}
            </p>

            <div style={{ marginTop: 20, display: 'flex', flexDirection: 'column' }}>
              {[
                {
                  label: 'Facebook Page',
                  desc: pickLang({ en: 'Official dispatches & announcements', fil: 'Mga opisyal na balita at anunsyo', ceb: 'Opisyal nga mga taho ug pahibalo', ilo: 'Opisial a damag ken pakaammo' }, lang),
                  href: 'https://web.facebook.com/bettergovph',
                },
                {
                  label: 'Facebook Group',
                  desc: pickLang({ en: 'Community discussions & volunteer calls', fil: 'Diskusyon ng komunidad at volunteer calls', ceb: 'Panaghisgot sa komunidad ug panawagan sa boluntaryo', ilo: 'Panagsasarita ti komunidad ken panawagan iti boluntario' }, lang),
                  href: 'https://web.facebook.com/groups/bettergovph',
                },
                {
                  label: 'Discord',
                  desc: pickLang({ en: 'Collaborate with devs, designers & researchers', fil: 'Makipagtulungan sa mga dev at mananaliksik', ceb: 'Pakigtambayayong sa mga dev, designer, ug tigdukiduki', ilo: 'Makitinnulong kadagiti dev, designer, ken agsuksukisok' }, lang),
                  href: 'https://discord.gg/bettergovph',
                },
                {
                  label: 'Messenger',
                  desc: pickLang({ en: 'Join our broadcast channel for updates', fil: 'Sumali sa broadcast channel para sa updates', ceb: 'Apil sa among broadcast channel alang sa updates', ilo: 'Makipaset iti broadcast channel-mi para kadagiti update' }, lang),
                  href: 'https://m.me/ch/T9BIBxaAXbA0z6CT/',
                },
              ].map((item, idx, arr) => (
                <a
                  key={item.href}
                  href={item.href}
                  target="_blank"
                  rel="noreferrer"
                  className="story-card"
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    padding: '14px 0',
                    borderBottom: idx === arr.length - 1 ? 'none' : '1px solid #DDE3EE',
                  }}
                >
                  <div>
                    <span style={{ display: 'block', fontSize: 15, fontWeight: 600, color: '#111' }}>
                      {item.label}
                    </span>
                    <span style={{ display: 'block', fontSize: 13, color: '#555', marginTop: 2 }}>
                      {item.desc}
                    </span>
                  </div>
                  <span style={{ flex: 'none', fontSize: 13, fontWeight: 600, color: ACCENT }}>
                    {pickLang({ en: 'Open →', fil: 'Buksan →', ceb: 'Ablihi →', ilo: 'Lukatan →' }, lang)}
                  </span>
                </a>
              ))}
            </div>

            <div style={{ marginTop: 'auto', paddingTop: 18, borderTop: '1px solid #DDE3EE' }}>
              <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.5, color: '#555' }}>
                {pickLang(
                  {
                    en: 'All submissions sent via the form are reviewed directly by our volunteer editorial desk.',
                    fil: 'Lahat ng mensahe sa form na ito ay direktang sinusuri ng aming volunteer editorial desk.',
                    ceb: 'Tanan nga mensahe nga gipadala pinaagi sa form direktang susihon sa among volunteer editorial desk.',
                    ilo: 'Amin a mensahe a naipatulod babaen ti form ket direkta a kitaen ti volunteer editorial desk-mi.',
                  },
                  lang
                )}
              </p>
            </div>
          </aside>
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
