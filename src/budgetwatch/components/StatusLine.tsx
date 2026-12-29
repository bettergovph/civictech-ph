import type { StatusCopy } from '../statusCopy';

/** What has been decided, in words only, once there is something to report. */
export function StatusLine({ line }: { line: NonNullable<StatusCopy['statusLine']> }) {
  return (
    <p className="bw-status">
      <span className="bw-status-date">{line.date}</span>{' '}
      <span>{line.veto}</span>{' '}
      <span>{line.rules}</span>
    </p>
  );
}
