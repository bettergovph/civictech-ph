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
        heading={<>Some help <strong>follows a rule</strong>. Some can <strong>depend on a referral</strong>.</>}
        intro={<p>When a hospital bill is too big, public money can help. That help can reach you in <strong>two ways</strong>.</p>}
      >
        <Way
          kind="line"
          description="A dashed line starts at a hospital bill and splits in two equal branches. One branch passes a notice board, where a published rule decides. The other passes an office door, where a referral can decide. Both reach the same payment counter."
          start={{ label: 'Your hospital bill', art: 'bill' }}
          left={{ label: 'A published rule decides', small: 'If you qualify, you are covered.', art: 'board' }}
          right={{ label: 'A referral can decide', small: 'Someone, such as a politician’s office, asks an agency to help you.', art: 'door' }}
          end={{ label: 'Help with the bill', art: 'counter' }}
        />

        <TextBlock className="bw-way-after">
          <p>
            A referral on paper is often called a <strong>guarantee letter</strong>. It sends you to an agency or hospital for help paid from
            public funds. <strong>Many people need this aid</strong>, or ayuda, and use it properly.
          </p>
        </TextBlock>
      </Section>
    </>
  );
}
