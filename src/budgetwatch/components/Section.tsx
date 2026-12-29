import type { ReactNode } from 'react';
import { Lane } from './Line';

interface SectionProps {
  /** Used for links to the section, and to name it. */
  id: string;
  heading: string;
  /** Reading text that belongs right under the heading. */
  intro?: ReactNode;
  children?: ReactNode;
}

/** A section with its large heading. Everything after `intro` lays itself out, edge to edge. */
export function Section({ id, heading, intro, children }: SectionProps) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`}>
      <TextBlock>
        <h2 className="bw-heading" id={`${id}-heading`}>{heading}</h2>
        {intro}
      </TextBlock>
      {children}
    </section>
  );
}

/** Reading text on white, at reading width, with the line in its lane. */
export function TextBlock({ lane = true, className, children }: { lane?: boolean; className?: string; children: ReactNode }) {
  return (
    <div className={className ? `bw-text ${className}` : 'bw-text'}>
      {lane && <Lane />}
      {children}
    </div>
  );
}
