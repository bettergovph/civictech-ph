/**
 * The ink line that runs through the page. Each piece belongs to a positioned block, and is
 * decorative. `Lane` runs down the right margin of its block, where no text goes.
 */
export function Lane({ className }: { className?: string }) {
  return <i className={className ? `bw-lane ${className}` : 'bw-lane'} aria-hidden="true" />;
}
