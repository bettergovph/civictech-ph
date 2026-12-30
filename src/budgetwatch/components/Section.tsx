import type { ReactNode } from 'react';
import type { ModelId } from '../art/models';
import type { SkyName } from '../motion/field';
import { Model } from './Model';

interface SectionProps {
  /** Used for links to the section, and to name it. */
  id: string;
  /** How the night behind it looks. */
  field: SkyName;
  /** A line above the heading that says what this part is. */
  label?: string;
  heading: ReactNode;
  /** Reading text beside or under the heading. */
  intro?: ReactNode;
  /** An object that lives beside the heading. */
  beside?: ModelId;
  children?: ReactNode;
}

/** A section with its large heading. Everything after `intro` lays itself out over the whole window. */
export function Section({ id, field, label, heading, intro, beside, children }: SectionProps) {
  return (
    <section id={id} className="bw-section" data-field={field} aria-labelledby={`${id}-heading`}>
      <div className="bw-wrap bw-section-top">
        <div>
          {label && <p className="bw-section-label">{label}</p>}
          <h2 className="bw-heading lit-type" id={`${id}-heading`}>{heading}</h2>
        </div>
        {intro && <div className="bw-text">{intro}</div>}
        {beside && <Model id={beside} className="bw-beside" />}
      </div>
      {children}
    </section>
  );
}

/** Reading text in the column. */
export function TextBlock({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={className ? `bw-wrap ${className}` : 'bw-wrap'}><div className="bw-text">{children}</div></div>;
}

/** The finding above a chart, with an object that lives beside it. */
export function Finding({ id, beside, children }: { id?: string; beside: ModelId; children: ReactNode }) {
  return (
    <div className="bw-finding-row">
      <h3 className="bw-finding" id={id}>{children}</h3>
      <Model id={beside} className="bw-beside" />
    </div>
  );
}
