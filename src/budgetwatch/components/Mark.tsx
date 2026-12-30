/** A short piece of the line of side one or side two, to recall it beside a group of the aid chart. */
export function Mark({ side }: { side: 'steady' | 'handed-on' }) {
  return (
    <svg className={`bw-mark bw-mark-${side}`} viewBox="0 0 96 24" fill="none" stroke="currentColor" strokeLinecap="round" aria-hidden="true">
      {side === 'steady'
        ? <path d="M4 12h12M30 12h12M56 12h12M82 12h10" />
        : <><path d="M3 8h13M26 8h3M67 16h5M82 16h11" /><rect x="36" y="4" width="24" height="16" rx="3" /></>}
    </svg>
  );
}
