import type { SectionProps } from '../types';

export function S6({ copy }: SectionProps) {
  return (
    <section className="bw-section" id="next" aria-labelledby="next-heading">
      <h2 id="next-heading">{copy.next.heading}</h2>
    </section>
  );
}
