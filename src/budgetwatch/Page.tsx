import { Footer } from '../components/Footer';
import { SlimHeader } from './components/SlimHeader';
import { Sections, type SectionsProps } from './Sections';

/** The page is plain HTML, not a live React tree, so every link in it must work by its href. */
const followHref = () => {};

export function Page(props: SectionsProps) {
  return (
    <div className="bw">
      <div className="bw-field" aria-hidden="true"><canvas /><div className="bw-field-grain" /></div>
      <SlimHeader motion />
      <Sections {...props} />
      <Footer
        lang="en"
        onBackHome={followHref}
        onOpenCivicTools={followHref}
        onOpenSubmit={followHref}
        onOpenInfo={followHref}
      />
    </div>
  );
}
