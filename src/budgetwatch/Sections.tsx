import { Notes } from './sections/Notes';
import { S1 } from './sections/S1';
import { S1b } from './sections/S1b';
import { S1c } from './sections/S1c';
import { S2a } from './sections/S2a';
import { S2b } from './sections/S2b';
import { S3a } from './sections/S3a';
import { S3b } from './sections/S3b';
import { S4 } from './sections/S4';
import { S5 } from './sections/S5';
import { S6 } from './sections/S6';
import { SB } from './sections/SB';
import type { Status } from './status';
import { getStatusCopy } from './statusCopy';

export interface SectionsProps {
  status: Status;
  letterSize?: string;
}

/**
 * The page, in its order: the call, two tales that show why, all requests, and what happens now. Each section
 * stands on its own, so to move or remove one, move or remove its line here. Its folder and its import in
 * styles.css go with it.
 */
export function Sections({ status, letterSize }: SectionsProps) {
  const props = { status, copy: getStatusCopy(status), letterSize };
  return (
    <main id="main-content" className="bw-main">
      <S1 {...props} />
      <S1b {...props} />
      <S1c {...props} />

      <S2a />
      <S2b {...props} />

      <S3a />
      <SB />
      <S3b {...props} />
      <S4 {...props} />

      <S5 {...props} />
      <S6 {...props} />
      <Notes {...props} />
    </main>
  );
}
