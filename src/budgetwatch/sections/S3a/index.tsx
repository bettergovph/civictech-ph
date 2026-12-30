import { Section, TextBlock } from '../../components/Section';
import { Way } from '../../components/Way';

/** The second example: the same question, about something that gets built. */
export function S3a() {
  return (
    <Section
      id="road"
      field="road"
      label="Example 2: a road project"
      heading={<>A project can start <strong>in the President’s proposal</strong>, or be <strong>added later</strong>.</>}
      intro={
        <p>
          The same question applies to a road, a health center or an irrigation canal. <strong>Who put it in the budget</strong>, and{' '}
          <strong>could anyone check it first</strong>?
        </p>
      }
    >
      <Way
        kind="road"
        description="The dashed line becomes a road. It starts at a sheet with a road drawn on it, bends, and splits in two equal branches. One branch passes the notice board, for projects in the President’s proposal. The other passes the office door, for projects added later, whose pieces are put in one after another. The branches join again and reach an open budget book."
        tap="Follow the road to the 2027 budget bill"
        start={{ label: 'A road project', art: 'sheet' }}
        left={{
          label: 'In the President’s proposal',
          art: 'board',
          steps: [
            'An agency proposes it.',
            'Budget rules ask for papers, such as studies and designs, and for a regional review where one applies.',
            'It is there when the budget reaches Congress.',
          ],
        }}
        right={{
          label: 'Added later',
          tag: 'The letter objects to some of these',
          art: 'door',
          steps: [
            'The House, the Senate or the bicam puts it in.',
            'The letter says it skips the planning and costing that agencies do.',
            'It arrives while Congress is changing the budget.',
          ],
        }}
        end={{ label: 'The 2027 budget bill', art: 'book' }}
        sources="budget department memoranda 156 and 157; the letter, Table 2."
      />

      <TextBlock className="bw-way-after">
        <p>
          <strong>Congress may change the President’s proposal.</strong> A project it puts in is often called an insertion. Here we call it an{' '}
          <strong>added project</strong>.
        </p>
      </TextBlock>
    </Section>
  );
}
