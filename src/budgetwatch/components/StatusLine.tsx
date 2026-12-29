import type { StatusCopy } from '../statusCopy';

/** Where the budget stands, in words only. The same in S1 and S6. */
export function StatusLine({ line }: { line: StatusCopy['statusLine'] }) {
  return (
    <p className="bw-status">
      <span className="bw-status-date">{line.date}</span>{' '}
      <span>{line.veto}</span>{' '}
      <span>{line.rules}</span>
    </p>
  );
}
