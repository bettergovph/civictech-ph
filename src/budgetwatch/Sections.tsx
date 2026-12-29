import { Notes } from './sections/Notes';
import { S1 } from './sections/S1';
import { S2 } from './sections/S2';
import { S3 } from './sections/S3';
import { S4 } from './sections/S4';
import { S5 } from './sections/S5';
import { S6 } from './sections/S6';
import type { Status } from './status';
import { getStatusCopy } from './statusCopy';

export interface SectionsProps {
  status: Status;
  letterSize?: string;
}

/** S4 can be removed whole: delete its line here, its folder, and its import in styles.css. */
export function Sections({ status, letterSize }: SectionsProps) {
  const props = { status, copy: getStatusCopy(status), letterSize };
  return (
    <main id="main-content" className="bw-main">
      <S1 {...props} />
      <S2 />
      <S3 {...props} />
      <S4 />
      <S5 {...props} />
      <S6 {...props} />
      <Notes />
    </main>
  );
}
