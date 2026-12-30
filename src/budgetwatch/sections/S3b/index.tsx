import { Key, Whole } from '../../components/Emphasis';
import { Fact } from '../../components/Fact';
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
      heading={<>The call covers <strong>two kinds of added projects</strong>.</>}
      intro={
        <>
          <p>
            Being added is <Key>not proof of wrongdoing</Key>. The bicam exists to settle differences between the House and Senate versions. The
            Supreme Court <Key>has not ruled directly on projects that first appear there</Key>.
          </p>
          <p>
            When an agency proposes a project, budget rules ask for papers, such as studies and designs. Of the public works projects the House
            added to its version of the bill, <Fact id="F-108" /> have a development council endorsement on file. House and Senate additions{' '}
            <strong>with papers and a proper review would stay</strong>.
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
          The second item covers <strong>all House and Senate additions</strong>,{' '}
          <Key>except those with papers and a proper review</Key>. Those would stay, but their money would be released only after checks.
        </p>
      </Letter>
    </Section>
  );
}
