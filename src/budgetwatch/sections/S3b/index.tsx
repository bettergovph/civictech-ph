import { Key, Whole } from '../../components/Emphasis';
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
          <p>
            Being added is <Key>not proof of wrongdoing</Key>. The letter argues that the bicam had no power to add projects that neither
            chamber had passed. As it also says, the Supreme Court <Key>has not ruled directly on such projects</Key>.
          </p>
          <p>
            The letter says many House and Senate additions have <strong>no public papers</strong>. For others, the papers came so late that
            lawmakers and citizens’ groups had <strong>no time to review them</strong>.
          </p>
        </>
      }
    >
      <Lights />

      <Letter words="A veto." happened={copy.happened?.projects ?? null}>
        <p>{copy.positions.projects}</p>
        <ol>
          <li>
            Projects that <strong>only appeared during the bicam</strong>. These are last-minute insertions that did not go through rigorous
            scrutiny.
          </li>
          <li>
            Projects that are <strong><Whole>non-compliant</Whole> due to lack of supporting documents</strong>. Such projects will likely have issues when it
            comes to execution due to poor planning.
          </li>
        </ol>
        <p>
          In the letter, the second request covers <strong>all House and Senate additions</strong>,{' '}
          <Key>except those with papers and a proper review</Key>. Those would stay, but their money would be released only after checks.
        </p>
      </Letter>
    </Section>
  );
}
