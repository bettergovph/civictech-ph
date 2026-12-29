import { AskBand } from '../../components/AskBand';
import { Fork } from '../../components/Fork';
import { Section, TextBlock } from '../../components/Section';
import type { SectionProps } from '../types';
import { FourColumns } from './FourColumns';

export function S3({ copy }: SectionProps) {
  return (
    <Section
      id="projects"
      heading="A project can start in the President’s proposal, or be added later."
      intro={
        <p>
          The same question applies to a road, a health center or an irrigation canal. Who put it in the budget, and could anyone check it
          first?
        </p>
      }
    >
      <Fork
        className="bw-s3-fork"
        scene={{ height: 150, at: [12, 22] }}
        description="The same path starts at a sheet with a road drawn on it and splits in two. One branch passes the notice board, for projects in the President’s proposal. The other passes the office door, for projects added later. Both reach an open budget book."
        start={{ label: 'A road project', art: 'sheet-road' }}
        left={{ label: 'In the President’s proposal', small: 'It is there when the budget reaches Congress.' }}
        right={{ label: 'Added later', small: 'Congress puts it in after the proposal is sent.' }}
        end={{ label: 'The 2027 budget bill', art: 'budget-book' }}
        from={{
          start: { label: 'Your hospital bill', art: 'hand-bill' },
          left: { label: 'A published rule decides', small: 'If you qualify, you are covered.' },
          right: { label: 'A referral can decide', small: 'Someone, such as a politician’s office, asks an agency to help you.' },
          end: { label: 'Help with the bill', art: 'payment-counter' },
        }}
      />

      <TextBlock>
        <p>
          Congress may change the President’s proposal. The House and the Senate each pass a version. A committee from both chambers, called
          the bicam, then settles the differences.
        </p>
        <p>
          A project that Congress puts in is often called an insertion. Here we call it an added project. Being added is not proof of
          wrongdoing.
        </p>
        <p>The groups object to two kinds:</p>
        <ul>
          <li>
            <strong>Projects first seen in the bicam.</strong> The letter argues that the bicam had no power to add projects that neither
            chamber had passed. As the letter says, the Supreme Court has not ruled directly on such projects.
          </li>
          <li>
            <strong>House and Senate additions with no papers, or no time to check them.</strong> The letter says many had no public papers,
            and that lawmakers and citizens’ groups had no time to review others.
          </li>
        </ul>
      </TextBlock>

      <FourColumns />

      <AskBand words="A veto." ask={copy.ask} result="projects">
        Reject the projects added in the bicam, and the House and Senate additions with no papers and no review. Additions with both would
        stay, but the money would be released only after checks.
      </AskBand>
    </Section>
  );
}
