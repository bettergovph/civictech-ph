import { Footer } from '../components/Footer';
import { SlimHeader } from './components/SlimHeader';
import { Sections } from './Sections';
import type { Status } from './status';

/** The page is served as plain HTML with no script, so every link in it must work by its href. */
const followHref = () => {};

export function Page({ status }: { status: Status }) {
  return (
    <div className="bw">
      <SlimHeader />
      <Sections status={status} />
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
