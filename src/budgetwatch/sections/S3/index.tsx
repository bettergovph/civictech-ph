import { Key } from '../../components/Emphasis';
import { Letter } from '../../components/Letter';
import { Section, TextBlock } from '../../components/Section';
import { Way } from '../../components/Way';
import type { SectionProps } from '../types';
import { Lights } from './Lights';

export function S3({ copy }: SectionProps) {
  return (
    <Section
      id="projects"
      field="road"
      heading={<>A project can start <strong>in the President’s proposal</strong>, or be <strong>added later</strong>.</>}
      intro={
        <p>
          The same question applies to a road, a health center or an irrigation canal. <strong>Who put it in the budget</strong>, and{' '}
          <strong>could anyone check it first</strong>?
        </p>
      }
    >
      <Way
        kind="road"
        description="The same path starts at a sheet with a road drawn on it and splits in two. One branch passes the notice board, for projects in the President’s proposal. The other passes the office door, for projects added later. Both reach an open budget book."
        tap="Follow the road to the 2027 budget bill"
        start={{ label: 'A road project', art: 'sheet' }}
        left={{ label: 'In the President’s proposal', small: 'It is there when the budget reaches Congress.', art: 'board' }}
        right={{ label: 'Added later', small: 'Congress puts it in after the proposal is sent.', art: 'door' }}
        end={{ label: 'The 2027 budget bill', art: 'book' }}
      />

      <TextBlock className="bw-s3-text">
        <p>
          <strong>Congress may change the President’s proposal.</strong> The House and the Senate each pass a version. A committee from both
          chambers, called the bicam, then settles the differences.
        </p>
        <p>
          A project that Congress puts in is often called an insertion. Here we call it an <strong>added project</strong>. Being added is{' '}
          <Key>not proof of wrongdoing</Key>.
        </p>
        <p>The groups object to two kinds:</p>
        <ul>
          <li>
            <strong>Projects first seen in the bicam.</strong> The letter argues that the bicam had no power to add projects that neither
            chamber had passed. As the letter says, the Supreme Court <Key>has not ruled directly on such projects</Key>.
          </li>
          <li>
            <strong>House and Senate additions with no papers, or no time to check them.</strong> The letter says many had{' '}
            <strong>no public papers</strong>, and that lawmakers and citizens’ groups had <strong>no time to review</strong> others.
          </li>
        </ul>
      </TextBlock>

      <Lights />

      <Letter words="A veto." ask={copy.ask} result="projects">
        Reject the projects <strong>added in the bicam</strong>, and the House and Senate additions with{' '}
        <strong>no papers and no review</strong>. Additions with both <Key>would stay</Key>, but the money would be released only after
        checks.
      </Letter>
    </Section>
  );
}
