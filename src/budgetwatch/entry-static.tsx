import { renderToStaticMarkup } from 'react-dom/server';
import { checkRenderedPage } from './checks/renderedPage';
import { findStrayFigures } from './checks/strayFigures';
import { LETTER_URL, PAGE_NAME, PAGE_PATH, SHARE_IMAGE, SOURCES } from './config';
import { Page } from './Page';
import { renderMarkdown } from './sources/markdown';
import sourceTrace from './sources/source-trace.md?raw';
import { SourcesPage } from './sources/SourcesPage';
import { STATUS } from './status';
import { getStatusCopy } from './statusCopy';

export { drawLightPictures } from './art/lightPictures';
export { hiddenPhotoFiles } from './photos';
export { LETTER_URL };

export interface StaticPage {
  /** URL path, and with ".html" the file in dist/. */
  path: string;
  html: string;
  title: string;
  description: string;
  shareTitle?: string;
  shareText?: string;
  crumb: string;
  parent?: { path: string; name: string };
  shareImage: { url: string; alt: string };
}

/** The finished pages for scripts/build-budgetwatch.mjs. Throws if a figure is not an approved one. */
export function renderPages(letterSize?: string): StaticPage[] {
  const { seo } = getStatusCopy(STATUS);
  const html = renderToStaticMarkup(<Page status={STATUS} letterSize={letterSize} />);
  // The site footer is shared and has no budget figures; its licence version is not ours to check.
  const problems = checkRenderedPage(html.replace(/<footer class="site-footer">[\s\S]*<\/footer>/, ''));
  for (const text of [...Object.values(seo), SHARE_IMAGE.alt]) {
    for (const stray of findStrayFigures(text)) problems.push(`typed by hand: "${stray}" in "${text}"`);
  }
  if (problems.length) throw new Error(`budgetwatch: figure check failed:\n  ${problems.join('\n  ')}`);

  // The source trace is an approved document printed as it is, so its figures are not checked here.
  const trace = renderMarkdown(sourceTrace);
  const anchor = SOURCES.earlierProjects.url.split('#')[1];
  if (!trace.html.includes(` id="${anchor}"`)) throw new Error(`budgetwatch: source-trace.md has nothing called #${anchor}`);
  return [
    { path: PAGE_PATH, html, ...seo, crumb: PAGE_NAME, shareImage: SHARE_IMAGE },
    {
      path: SOURCES.path,
      html: renderToStaticMarkup(<SourcesPage html={trace.html} />),
      title: `${trace.title} — CivicTech Journal`,
      description: SOURCES.description,
      shareTitle: trace.title,
      crumb: trace.title,
      parent: { path: PAGE_PATH, name: PAGE_NAME },
      shareImage: SHARE_IMAGE,
    },
  ];
}
