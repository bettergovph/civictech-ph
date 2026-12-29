import { Children, isValidElement, type ReactNode } from 'react';
import { Lane } from './Line';

interface PairProps {
  /** The large thing: a heading, a first paragraph, the words of a request. */
  lead: ReactNode;
  children?: ReactNode;
  className?: string;
}

/**
 * Two halves on a wide screen, one column on a narrow one. The order in the HTML is the reading
 * order: lead, then children. Never split one paragraph or list over both halves.
 */
export function Pair({ lead, children, className }: PairProps) {
  const headed = isValidElement(lead) && typeof lead.type === 'string' && /^h[1-6]$/.test(lead.type);
  const classes = ['bw-pair', headed && 'bw-pair-headed', className].filter(Boolean).join(' ');
  return (
    <div className={classes}>
      <div className="bw-pair-lead">{lead}</div>
      {Children.toArray(children).length > 0 && <div className="bw-pair-rest">{children}</div>}
    </div>
  );
}

interface SectionProps {
  /** Used for links to the section, and to name it. */
  id: string;
  heading: string;
  /** Reading text that belongs right beside or under the heading. */
  intro?: ReactNode;
  children?: ReactNode;
}

/** A section with its large heading. Everything after `intro` lays itself out, edge to edge. */
export function Section({ id, heading, intro, children }: SectionProps) {
  const title = <h2 className="bw-heading" id={`${id}-heading`}>{heading}</h2>;
  return (
    <section id={id} aria-labelledby={`${id}-heading`}>
      <TextBlock pair={false} className="bw-section-top">
        {intro ? <Pair lead={title}>{intro}</Pair> : title}
      </TextBlock>
      {children}
    </section>
  );
}

interface TextBlockProps {
  lane?: boolean;
  /**
   * On wide screens the first child goes left and the others right. Set to false to place `Pair`s
   * yourself.
   */
  pair?: boolean;
  className?: string;
  children: ReactNode;
}

/** Reading text on white, with the line in its lane. */
export function TextBlock({ lane = true, pair = true, className, children }: TextBlockProps) {
  const [lead, ...rest] = Children.toArray(children);
  return (
    <div className={className ? `bw-text ${className}` : 'bw-text'}>
      {lane && <Lane />}
      {pair ? <Pair lead={lead}>{rest}</Pair> : children}
    </div>
  );
}
