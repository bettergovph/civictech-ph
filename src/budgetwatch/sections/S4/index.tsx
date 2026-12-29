import { Key } from '../../components/Emphasis';
import { Letter } from '../../components/Letter';
import { Section } from '../../components/Section';
import type { SectionProps } from '../types';
import { Regions } from './Regions';

export function S4({ copy }: SectionProps) {
  return (
    <Section
      id="regions"
      field="regions"
      heading={<>The amount added per person <strong>differs widely</strong> between regions.</>}
      intro={
        <p>
          Find your region below. Each bar shows the value of all added projects on BetterGov.ph’s list, including some outside the veto
          request, divided by the number of people who live there. It is <Key>an average for comparison, not money given to people</Key>. The
          letter’s authors say they know of <strong>no published formula</strong> that explains the differences.
        </p>
      }
    >
      <Regions />

      <Letter words="Publish it." ask={copy.ask} result="regions">
        For additions that are not vetoed, show the <strong>amount per region and per person</strong> before release. Put first the regions
        with the most poverty and the greatest need for infrastructure.
      </Letter>
    </Section>
  );
}
