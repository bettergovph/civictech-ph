import { Model } from '../../components/Model';
import { Section, TextBlock } from '../../components/Section';
import { Way } from '../../components/Way';

/** The title of both tales, and the first of them. */
export function S2a() {
  return (
    <>
      <section id="two-tales" className="bw-tales" data-field="notes" aria-labelledby="two-tales-heading">
        <div className="bw-wrap">
          <h2 className="bw-poster" id="two-tales-heading" data-deep=""><span className="lit-type">2 tales of injustice</span></h2>
          <div className="bw-tales-words">
            <p className="bw-tales-how">How the status quo is causing injustice and bad governance</p>
            <p className="bw-tales-say">
              These are <strong>the groups’ two tales, as they tell them</strong>. The two scenes are{' '}
              <strong>everyday examples, not real cases</strong>.
            </p>
          </div>
          <div className="bw-tales-objects"><Model id="board" /><Model id="door" /></div>
        </div>
      </section>

      <Section
        id="help"
        field="help"
        label="#1, as the groups tell it"
        heading={<>Current financial aid system <strong>perpetuates patronage politics</strong></>}
        intro={
          <>
            <p>
              When medical bills soar and patients seek aid, they may turn to a politician for a referral. This turns{' '}
              <strong>essential public support</strong> into <strong>a tool for political leverage</strong>.
            </p>
            <p>Patronage means help given in return for political support. Here are the <strong>two ways</strong> help can reach you.</p>
          </>
        }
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
          <p><strong>Many people need this aid</strong>, or ayuda, and use it properly. The groups’ concern is <strong>the referral</strong>.</p>
        </TextBlock>
      </Section>
    </>
  );
}
