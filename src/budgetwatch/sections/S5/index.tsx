import type { ReactNode } from 'react';
import { Key } from '../../components/Emphasis';
import { Panel, Paper } from '../../components/Letter';
import { Section } from '../../components/Section';
import type { SectionProps } from '../types';

function Requests({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Panel scroll="0.85 0.5">
      <div className="bw-s5-group">
        <h3 className="bw-s5-title"><span className="lit-type">{title}</span></h3>
        {children}
      </div>
    </Panel>
  );
}

/**
 * Every request in the letter's voice: the same sheet with one panel for each group, and light on the one
 * the reader has reached. It has no amounts. The request to publish amounts per region is in S4. If S4 is ever cut, it needs an
 * item here.
 */
export function S5({ copy }: SectionProps) {
  return (
    <Section id="requests" field="black" heading={copy.requestsHeading} beside="book">
      <div className="bw-s5-letter">
        <Paper named>
          <Requests title="Veto">
            <ul>
              <li>Projects first seen in the bicam, on BetterGov.ph’s list</li>
              <li>All House and Senate additions, <strong>except those with papers and a proper review</strong></li>
            </ul>
          </Requests>
          <Requests title="Rules and conditions">
            <ul>
              <li>Aid: published rules decide, not a lawmaker’s referral</li>
              <li>
                House and Senate additions with papers and a proper review: they stay, but their money is released only after checks, which
                the letter calls conditional implementation
              </li>
              <li>
                Projects flagged by volunteer reviewers: money held until they are checked. A flag is{' '}
                <Key>a reason to check, not a finding of wrongdoing</Key>
              </li>
              <li>Budgets of Congress and the offices of the President and Vice President: supporting information made public</li>
            </ul>
          </Requests>
          <Requests title="Also in the letter">
            <ul>
              <li>
                A special law to restore money cut from foreign-assisted projects, which are partly paid for with foreign loans, and to fund
                proposals from citizens’ groups
              </li>
              <li>Reforms to open up how the budget is made</li>
            </ul>
          </Requests>
        </Paper>
      </div>
    </Section>
  );
}
