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
              <strong>House and Senate additions with no papers, or no time to check them.</strong> The letter says many had{' '}
              <strong>no public papers</strong>, and that lawmakers and citizens’ groups had <strong>no time to review</strong> others.
            </li>
          </ul>
        </>
      }
    >
      <Lights />

      <Letter words="A veto." ask={copy.ask} result="projects">
        Reject the projects <strong>added in the bicam</strong>, and the House and Senate additions with{' '}
        <strong>no papers and no review</strong>. Additions with both <Key>would stay</Key>, but the money would be released only after
        checks.
      </Letter>
    </Section>
  );
}
