import type { ReactNode } from 'react';
import { Key } from '../../components/Emphasis';
import { Fact } from '../../components/Fact';
import { Letter } from '../../components/Letter';
import { Section, TextBlock } from '../../components/Section';
import { Way } from '../../components/Way';
import type { SectionProps } from '../types';

interface S2Props extends SectionProps {
  /** The four-program chart with the paragraph that introduces it. Goes right before the request. */
  chart?: ReactNode;
}

export function S2({ copy, chart }: S2Props) {
  return (
    <Section
      id="help"
      field="help"
      heading={<>Some help <strong>follows a rule</strong>. Some can <strong>depend on a referral</strong>.</>}
      intro={<p>When a hospital bill is too big, public money can help. That help can reach you in <strong>two ways</strong>.</p>}
    >
      <Way
        kind="line"
        description="A path starts at a hospital bill and splits in two. One branch passes a notice board, where a published rule decides. The other passes an office door, where a referral can decide. Both reach the same payment counter."
        start={{ label: 'Your hospital bill', art: 'bill' }}
        left={{ label: 'A published rule decides', small: 'If you qualify, you are covered.', art: 'board' }}
        right={{ label: 'A referral can decide', small: 'Someone, such as a politician’s office, asks an agency to help you.', art: 'door' }}
        end={{ label: 'Help with the bill', art: 'counter' }}
      />

      <TextBlock className="bw-s2-text">
        <p>
          A referral on paper is often called a <strong>guarantee letter</strong>. It sends you to an agency or hospital for help paid from
          public funds. <strong>Many people need this aid</strong>, or ayuda, and use it properly. The letter’s concern is{' '}
          <Key>who chooses</Key>. It says aid by referral can be used for patronage, meaning help given in return for political support.
        </p>
        <p>
          The 2027 bill bars elected officials from influencing or taking part in the <Fact id="F-144" /> of cash aid. The letter says this
          rule <Key>does not mention referrals or guarantee letters</Key>. As the letter also says,{' '}
          <strong>the Supreme Court has not ruled</strong> on guarantee letters.
        </p>
      </TextBlock>

      {chart}

      <Letter words="A rule, not a veto." ask={copy.ask} result="aid">
        Release this aid under <strong>published rules</strong>, not on a lawmaker’s referral or guarantee letter.
      </Letter>
    </Section>
  );
}
