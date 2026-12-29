import { Footer } from '../../components/Footer';
import { SlimHeader } from '../components/SlimHeader';
import { PAGE_NAME, PAGE_PATH } from '../config';

const followHref = () => {};

/** The source trace as a plain reading page. `html` comes from renderMarkdown, which escapes it. */
export function SourcesPage({ html }: { html: string }) {
  return (
    <div className="bw">
      <SlimHeader />
      <main id="main-content" className="bw-main">
        <nav className="bw-doc-back" aria-label="Breadcrumb">
          <a href={PAGE_PATH}>{PAGE_NAME}</a>
        </nav>
        <article className="bw-doc" dangerouslySetInnerHTML={{ __html: html }} />
      </main>
      <Footer lang="en" onBackHome={followHref} onOpenCivicTools={followHref} onOpenSubmit={followHref} onOpenInfo={followHref} />
    </div>
  );
}
