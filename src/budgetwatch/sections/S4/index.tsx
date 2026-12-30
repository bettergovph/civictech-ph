import { Key } from '../../components/Emphasis';
import { Letter } from '../../components/Letter';
import { Photos } from '../../components/Photo';
import { Section } from '../../components/Section';
import { PHOTOS } from '../../photos';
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
          {/* One text for each order of the list. Both keep their room, so nothing moves when they change: motion/regions.ts. */}
          <div className="bw-s4-order">
            <p data-order="poverty">
              The regions below are listed from the most poverty to the least. If the added money followed poverty,{' '}
              <strong>the bars would get shorter from top to bottom</strong>. <Key>Poverty is only one measure of need.</Key>
            </p>
            <p data-order="money" hidden>
              The regions below are listed from the most added money per person to the least. If the added money followed poverty,{' '}
              <strong>the poverty rates would also fall from top to bottom</strong>. <Key>Poverty is only one measure of need.</Key>
            </p>
          </div>
          <p>
            The request: <strong>publish how the money is divided</strong> between regions, and <strong>base it on need</strong>.
          </p>
        </>
      }
    >
      <Regions />

      <Letter words="Publish it." happened={copy.happened?.regions ?? null}>
        <p>
          For additions that are not vetoed, show the <strong>amount per region and per person</strong> before release. Put first the regions
          with the most poverty and the greatest need for infrastructure.
        </p>
      </Letter>

      <div data-field="black">
        <Photos ids={['bridge', 'river']}>
          {PHOTOS.bridge.show && PHOTOS.river.show
            ? 'These photos are not about projects on BetterGov.ph’s list.'
            : 'This photo is not about a project on BetterGov.ph’s list.'}
        </Photos>
      </div>
    </Section>
  );
}
