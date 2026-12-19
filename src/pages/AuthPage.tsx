import { SignIn, SignUp } from '@clerk/react';
import { useSignIn } from '@clerk/react/legacy';
import { useEffect } from 'react';
import { Footer } from '../components/Footer';
import { SiteHeader } from '../components/SiteHeader';
import type { CategorySlug } from '../data/articles';
import { pickLang, type Lang } from '../data/i18n';
import type { InfoPageSlug } from '../data/infoPages';
import { AUTH_APPEARANCE } from '../lib/authUi';

const HAS_CLERK = Boolean(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY);
interface AuthPageProps {
  mode: 'login' | 'signup';
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  onBackHome: () => void;
  onOpenCivicTools: () => void;
  onOpenSubmit: (hash?: string) => void;
  onOpenCategory: (slug: CategorySlug) => void;
  onOpenInfo: (slug: InfoPageSlug) => void;
}

function AuthenticationFlow({ mode }: { mode: 'login' | 'signup' }) {
  const { isLoaded, signIn } = useSignIn();
  const status = signIn?.status;
  useEffect(() => {
    if (!isLoaded || mode !== 'login' || window.location.hash) return;
    // A refresh or OAuth callback can arrive without Clerk's current step hash.
    // Resume the required UI step; Clerk still verifies the factor server-side.
    const continuation = status === 'needs_client_trust' ? '/client-trust'
      : status === 'needs_second_factor' ? '/factor-two'
      : status === 'needs_new_password' ? '/reset-password' : null;
    if (continuation) window.location.replace(`${window.location.pathname}${window.location.search}#${continuation}`);
  }, [isLoaded, mode, status]);
  return mode === 'login' ? (
    <SignIn routing="hash" signUpUrl="/signup" forceRedirectUrl="/" signUpForceRedirectUrl="/"
      withSignUp={false} appearance={AUTH_APPEARANCE} />
  ) : (
    <SignUp routing="hash" signInUrl="/login" forceRedirectUrl="/" signInForceRedirectUrl="/"
      appearance={AUTH_APPEARANCE} />
  );
}

export function AuthPage({
  mode,
  lang,
  onLangChange,
  onBackHome,
  onOpenCivicTools,
  onOpenSubmit,
  onOpenCategory,
  onOpenInfo,
}: AuthPageProps) {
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
          maxWidth: 440,
          margin: '0 auto',
          padding: '64px 24px 88px',
        }}
      >
        {HAS_CLERK ? (
          <>
            <h1 className="sr-only">{mode === 'login' ? pickLang({ en: 'Log in', fil: 'Mag-login', ceb: 'Mag-login', ilo: 'Ag-login' }, lang) : pickLang({ en: 'Sign up', fil: 'Mag-sign up', ceb: 'Mag-sign up', ilo: 'Ag-sign up' }, lang)}</h1>
            <AuthenticationFlow mode={mode} />
          </>
        ) : (
          <>
          <h1 className="sr-only">
            {mode === 'signup'
              ? pickLang({ en: 'Sign up', fil: 'Mag-sign up', ceb: 'Mag-sign up', ilo: 'Ag-sign up' }, lang)
              : pickLang({ en: 'Log in', fil: 'Mag-login', ceb: 'Mag-login', ilo: 'Ag-login' }, lang)}
          </h1>
          <p style={{ textAlign: 'center', fontSize: 14, color: '#555' }}>
            {pickLang(
              {
                en: 'Authentication is not configured in this environment.',
                fil: 'Hindi pa naka-configure ang authentication sa environment na ito.',
                ceb: 'Wala pa ma-configure ang authentication niini nga environment.',
                ilo: 'Saan pay a naka-configure ti authentication iti daytoy nga environment.',
              },
              lang
            )}
          </p>
          </>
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
