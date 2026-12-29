import type { ReactNode } from 'react';
import { AskBand } from '../../components/AskBand';
import { Fact } from '../../components/Fact';
import { Fork } from '../../components/Fork';
import { Section, TextBlock } from '../../components/Section';
import type { SectionProps } from '../types';

interface S2Props extends SectionProps {
  /** The four-program chart with the paragraph that introduces it. Goes right before the ask line. */
  chart?: ReactNode;
}

export function S2({ copy, chart }: S2Props) {
  return (
    <Section
      id="help"
      heading="Some help follows a rule. Some can depend on a referral."
      intro={<p>When a hospital bill is too big, public money can help. That help can reach you in two ways.</p>}
    >
      <Fork
        className="bw-s2-fork"
        scene={{ height: 250, at: [0, 25, 50, 75, 115] }}
        description="A path starts at a hospital bill and splits in two. One branch passes a notice board, where a published rule decides. The other passes an office door, where a referral can decide. Both reach the same payment counter."
        start={{ label: 'Your hospital bill', art: 'hand-bill' }}
        left={{ label: 'A published rule decides', small: 'If you qualify, you are covered.' }}
        right={{ label: 'A referral can decide', small: 'Someone, such as a politician’s office, asks an agency to help you.' }}
        end={{ label: 'Help with the bill', art: 'payment-counter' }}
      />

      <TextBlock>
        <p>
          A referral on paper is often called a guarantee letter. It sends you to an agency or hospital for help paid from public funds.
          Many people need this aid, or ayuda, and use it properly. The letter’s concern is who chooses. It says aid by referral can be used
          for patronage, meaning help given in return for political support.
        </p>
        <p>
          The 2027 bill bars elected officials from influencing or taking part in the <Fact id="F-144" /> of cash aid. The letter says this
          rule does not mention referrals or guarantee letters. As the letter also says, the Supreme Court has not ruled on guarantee
          letters.
        </p>
      </TextBlock>

      {chart}

      <AskBand words="A rule, not a veto." ask={copy.ask} result="aid">
        Release this aid under published rules, not on a lawmaker’s referral or guarantee letter.
      </AskBand>
    </Section>
  );
}
