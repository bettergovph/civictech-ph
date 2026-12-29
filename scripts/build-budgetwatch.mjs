/**
 * Builds /budgetwatch as one finished HTML file with no script, separate from the app's bundle, and
 * gives prerender-seo.mjs what it needs to add the metadata. Also serves the page in `vite dev`.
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
const PAGE_URL = /^\/budgetwatch\/?(?=$|\?)/;

async function bundle(outDir, input, ssr) {
  await build({
    root: rootDir,
    configFile: false,
    // Not "production": this page needs none of the public keys vite.config.ts asks for.
    mode: 'budgetwatch',
    logLevel: 'warn',
    plugins: [react()],
    build: { outDir, emptyOutDir: true, copyPublicDir: false, ssr, rollupOptions: { input } },
  });
}

/** Problems with the files the page links to. */
function checkFiles(distDir, page) {
  const problems = [];
  const file = path.join(distDir, page.letter.url);
  if (!fs.existsSync(file)) problems.push(`the letter is missing: public${page.letter.url}`);
  else {
    const size = `${(fs.statSync(file).size / 1e6).toFixed(1)} MB`;
    if (size !== page.letter.size) problems.push(`the letter is ${size}, but config.ts says ${page.letter.size}`);
  }
  for (const [, href] of page.html.matchAll(/(?:href|src)="(\/budgetwatch\/[^"#?]+)/g)) {
    if (href !== page.letter.url && !fs.existsSync(path.join(distDir, href))) problems.push(`missing file: public${href}`);
  }
  return problems;
}

/**
 * @param {string} distDir The app's finished build.
 * @param {string} appHtml dist/index.html, before any page's metadata is added.
 */
export async function buildBudgetwatch(distDir, appHtml) {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'budgetwatch-'));
  try {
    // Inside the project so the bundle can find react-dom; node_modules is never committed.
    const ssrDir = path.join(rootDir, 'node_modules', '.budgetwatch', path.basename(workDir));
    let page;
    try {
      await bundle(ssrDir, path.join(rootDir, 'src/budgetwatch/entry-static.tsx'), true);
      const entry = fs.readdirSync(ssrDir).find((name) => /^entry-static\.m?js$/.test(name));
      page = (await import(pathToFileURL(path.join(ssrDir, entry)).href)).renderPage();
    } finally {
      fs.rmSync(ssrDir, { recursive: true, force: true });
    }
    if (page.problems.length) throw new Error(`budgetwatch: figure check failed:\n  ${page.problems.join('\n  ')}`);

    const fileProblems = checkFiles(distDir, page);
    if (fileProblems.length) {
      const message = `budgetwatch: ${fileProblems.join('\n  ')}`;
      // `npm run build` is what production runs. A local preview may lack the files.
      if (process.env.npm_lifecycle_event === 'postbuild') throw new Error(message);
      console.warn(`WARNING, a production build would stop here. ${message}`);
    }

    await bundle(workDir, { budgetwatch: path.join(rootDir, 'src/budgetwatch/styles.css') }, false);
    const assets = fs.readdirSync(path.join(workDir, 'assets'));
    const css = assets.filter((name) => name.endsWith('.css'));
    if (css.length !== 1) throw new Error(`budgetwatch: expected one stylesheet, got ${css.length}`);
    for (const name of assets.filter((file) => !file.endsWith('.js'))) {
      fs.copyFileSync(path.join(workDir, 'assets', name), path.join(distDir, 'assets', name));
    }

    for (const [, src] of page.html.matchAll(/(?:href|src)="(\/assets\/[^"]+)"/g)) {
      if (!fs.existsSync(path.join(distDir, src))) throw new Error(`budgetwatch: ${src} is not in the build`);
    }

    const swap = (html, pattern, replacement) => {
      if (!pattern.test(html)) throw new Error(`budgetwatch: index.html is missing ${pattern}`);
      return html.replace(pattern, () => replacement);
    };
    let html = appHtml.replace(/\s*<link rel="modulepreload"[^>]*>/g, '');
    html = swap(html, /\s*<script type="module"[^>]*src="\/assets\/[^>]*><\/script>/, '');
    html = swap(html, /<link rel="stylesheet"[^>]*href="\/assets\/[^>]*>/, `<link rel="stylesheet" href="/assets/${css[0]}">`);
    html = swap(html, /<div id="root"><\/div>/, page.html);

    const { seo, shareImage } = page;
    const hasShareImage = fs.existsSync(path.join(distDir, shareImage.url));
    return {
      path: page.path,
      file: `${page.path.slice(1)}.html`,
      html,
      title: seo.title,
      description: seo.description,
      shareTitle: seo.shareTitle,
      shareText: seo.shareText,
      // Until the share image exists, the page uses the site's own card and its description.
      ...(hasShareImage ? { image: shareImage.url, imageAlt: shareImage.alt } : {}),
      schema: 'WebPage',
      crumb: page.name,
    };
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}

/** Vite plugin: /budgetwatch and /budgetwatch/ open the page in `vite dev` and `vite preview`. */
export function budgetwatchPages() {
  return {
    name: 'budgetwatch-pages',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!PAGE_URL.test(req.url ?? '')) return next();
        try {
          const shell = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8').replace('/src/main.tsx', '/src/budgetwatch/main.tsx');
          const html = await server.transformIndexHtml(req.url, shell);
          res.setHeader('Content-Type', 'text/html');
          res.end(html);
        } catch (error) { next(error); }
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, _res, next) => {
        req.url = (req.url ?? '').replace(PAGE_URL, '/budgetwatch.html');
        next();
      });
    },
  };
}
