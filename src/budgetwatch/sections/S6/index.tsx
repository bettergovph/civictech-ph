import { Section } from '../../components/Section';
import type { SectionProps } from '../types';

export function S6({ copy }: SectionProps) {
  return <Section id="next" heading={copy.next.heading} />;
}
