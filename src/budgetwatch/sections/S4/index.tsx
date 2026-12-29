import { AskBand } from '../../components/AskBand';
import { Section } from '../../components/Section';
import type { SectionProps } from '../types';
import { Regions } from './Regions';

export function S4({ copy }: SectionProps) {
  return (
    <Section
      id="regions"
      heading="The amount added per person differs widely between regions."
      intro={
        <p>
          Find your region below. Each bar shows the value of all added projects on BetterGov.ph’s list, including some outside the veto
          request, divided by the number of people who live there. It is an average for comparison, not money given to people. The letter’s
          authors say they know of no published formula that explains the differences.
        </p>
      }
    >
      <Regions />

      <AskBand words="Publish it." ask={copy.ask} result="regions">
        For additions that are not vetoed, show the amount per region and per person before release. Put first the regions with the most
        poverty and the greatest need for infrastructure.
      </AskBand>
    </Section>
  );
}
