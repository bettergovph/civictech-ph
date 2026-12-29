import type { SectionProps } from '../types';

export function S5({ copy }: SectionProps) {
  return (
    <section className="bw-section" id="requests" aria-labelledby="requests-heading">
      <h2 id="requests-heading">{copy.requestsHeading}</h2>
    </section>
  );
}
