import type { ReactNode } from 'react';
import { Fact } from '../../components/Fact';
import { TextLink } from '../../components/Links';
import { REPORT_ERROR_URL, SOURCES } from '../../config';
import { PHOTOS } from '../../photos';
import type { SectionProps } from '../types';

function Note({ title, children }: { title: string; children: ReactNode }) {
  return <div className="bw-notes-item"><h3 className="bw-notes-title">{title}</h3><div className="bw-text">{children}</div></div>;
}

/** The reference part. Plain text, all of it open, on a still ground. */
export function Notes({ copy }: Pick<SectionProps, 'copy'>) {
  return (
    <section id="about" className="bw-section" data-field="notes" aria-labelledby="about-heading">
      <div className="bw-wrap bw-notes">
        <h2 className="bw-finding" id="about-heading">About this page</h2>

        <Note title="Who made it">
          <p>
            CivicTech Journal is a project of BetterGov.ph, one of the three groups that wrote the letter. The letter is addressed to the
            President and the budget secretary. This page explains what the letter asks. It is <strong>not an independent review</strong> of the letter, and it is not a government page.
          </p>
        </Note>

        <Note title="Where the numbers come from">
          <p>
            Project counts and amounts come from BetterGov.ph’s own files, copied from the budget documents. Most amounts for aid programs
            come from the People’s Budget Coalition. Both groups wrote the letter.
          </p>
          <p className="bw-notes-link"><TextLink href={SOURCES.path}>See where the numbers come from</TextLink></p>
        </Note>

        <Note title="Full reference for the four-program chart">
          <p>
            People’s Budget Coalition, assessment of the 2027 enrolled bill (the final text both chambers approved), 29 December 2026, sections 4.4 and 9.
            BetterGov.ph, 2026 budget data: for PhilHealth, under Budgetary Support to Government Corporations, the item “Additional
            Appropriation in Compliance with the Supreme Court Decision” (<Fact id="F-568" />) and the three other PhilHealth items (<Fact
              id="F-569"
            /> together). Medical Assistance is listed there under its earlier name, Medical Assistance to Indigent and
            Financially-Incapacitated Patients (MAIFIP). The letter, pages 11, 24, 26 and 27. For Medical Assistance, also the enrolled bill,{' '}
            <span className="bw-notes-whole">Volume I-A</span>, PDF page 1119.
          </p>
        </Note>

        <Note title="What officials have said about guarantee letters">
          <p>
            The Senate finance chair said that politicians <strong>may only refer</strong> patients, not sign guarantee letters, which promise a
            hospital payment (Daily Tribune, 22 December 2026). In January 2026 the health secretary was reported to say that politicians’
            guarantee letters are no longer allowed for hospital bills (DZRH, 8 January 2026), but the department’s order of February 2026 does
            not say so. The Senate’s public assistance office describes a guarantee letter on its website as a promise of payment for care in
            public hospitals (assist.senate.gov.ph, undated, read on 30 December 2026). <strong>The Supreme Court has not ruled</strong> on
            guarantee letters, as the letter says. We found no ban on guarantee letters in the text of the 2027 bill (Volumes I-A, I-B, I-C and
            II).
          </p>
        </Note>

        <p className="bw-notes-item bw-note">{copy.statusChecked}</p>

        <Note title="What is uncertain">
          <ul>
            <li>
              The amounts for 2026 and for the President’s proposal have not been checked against the printed official books.
            </li>
            <li>
              BetterGov.ph matches projects by title, place and amount, so some may be in the wrong group. A small share of the House and
              Senate additions may already have been in the President’s proposal.
            </li>
            <li>
              The health department’s order on medical aid is for the 2026 budget. We have read its April 2026 amendment only in a law firm’s
              summary.
            </li>
            <li>The legal arguments are the authors’ view.</li>
            <li>{copy.uncertainAmounts}</li>
          </ul>
        </Note>

        {Object.values(PHOTOS).some(({ show }) => show) && (
          <Note title="Photos">
            <p>
              The credits stand under each photo.
              {PHOTOS.bridge.show && (
                <>
                  {' '}On the Piggatan Bridge: Manila Bulletin, 7 October 2025; GMA News, 8 October 2025; Philippine Daily Inquirer via Asia News
                  Network, 7 October 2025. The overloaded trucks were an early finding of the public works department, whose secretary said the
                  bridge was already rusting and was first retrofitted only in 2016. The department’s own atlas had listed the bridge in good
                  overall condition as of October 2024.
                </>
              )}
            </p>
          </Note>
        )}

        <Note title="Report an error">
          <p>Tell us through the contact form and choose “Correction Request”.</p>
          <p className="bw-notes-link"><TextLink href={REPORT_ERROR_URL}>Report an error</TextLink></p>
        </Note>
      </div>
    </section>
  );
}
