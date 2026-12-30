import { Marked } from '../../components/Emphasis';

/**
 * The turn from two examples to the whole budget. As the reader scrolls, the view rises from the road
 * until both examples are tiny outlines in a wide land: motion/land.ts. The land has no points of light,
 * because further down one light is one real project.
 */
export function SB() {
  return (
    <section id="whole-budget" className="bw-bridge" data-field="wide" aria-labelledby="whole-budget-heading">
      <div className="bw-bridge-land" data-land="" aria-hidden="true">
        <noscript>
          <picture>
            <source media="(min-width: 900px)" srcSet="/budgetwatch/art/land-wide.webp" />
            <img src="/budgetwatch/art/land-narrow.webp" alt="" loading="lazy" />
          </picture>
        </noscript>
      </div>
      <div className="bw-wrap bw-bridge-layout">
        <p className="bw-bridge-before" data-land-words="">Those were two examples.</p>
        <div className="bw-bridge-words" data-land-words="">
          <h2 className="bw-bridge-heading lit-type" id="whole-budget-heading">Now the whole budget.</h2>
          <p className="bw-bridge-say">
            <Marked
              text="The same question, who decides, runs through billions of pesos in aid and thousands of added projects. First aid, then projects."
              strong={['billions of pesos in aid', 'thousands of added projects']}
            />
          </p>
        </div>
      </div>
    </section>
  );
}
