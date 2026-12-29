import type { ReactNode } from 'react';
import { Section } from '../../components/Section';
import type { SectionProps } from '../types';

interface S2Props extends SectionProps {
  /** The four-program chart with the paragraph that introduces it. Goes right before the ask line. */
  chart?: ReactNode;
}

export function S2({ chart }: S2Props) {
  return (
    <Section id="help" heading="Some help follows a rule. Some can depend on a referral.">
      {chart}
    </Section>
  );
}
