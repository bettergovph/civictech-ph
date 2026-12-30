import { Key } from '../../components/Emphasis';
import { Letter } from '../../components/Letter';
import { Section } from '../../components/Section';
import type { SectionProps } from '../types';
import { Lights } from './Lights';

/** Added projects in the budget: what the letter objects to, how many there are, and what a veto would cover. */
export function S3b({ copy }: SectionProps) {
  return (
    <Section
      id="projects"
      field="columns"
      heading={<>The letter objects to <strong>two kinds of added projects</strong>.</>}
      intro={
        <>
          <p>Being added is <Key>not proof of wrongdoing</Key>. The groups object to:</p>
          <ul>
            <li>
              <strong>Projects first seen in the bicam.</strong> The letter argues that the bicam had no power to add projects that neither
              chamber had passed. As the letter says, the Supreme Court <Key>has not ruled directly on such projects</Key>.
            </li>
            <li>
              <strong>All House and Senate additions, except those with papers and a proper review.</strong> The letter says many have{' '}
              <strong>no public papers</strong>. For others, the papers came so late that lawmakers and citizens’ groups had{' '}
              <strong>no time to review them</strong>.
            </li>
          </ul>
        </>
      }
    >
      <Lights />

      <Letter words="A veto." ask={copy.ask} result="projects">
        Reject the projects <strong>added in the bicam</strong>. Also reject <strong>all House and Senate additions</strong>,{' '}
        <Key>except those with papers and a proper review</Key>. Those <strong>would stay</strong>, but their money would be released only
        after checks.
      </Letter>
    </Section>
  );
}
