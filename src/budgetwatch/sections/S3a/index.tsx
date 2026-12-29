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
        description="The dashed line becomes a road. It starts at a sheet with a road drawn on it, bends, and splits in two equal branches. One branch passes the notice board, for projects in the President’s proposal. The other passes the office door, for projects added later. The branches join again and reach an open budget book."
        tap="Follow the road to the 2027 budget bill"
        start={{ label: 'A road project', art: 'sheet' }}
        left={{ label: 'In the President’s proposal', small: 'It is there when the budget reaches Congress.', art: 'board' }}
        right={{ label: 'Added later', small: 'Congress puts it in after the proposal is sent.', art: 'door' }}
        end={{ label: 'The 2027 budget bill', art: 'book' }}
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
