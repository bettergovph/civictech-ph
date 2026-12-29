import { Section } from '../../components/Section';
import type { SectionProps } from '../types';

export function S5({ copy }: SectionProps) {
  return <Section id="requests" heading={copy.requestsHeading} />;
}
