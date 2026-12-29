import { TextLink } from '../../components/Links';
import { Pair, TextBlock } from '../../components/Section';
import { REPORT_ERROR_URL, SOURCES } from '../../config';
import type { SectionProps } from '../types';

/** The reference part. Plain text, all of it open, and the page's line does not reach it. */
export function Notes({ copy }: Pick<SectionProps, 'copy'>) {
  return (
    <section id="about" aria-labelledby="about-heading">
      <TextBlock lane={false} pair={false} className="bw-notes">
        <h2 className="bw-finding" id="about-heading">About this page</h2>

        <Pair lead={<h3 className="bw-notes-title">Who made it</h3>}>
          <p>
            CivicTech Journal is a project of BetterGov.ph, one of the three groups that wrote the letter. This page explains what the letter
            asks. It is not an independent review of the letter, and it is not a government page.
          </p>
        </Pair>

        <Pair lead={<h3 className="bw-notes-title">Where the numbers come from</h3>}>
          <p>
            Project counts and amounts come from BetterGov.ph’s own files, copied from the budget documents. Most amounts for aid programs
            come from the People’s Budget Coalition. Both groups wrote the letter.
          </p>
          <p className="bw-notes-link"><TextLink href={SOURCES.path}>See where the numbers come from</TextLink></p>
        </Pair>

        <Pair lead={<h3 className="bw-notes-title">Full reference for the four-program chart</h3>}>
          <p>
            People’s Budget Coalition, assessment of the 2027 enrolled bill, 29 December 2026, table of budget items and section 4.9.
            BetterGov.ph, 2026 budget data, where Medical Assistance is listed under its earlier name, Medical Assistance to Indigent and
            Financially-Incapacitated Patients (MAIFIP). The letter, pages 11, 24, 26 and 27. For Medical Assistance, also the enrolled bill,{' '}
            <span className="bw-notes-whole">Volume I-A</span>, PDF page 1119. “Enrolled bill” is the official name for the
            final text both chambers approved.
          </p>
        </Pair>

        <Pair lead={<h3 className="bw-notes-title">What is uncertain</h3>}>
          <ul>
            <li>
              The amounts for 2026 and for the President’s proposal have not been checked against the printed official books.
            </li>
            <li>
              BetterGov.ph matches projects by title, place and amount, so some may be in the wrong group. A small share of the House and
              Senate additions may already have been in the President’s proposal.
            </li>
            <li>The legal arguments are the authors’ view.</li>
            <li>{copy.uncertainAmounts}</li>
          </ul>
        </Pair>

        <Pair lead={<h3 className="bw-notes-title">Report an error</h3>}>
          <p>Tell us through the contact form and choose “Correction Request”.</p>
          <p className="bw-notes-link"><TextLink href={REPORT_ERROR_URL}>Report an error</TextLink></p>
        </Pair>
      </TextBlock>
    </section>
  );
}
