import { renderToStaticMarkup } from 'react-dom/server';
import { checkRenderedPage } from './checks/renderedPage';
import { findStrayFigures } from './checks/strayFigures';
import { LETTER, PAGE_NAME, PAGE_PATH, SHARE_IMAGE } from './config';
import { Page } from './Page';
import { STATUS } from './status';
import { getStatusCopy } from './statusCopy';

/** Everything scripts/build-budgetwatch.mjs needs to write the finished page. */
export function renderPage() {
  const html = renderToStaticMarkup(<Page status={STATUS} />);
  const { seo } = getStatusCopy(STATUS);
  // The site footer is shared and has no budget figures; its licence version is not ours to check.
  const problems = checkRenderedPage(html.replace(/<footer class="site-footer">[\s\S]*<\/footer>/, ''));
  for (const text of [...Object.values(seo), SHARE_IMAGE.alt]) {
    for (const stray of findStrayFigures(text)) problems.push(`typed by hand: "${stray}" in "${text}"`);
  }
  return { html, seo, problems, path: PAGE_PATH, name: PAGE_NAME, letter: LETTER, shareImage: SHARE_IMAGE };
}
