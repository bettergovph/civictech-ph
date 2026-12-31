import type { ReactNode } from 'react';
import { Key, Marked } from '../../components/Emphasis';
import { Fact } from '../../components/Fact';
import { Letter } from '../../components/Letter';
import { Photos } from '../../components/Photo';
import { Section } from '../../components/Section';
import type { SectionProps } from '../types';
import { Programs } from './Programs';

/** What the rules of one program say about referrals. The verdict describes the rules, so it is white and not in the concern's colour. */
function Case({ program, verdict, basis, children }: { program: string; verdict: string; basis?: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="bw-case-name">{program}</h3>
      <p className="bw-case-verdict">{verdict}</p>
      <div className="bw-case-rules">
        {basis && <p>{basis}</p>}
        <ul>{children}</ul>
      </div>
    </div>
  );
}

/**
 * The first tale, continued: what two programs' rules say, then the amounts. The chart can be removed whole: delete its
 * line here, its file, and its rules in S2b.css.
 */
export function S2b({ copy }: SectionProps) {
  return (
    <Section
      id="aid"
      field="aid"
      heading={<>Cases in point: <strong>MAIFIP and AICS</strong></>}
      intro={
        <p>
          Specifically regarding referral letters, neither program has entirely eliminated the practice of accepting or requiring
          endorsements under its implementing rules and guidelines.
        </p>
      }
    >
      <div className="bw-wrap bw-cases">
        <Case program="Medical Assistance to Indigent and Financially-Incapacitated Patients (MAIFIP)" verdict="Depends on the implementing office">
          <li>
            One regional office of the health department (DOH), in Cagayan Valley, lists an endorsement letter among the papers applicants may
            be required to submit. The department’s 2026 national order lists no such letter.
          </li>
          <li>Participating hospitals allow patients to apply directly through their medical social workers.</li>
          <li>Requirements should be verified with the specific hospital or DOH office.</li>
        </Case>
        <Case program="Assistance to Individuals in Crisis Situations (AICS)" verdict="Not required, but may be accepted" basis="Based on DSWD statements:">
          <li>Applicants can apply directly to the social welfare department (DSWD).</li>
          <li>
            Referral letters from politicians, barangay officials, civil society organizations or other organizations may be accepted as
            endorsements.
          </li>
          <li>A referral letter does not guarantee approval, priority processing or a higher amount of assistance.</li>
        </Case>
        <p>
          The 2027 bill says elected officials may not influence or take part in the <Fact id="F-144" /> of cash aid. The rule{' '}
          <Key>does not mention referrals</Key>. The bill also tells House and Senate offices to <Fact id="F-588" /> for medical aid.
        </p>
        <p>
          The Senate finance chair said politicians can <strong>only refer</strong> patients, not sign guarantee letters, which promise a
          hospital payment. We found <Key>no ban on guarantee letters</Key> in the text of the bill.
        </p>
        <p className="bw-note bw-cases-sources">
          Sources: Department of Health, Administrative Order 2026-0031 (25 February 2026), section VI; DOH Cagayan Valley office
          (Region 2), MAIFIP page, read on 30 December 2026; the DSWD, as reported by the Daily Tribune on{' '}
          13 November and 28 December 2026; the Senate finance chair, as reported by the Daily Tribune on 22 December 2026; the 2027 bill,
          Volume I-A, page 1069, and Volume I-B, page 744 (section 20), with all four volumes searched for guarantee letters; the letter,
          page 11.
        </p>
      </div>

      <Photos ids={['shelters']} />

      <Programs />

      <Letter words="A level playing field." happened={copy.happened?.aid ?? null}>
        <p>
          <Marked text={copy.positions.aid} strong={['rules-based financial aid program under PhilHealth', 'published eligibility rules', 'no aid released on a lawmaker’s referral or guarantee letter']} />
        </p>
      </Letter>
    </Section>
  );
}
