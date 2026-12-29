/**
 * Development only: `npm run dev`, then http://127.0.0.1:5164/budgetwatch
 *
 * Shows the same static HTML the build writes, and reports any figure problem. Add ?state= to see
 * another budget status, for example ?state=results-none (names are in sampleStatuses.ts). The
 * published page does not read ?state=.
 */
import { renderToStaticMarkup } from 'react-dom/server';
import './styles.css';
import { checkRenderedPage } from './checks/renderedPage';
import { LETTER_URL, SOURCES } from './config';
import { startMotion } from './motion/start';
import { Page } from './Page';
import { SAMPLE_STATUSES } from './sampleStatuses';
import { renderMarkdown } from './sources/markdown';
import sourceTrace from './sources/source-trace.md?raw';
import { SourcesPage } from './sources/SourcesPage';
import { STATUS } from './status';
import { getStatusCopy } from './statusCopy';

async function renderBudgetWatch(): Promise<string> {
  const name = new URLSearchParams(window.location.search).get('state') ?? 'current';
  if (!(name in SAMPLE_STATUSES)) console.error(`Unknown state "${name}". Use one of: ${Object.keys(SAMPLE_STATUSES).join(', ')}`);
  const status = SAMPLE_STATUSES[name] ?? STATUS;
  const letter = await fetch(LETTER_URL, { method: 'HEAD' });
  const letterSize = `${(Number(letter.headers.get('content-length')) / 1e6).toFixed(1)} MB`;
  const html = renderToStaticMarkup(<Page status={status} letterSize={letterSize} />);
  document.title = getStatusCopy(status).seo.title;
  const problems = checkRenderedPage(html.replace(/<footer class="site-footer">[\s\S]*<\/footer>/, ''));
  if (problems.length) console.error(`budgetwatch: the build will fail:\n${problems.join('\n')}`);
  return html;
}

function renderSources(): string {
  const { title, html } = renderMarkdown(sourceTrace);
  document.title = `${title} — CivicTech Journal`;
  return renderToStaticMarkup(<SourcesPage html={html} />);
}

const root = document.getElementById('root')!;
try {
  root.innerHTML = window.location.pathname.startsWith(SOURCES.path) ? renderSources() : await renderBudgetWatch();
  startMotion();
} catch (error) {
  root.textContent = String(error);
  throw error;
}

// The page is not a live React tree, so reload it when a file changes.
import.meta.hot?.on('vite:beforeUpdate', () => window.location.reload());
