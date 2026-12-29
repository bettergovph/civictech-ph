import { Key } from '../../components/Emphasis';
import { Letter } from '../../components/Letter';
import { Section } from '../../components/Section';
import type { SectionProps } from '../types';
import { Regions } from './Regions';

/** Where the added money goes. The heading is also the chart's title. */
export function S4({ copy }: SectionProps) {
  return (
    <Section
      id="regions"
      field="regions"
      heading={<>More poverty does <strong>not always mean more</strong> added money.</>}
      intro={
        <>
          <p>Added projects are roads, health facilities and irrigation. <strong>Where the money goes</strong> decides who gets them.</p>
          <p>
            The regions below are listed from the most poverty to the least. If the added money followed poverty,{' '}
            <strong>the bars would get shorter from top to bottom</strong>. <Key>Poverty is only one measure of need.</Key>
          </p>
          <p>
            The letter’s authors say they know of <strong>no published formula</strong> that explains the differences. They ask for one based on
            need.
          </p>
        </>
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
