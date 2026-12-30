/**
 * Builds /budgetwatch and /budgetwatch/sources as finished HTML, separate from the app's bundle, and
 * gives prerender-seo.mjs what it needs to add the metadata. Also serves the pages in `vite dev`.
 *
 * The build stops if a figure on the page is not an approved one (src/budgetwatch/checks).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import react from '@vitejs/plugin-react';
import { build } from 'vite';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGE_URL = /^(\/budgetwatch(?:\/sources)?)\/?(?=$|\?)/;

async function bundle(outDir, input, ssr) {
  await build({
    root: rootDir,
    configFile: false,
    // Not "production": this page needs none of the public keys vite.config.ts asks for.
    mode: 'budgetwatch',
    logLevel: 'warn',
    plugins: [react()],
    build: { outDir, emptyOutDir: true, copyPublicDir: false, ssr, modulePreload: false, rollupOptions: { input } },
  });
}

/** Files the pages link to that are not in the build. */
function missingFiles(distDir, pages) {
  const hrefs = new Set(pages.flatMap(({ html }) => [...html.matchAll(/(?:href|src)="(\/(?:assets|budgetwatch)\/[^"#?]+)/g), ...html.matchAll(/(\/budgetwatch\/photos\/[\w-]+\.webp) \d+w/g)].map((match) => match[1])));
  return [...hrefs].filter((href) => !pages.some((page) => page.path === href) && !fs.existsSync(path.join(distDir, href)));
}

function swap(html, pattern, replacement) {
  if (!pattern.test(html)) throw new Error(`budgetwatch: index.html is missing ${pattern}`);
  return html.replace(pattern, () => replacement);
}

/** This page is set in Archivo, from the same place as the site's own font. */
const FONT = 'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100..125,400..900&amp;display=swap';

/** The site's shell for this page: its font, and its dark ground before the stylesheet has loaded. */
function pageShell(html) {
  const night = fs.readFileSync(path.join(rootDir, 'src/budgetwatch/tokens.css'), 'utf8').match(/--bw-night: (#[0-9a-f]{6});/)?.[1];
  if (!night) throw new Error('budgetwatch: tokens.css has no --bw-night');
  const withFont = swap(html, /https:\/\/fonts\.googleapis\.com\/css2[^"]*/, FONT);
  const withGround = swap(withFont, /<\/title>/, `</title>\n    <style>html{background:${night}}</style>`);
  return swap(withGround, /(?<=<meta name="theme-color" content=")[^"]*/, night);
}

async function renderPages(distDir) {
  // Inside the project so the bundle can find react-dom; node_modules is never committed.
  const cacheDir = path.join(rootDir, 'node_modules', '.budgetwatch');
  fs.mkdirSync(cacheDir, { recursive: true });
  const ssrDir = fs.mkdtempSync(path.join(cacheDir, 'static-'));
  try {
    await bundle(ssrDir, path.join(rootDir, 'src/budgetwatch/entry-static.tsx'), true);
    const entry = fs.readdirSync(ssrDir).find((name) => /^entry-static\.m?js$/.test(name));
    const { LETTER_URL, drawLightPictures, hiddenPhotoFiles, renderPages: render } = await import(pathToFileURL(path.join(ssrDir, entry)).href);
    const letter = path.join(distDir, LETTER_URL);
    const pages = render(fs.existsSync(letter) ? `${(fs.statSync(letter).size / 1e6).toFixed(1)} MB` : undefined);

    for (const [file, svg] of Object.entries(drawLightPictures())) fs.writeFileSync(path.join(distDir, file), svg);
    // A photo that is switched off is not published either.
    for (const file of hiddenPhotoFiles()) fs.rmSync(path.join(distDir, file), { force: true });
    const missing = missingFiles(distDir, pages);
    if (!fs.existsSync(letter) && !missing.includes(LETTER_URL)) missing.push(LETTER_URL);
    const placeholders = [...new Set(pages.flatMap(({ html }) => [...html.matchAll(/src="(\/budgetwatch\/art\/[^"]+)/g)].map((match) => match[1])))]
      .filter((src) => fs.existsSync(path.join(distDir, src)) && fs.readFileSync(path.join(distDir, src), 'utf8').includes('PLACEHOLDER'));
    if (missing.length || placeholders.length) {
      const message = `budgetwatch: ${[missing.length && `missing from public/: ${missing.join(', ')}`, placeholders.length && `still a placeholder: ${placeholders.join(', ')}`].filter(Boolean).join('; ')}`;
      // `npm run build` is what production runs. A local preview may lack the files.
      if (process.env.npm_lifecycle_event === 'postbuild') throw new Error(message);
      console.warn(`WARNING, a production build would stop here. ${message}`);
    }
    return pages;
  } finally {
    fs.rmSync(ssrDir, { recursive: true, force: true });
  }
}

/** Builds the stylesheet and the motion script into dist/assets and returns their URLs. */
async function buildAssets(distDir) {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'budgetwatch-'));
  try {
    const source = path.join(rootDir, 'src/budgetwatch');
    await bundle(workDir, { budgetwatch: path.join(source, 'styles.css'), 'budgetwatch-motion': path.join(source, 'motion/entry.ts') }, false);
    const assets = fs.readdirSync(path.join(workDir, 'assets'));
    const one = (extension) => {
      const found = assets.filter((name) => name.endsWith(extension));
      if (found.length !== 1) throw new Error(`budgetwatch: expected one ${extension} file, got ${found.join(', ') || 'none'}`);
      return `/assets/${found[0]}`;
    };
    const urls = { stylesheet: one('.css'), script: one('.js') };
    for (const name of assets) fs.copyFileSync(path.join(workDir, 'assets', name), path.join(distDir, 'assets', name));
    return urls;
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}

/**
 * @param {string} distDir The app's finished build.
 * @param {string} appHtml dist/index.html, before any page's metadata is added.
 * @returns Routes for prerender-seo.mjs, each with its finished HTML and file name.
 */
export async function buildBudgetwatch(distDir, appHtml) {
  const pages = await renderPages(distDir);
  const { stylesheet, script } = await buildAssets(distDir);

  let shell = pageShell(appHtml).replace(/\s*<link rel="modulepreload"[^>]*>/g, '');
  shell = swap(shell, /\s*<script type="module"[^>]*src="\/assets\/[^>]*><\/script>/, '');
  shell = swap(shell, /<link rel="stylesheet"[^>]*href="\/assets\/[^>]*>/, `<link rel="stylesheet" href="${stylesheet}">`);

  return pages.map(({ html, shareImage, ...page }) => ({
    ...page,
    file: `${page.path.slice(1)}.html`,
    // A page with nothing that moves gets no script.
    html: swap(shell, /<div id="root"><\/div>/, / data-field=/.test(html) ? `${html}\n    <script type="module" src="${script}"></script>` : html),
    schema: 'WebPage',
    // Until the share image exists, the page uses the site's own card and its description.
    ...(fs.existsSync(path.join(distDir, shareImage.url)) ? { image: shareImage.url, imageAlt: shareImage.alt } : {}),
  }));
}

/** Vite plugin: both pages open, with or without a trailing slash, in `vite dev` and `vite preview`. */
export function budgetwatchPages() {
  return {
    name: 'budgetwatch-pages',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!PAGE_URL.test(req.url ?? '')) return next();
        try {
          const shell = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8').replace('/src/main.tsx', '/src/budgetwatch/main.tsx');
          const html = await server.transformIndexHtml(req.url, pageShell(shell));
          res.setHeader('Content-Type', 'text/html');
          res.end(html);
        } catch (error) { next(error); }
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, _res, next) => {
        req.url = (req.url ?? '').replace(PAGE_URL, '$1.html');
        next();
      });
    },
  };
}
