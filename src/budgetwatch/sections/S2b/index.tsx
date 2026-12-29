import { Key } from '../../components/Emphasis';
import { Fact } from '../../components/Fact';
import { Letter } from '../../components/Letter';
import { Section } from '../../components/Section';
import type { SectionProps } from '../types';
import { Programs } from './Programs';

/** Aid in the budget. The chart can be removed whole: delete its line here, its file, and its rules in S2b.css. */
export function S2b({ copy }: SectionProps) {
  return (
    <Section
      id="aid"
      field="aid"
      heading={<>On aid, the letter’s concern is <strong>who chooses</strong>.</>}
      intro={
        <>
          <p>
            It says aid by referral can be used for patronage, meaning help given in return for political support. What does the 2027 bill
            change?
          </p>
          <ul>
            <li>
              <strong>The Senate finance chair</strong> has said that politicians <strong>may only refer</strong> patients, not sign guarantee
              letters, which promise a hospital payment (reported on 22 December 2026).
            </li>
            <li>
              <strong>The bill’s text</strong> says elected officials may not influence or take part in the <Fact id="F-144" /> of cash aid. It
              tells House and Senate offices to <Fact id="F-588" /> for medical aid.
            </li>
            <li>
              <strong>The letter</strong> says this rule <Key>does not mention referrals or guarantee letters</Key>, which leaves the door open.
              As it also says, <strong>the Supreme Court has not ruled</strong> on guarantee letters.
            </li>
          </ul>
        </>
      }
    >
      <Programs />

      <Letter first words="A rule, not a veto." ask={copy.ask} result="aid">
        Release this aid under <strong>published rules</strong>, not on a lawmaker’s referral or guarantee letter.
      </Letter>
    </Section>
  );
}
