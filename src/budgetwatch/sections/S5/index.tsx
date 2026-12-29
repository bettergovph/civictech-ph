import type { ReactNode } from 'react';
import { Lane } from '../../components/Line';
import { Pair, Section } from '../../components/Section';
import type { SectionProps } from '../types';

function Requests({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Pair className="bw-s5-group" lead={<h3 className="bw-s5-title">{title}</h3>}>
      <ul className="bw-s5-list">{children}</ul>
    </Pair>
  );
}

/** Every request in the letter's voice, so the whole section is one band. It has no amounts. */
export function S5({ copy }: SectionProps) {
  return (
    <div className="bw-band bw-s5">
      <Section id="requests" heading={copy.requestsHeading}>
        <div className="bw-s5-groups">
          <Lane />
          <Requests title="Veto">
            <li>Projects first seen in the bicam, on BetterGov.ph’s list</li>
            <li>House and Senate additions with no papers and no review</li>
          </Requests>
          <Requests title="Rules and conditions">
            <li>Aid: published rules decide, not a lawmaker’s referral</li>
            <li>
              Added projects with papers and review: money released only after checks, which the letter calls conditional implementation
            </li>
            <li>Added projects that are not vetoed: amounts per region and per person made public before release</li>
            <li>
              Projects flagged by volunteer reviewers: money held until they are checked. A flag is a reason to check, not a finding of
              wrongdoing
            </li>
            <li>Budgets of Congress and the offices of the President and Vice President: supporting information made public</li>
          </Requests>
          <Requests title="Also in the letter">
            <li>
              A special law to restore money cut from foreign-assisted projects, which are partly paid for with foreign loans, and to fund
              proposals from citizens’ groups
            </li>
            <li>Reforms to open up how the budget is made</li>
          </Requests>
          <Pair className="bw-s5-group" lead={<p className="bw-s5-close">The full letter gives the reasons, and some smaller requests.</p>} />
        </div>
      </Section>
    </div>
  );
}
