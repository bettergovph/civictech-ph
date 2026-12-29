import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { budgetwatchPages } from './scripts/build-budgetwatch.mjs';

export default defineConfig(({ command, mode }) => {
  if (command === 'build' && mode === 'production') {
    const env = loadEnv(mode, process.cwd(), 'VITE_');
    const invalid = [
      !env.VITE_CLERK_PUBLISHABLE_KEY?.startsWith('pk_live_') && 'VITE_CLERK_PUBLISHABLE_KEY (production pk_live_ key)',
      !env.VITE_TURNSTILE_SITE_KEY?.trim() && 'VITE_TURNSTILE_SITE_KEY',
    ].filter(Boolean);
    if (invalid.length) {
      throw new Error(`Production build is missing required public configuration: ${invalid.join(', ')}. Set these in Cloudflare Settings > Builds > Build variables and secrets, or in the ignored local .env.local file. Worker runtime secrets are configured separately.`);
    }
  }

  return {
    plugins: [react(), budgetwatchPages()],
    server: {
      host: '127.0.0.1',
      port: 5164,
      strictPort: true,
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:5563',
        },
        '/media': { target: 'http://127.0.0.1:5563' },
      },
    },
    preview: { host: '127.0.0.1', port: 5164, strictPort: true },
  };
});
