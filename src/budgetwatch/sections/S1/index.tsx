import type { SectionProps } from '../types';

export function S1({ copy }: SectionProps) {
  return (
    <section className="bw-section" id="letter" aria-labelledby="letter-heading">
      <h1 id="letter-heading">{copy.headline}</h1>
    </section>
  );
}
