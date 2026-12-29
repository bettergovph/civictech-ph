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
            It says aid by referral can be used for patronage, meaning help given in return for political support. The 2027 bill bars elected
            officials from influencing or taking part in the <Fact id="F-144" /> of cash aid. The letter says this rule{' '}
            <Key>does not mention referrals or guarantee letters</Key>. As the letter also says,{' '}
            <strong>the Supreme Court has not ruled</strong> on guarantee letters.
          </p>
          <p>The chart compares the 2026 budget, the President’s 2027 proposal and the bill Congress passed.</p>
        </>
      }
    >
      <Programs />

      <Letter words="A rule, not a veto." ask={copy.ask} result="aid">
        Release this aid under <strong>published rules</strong>, not on a lawmaker’s referral or guarantee letter.
      </Letter>
    </Section>
  );
}
