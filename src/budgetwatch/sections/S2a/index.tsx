import { Model } from '../../components/Model';
import { Section, TextBlock } from '../../components/Section';
import { Way } from '../../components/Way';

/** The page's question, and the first of two examples of it. */
export function S2a() {
  return (
    <>
      <section id="who-decides" className="bw-question" data-field="notes" aria-labelledby="who-decides-heading">
        <div className="bw-wrap">
          <h2 className="bw-poster" id="who-decides-heading" data-deep=""><span className="lit-type">Who decides?</span></h2>
          <p className="bw-question-say">
            Two everyday examples show why it matters. They are <strong>simple explanations, not real cases</strong>.
          </p>
          <div className="bw-question-objects"><Model id="board" /><Model id="door" /></div>
        </div>
      </section>

      <Section
        id="help"
        field="help"
        label="Example 1: a hospital bill"
        heading={<>Some help <strong>follows a rule</strong>. Some is decided <strong>case by case</strong>.</>}
        intro={<p>When a hospital bill is too big, public money can help. That help can reach you in <strong>two ways</strong>.</p>}
      >
        <Way
          kind="line"
          description="A dashed line starts at a hospital bill and splits in two equal branches. One branch is an even line and passes a notice board, where a published rule decides. The other is handed on twice and passes an office door, where people decide case by case. Both reach the same payment counter."
          start={{ label: 'Your hospital bill', art: 'bill' }}
          left={{
            label: 'A published rule decides',
            art: 'board',
            steps: [
              'The Universal Health Care Act covers every Filipino under PhilHealth.',
              'The law decides. No one has to refer you.',
              'PhilHealth pays set benefits. In a basic or ward bed, the law allows no co-payment (a fixed fee you pay).',
            ],
          }}
          right={{
            label: 'People decide, case by case',
            tag: 'The letter’s concern: who gets referred',
            art: 'door',
            steps: [
              'You apply yourself, or someone, such as a politician’s office, refers you.',
              'A social worker assesses your need.',
              'The agency decides if it pays, and how much.',
            ],
          }}
          end={{ label: 'Help with the bill', art: 'counter' }}
          sources="Republic Acts 11223 and 11463; DSWD; the 2027 bill, Volume I-A, page 1069."
        />

        <TextBlock className="bw-way-after">
          <p>
            <strong>Many people need this aid</strong>, or ayuda, and use it properly. The three groups’ concern is{' '}
            <strong>the referral</strong>. They say it gives lawmakers <strong>a say in who gets help</strong>.
          </p>
        </TextBlock>
      </Section>
    </>
  );
}
