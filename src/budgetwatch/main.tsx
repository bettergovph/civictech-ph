/**
 * Development only: `npm run dev`, then http://127.0.0.1:5164/budgetwatch
 *
 * Shows the same static HTML the build writes, and reports any figure problem. Add ?state= to see
 * another budget status, for example ?state=results-none (names are in sampleStatuses.ts). The
 * published page has no script, so ?state= does nothing there.
 */
import { renderToStaticMarkup } from 'react-dom/server';
import './styles.css';
import { checkRenderedPage } from './checks/renderedPage';
import { Page } from './Page';
import { SAMPLE_STATUSES } from './sampleStatuses';
import { STATUS } from './status';
import { getStatusCopy } from './statusCopy';

const name = new URLSearchParams(window.location.search).get('state') ?? 'current';
if (!(name in SAMPLE_STATUSES)) console.error(`Unknown state "${name}". Use one of: ${Object.keys(SAMPLE_STATUSES).join(', ')}`);
const status = SAMPLE_STATUSES[name] ?? STATUS;

const root = document.getElementById('root')!;
try {
  const html = renderToStaticMarkup(<Page status={status} />);
  root.innerHTML = html;
  document.title = getStatusCopy(status).seo.title;
  const problems = checkRenderedPage(html.replace(/<footer class="site-footer">[\s\S]*<\/footer>/, ''));
  if (problems.length) console.error(`budgetwatch: the build will fail:\n${problems.join('\n')}`);
} catch (error) {
  root.textContent = String(error);
  throw error;
}

// The page is not a live React tree, so reload it when a file changes.
import.meta.hot?.on('vite:beforeUpdate', () => window.location.reload());
