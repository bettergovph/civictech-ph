import type { RulesResult, Status, VetoResult } from './status';

/** Every string on the page that depends on the budget's status. Wording is approved copy. */

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/** "2026-12-29" becomes "29 December 2026". Throws on anything that is not a real date. */
export function formatDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso) {
    throw new Error(`budgetwatch: "${iso}" is not a YYYY-MM-DD date`);
  }
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

const VETO_RESULT: Record<VetoResult, { line: string; happened: string }> = {
  none: {
    line: 'none of the added projects',
    happened: 'The President did not veto any of the added projects on BetterGov.ph’s list.',
  },
  bicam: {
    line: 'only projects added in the bicam',
    happened: 'The President vetoed the projects first seen in the bicam, but not the House and Senate additions.',
  },
  'house-senate': {
    line: 'only House and Senate additions',
    happened: 'The President vetoed House and Senate additions, but not the projects first seen in the bicam.',
  },
  some: {
    line: 'some of the added projects',
    happened:
      'The President vetoed some of the added projects. The letter lists what was asked, and the veto message lists what was decided.',
  },
  all: {
    line: 'the added projects the letter named',
    happened: 'The President vetoed both groups of added projects the letter named.',
  },
};

function rulesResultCopy(rules: RulesResult): { line: string; happened: string } {
  if (rules.kind === 'none') {
    return {
      line: 'none announced. They can still be issued',
      happened: 'We have found no new rule on referrals. One can still be issued.',
    };
  }
  const on = formatDate(rules.on);
  return rules.referrals
    ? { line: `issued on ${on}`, happened: `New rules on aid were issued on ${on}, and they cover referrals.` }
    : {
        line: `issued on ${on}, without mention of referrals`,
        happened: `New rules on aid were issued on ${on}. They do not mention referrals.`,
      };
}

export interface StatusSeo {
  title: string;
  description: string;
  shareTitle: string;
  shareText: string;
}

export interface StatusCopy {
  seo: StatusSeo;
  headline: string;
  intro: string;
  statusLine: { date: string; veto: string; rules: string };
  ask: {
    label: string;
    /** The sentence after "What happened:", for each ask line. Null while the request is open. */
    happened: { aid: string; projects: string; regions: string } | null;
  };
  requestsHeading: string;
  next: { heading: string; paragraphs: string[]; vetoMessageUrl?: string };
  /** The last item under "What is uncertain" in the notes. */
  uncertainAmounts: string;
}

const ASKED_INTRO =
  'A letter from three groups asked the President to veto many projects Congress added, and to keep politicians out of aid. A veto is the President’s power to reject items in the budget bill. The letter did not ask for a veto of medical or cash aid.';
const CHECKING = 'we are checking the official documents.';
const CHECKING_SHARE_TEXT =
  'A letter asked for vetoes on added projects and clear rules on aid. We are checking the official documents.';
const EXECUTIVE_ORDER =
  'Rules on aid can still be issued, for example through an executive order, which is an instruction from the President to government agencies.';

const CLOSING_NOTHING_VETOED =
  'The added projects stay in the budget. The letter also asked for checks before money is released, and that can still be done.';
const COMPARE = 'Compare the result with what the letter asked.';
const RESULT_SHARE_TEXT =
  'A letter asked for vetoes on added projects and clear rules on aid. Here is the result so far.';

const regionsHappened = (published: boolean) =>
  published ? 'We have found these amounts published.' : 'We have not found these amounts published.';

const AFTER = {
  requestsHeading: 'The letter asked for vetoes on projects, rules on aid, and wider reforms.',
  uncertainAmounts:
    'Amounts for 2027 come from the bill Congress passed. They do not show what the President vetoed.',
};
const ASKED_LABEL = 'What the letter asked here';
const ASK_CHECKING = {
  label: ASKED_LABEL,
  happened: { aid: CHECKING, projects: CHECKING, regions: CHECKING },
};

export function getStatusCopy(status: Status): StatusCopy {
  const asOf = formatDate(status.asOf);

  switch (status.state) {
    case 'before':
      return {
        seo: {
          title: 'Who decides? A letter on the 2027 budget — CivicTech Journal',
          description:
            'Three groups ask the President to veto many projects Congress added to the 2027 budget, and to keep politicians out of aid. Here is what they mean.',
          shareTitle: 'Who decides? A letter on the 2027 budget',
          shareText:
            'A letter asks the President to veto many added projects and set clear rules on aid. It does not ask for a veto of medical or cash aid.',
        },
        headline:
          'Three groups ask the President to veto many projects Congress added to the 2027 budget, and to keep politicians out of aid',
        intro:
          'A veto is the President’s power to reject items in the budget bill. The letter does not ask for a veto of medical or cash aid. It asks for clear rules on who gets it. Both requests raise one question: who decides?',
        statusLine: {
          date: `As of ${asOf}: not signed`,
          veto: 'Veto: requested',
          rules: 'Rules on aid: requested',
        },
        ask: { label: 'What the letter asks here', happened: null },
        requestsHeading: 'The letter asks for vetoes on projects, rules on aid, and wider reforms.',
        next: {
          heading: 'The veto is decided when the President acts on the bill. Rules on aid can come later.',
          paragraphs: [
            'The President can reject items when signing the budget. Rules on aid can be set at the same time, or later through an executive order, which is an instruction from the President to government agencies. So even if nothing is vetoed, the request for rules stays open.',
            'We will update this page when the budget is signed.',
          ],
        },
        uncertainAmounts: 'Amounts for 2027 come from the bill Congress passed, not from a signed law.',
      };

    case 'checking':
      return {
        ...AFTER,
        seo: {
          title: '2027 budget signed: we are checking the vetoes — CivicTech Journal',
          description:
            'The 2027 budget is signed. We are checking what happened to the projects Congress added and to the rules on aid.',
          shareTitle: 'The 2027 budget is signed. We are checking the vetoes',
          shareText: CHECKING_SHARE_TEXT,
        },
        headline:
          'The 2027 budget is signed. We are checking what happened to the added projects and to the rules on aid',
        intro: ASKED_INTRO,
        statusLine: {
          date: `As of ${asOf}: signed on ${formatDate(status.signedOn)}`,
          veto: 'Veto: checking',
          rules: 'Rules on aid: checking',
        },
        ask: ASK_CHECKING,
        next: {
          heading: 'The budget is signed. The results still need checking.',
          paragraphs: [
            'The signed budget is called the General Appropriations Act, or GAA. We are comparing it and the President’s veto message with BetterGov.ph’s list of added projects. Until that is done, this page will not say what was vetoed.',
            EXECUTIVE_ORDER,
          ],
        },
      };

    case 'law-without-signature':
      return {
        ...AFTER,
        seo: {
          title: '2027 budget becomes law without a signature — CivicTech Journal',
          description:
            'The 2027 budget is now law without the President’s signature. We are checking what this means for the added projects and the rules on aid.',
          shareTitle: 'The 2027 budget is law without a signature',
          shareText: CHECKING_SHARE_TEXT,
        },
        headline:
          'The 2027 budget is now law without the President’s signature. We are checking what this means for the added projects and the rules on aid',
        intro: ASKED_INTRO,
        statusLine: {
          date: `As of ${asOf}: became law on ${formatDate(status.signedOn)}, without a signature`,
          veto: 'Veto: checking',
          rules: 'Rules on aid: checking',
        },
        ask: ASK_CHECKING,
        next: {
          heading: 'The budget is now law without a signature. We are checking what that means.',
          paragraphs: [
            `The President did not sign or reject the bill in the time the Constitution allows, so it became law. We are checking the official documents before we report on the added projects. ${EXECUTIVE_ORDER}`,
          ],
        },
      };

    case 'law-without-signature-results': {
      const rules = rulesResultCopy(status.rulesResult);
      const rulesIssued = status.rulesResult.kind === 'issued';
      const noVeto =
        'The budget became law without the President’s signature. We found no veto of the added projects in the official documents.';
      return {
        ...AFTER,
        seo: {
          title: '2027 budget, law without a signature: what happened to the added projects — CivicTech Journal',
          description:
            'The 2027 budget became law without the President’s signature. See what happened to the projects Congress added, and to the request for rules on aid.',
          shareTitle: 'The 2027 budget is law without a signature. What happened to the added projects',
          shareText: RESULT_SHARE_TEXT,
        },
        headline: rulesIssued
          ? 'The 2027 budget became law without the President’s signature. Here is what happened to the added projects and to the rules on aid'
          : 'The 2027 budget became law without the President’s signature. Here is what happened to the added projects, and what is still open on aid',
        intro: ASKED_INTRO,
        statusLine: {
          date: `As of ${asOf}: became law on ${formatDate(status.signedOn)}, without a signature`,
          veto: `Veto: ${VETO_RESULT.none.line}`,
          rules: `Rules on aid: ${rules.line}`,
        },
        ask: {
          label: ASKED_LABEL,
          happened: { aid: rules.happened, projects: noVeto, regions: regionsHappened(status.regionalAmountsPublished) },
        },
        next: {
          heading: rulesIssued
            ? 'The budget is law without a signature, and new rules on aid are out.'
            : 'The budget is law without a signature. Rules on aid can still come.',
          paragraphs: [`${noVeto} ${rules.happened}`, CLOSING_NOTHING_VETOED, COMPARE],
        },
      };
    }

    case 'results': {
      const veto = VETO_RESULT[status.vetoResult];
      const rules = rulesResultCopy(status.rulesResult);
      const rulesIssued = status.rulesResult.kind === 'issued';
      return {
        ...AFTER,
        seo: {
          title: '2027 budget: what happened to the added projects — CivicTech Journal',
          description:
            'The 2027 budget is law. See what happened to the projects Congress added, and to the request for rules on aid.',
          shareTitle: 'What happened to the projects added to the 2027 budget',
          shareText: RESULT_SHARE_TEXT,
        },
        headline: rulesIssued
          ? 'The 2027 budget is law. Here is what happened to the added projects and to the rules on aid'
          : 'The 2027 budget is law. Here is what happened to the added projects, and what is still open on aid',
        intro: ASKED_INTRO,
        statusLine: {
          date: `As of ${asOf}: signed on ${formatDate(status.signedOn)}`,
          veto: `Veto: ${veto.line}`,
          rules: `Rules on aid: ${rules.line}`,
        },
        ask: {
          label: ASKED_LABEL,
          happened: {
            aid: rules.happened,
            projects: veto.happened,
            regions: regionsHappened(status.regionalAmountsPublished),
          },
        },
        next: {
          heading: rulesIssued
            ? 'The President has acted on the bill, and new rules on aid are out.'
            : 'The veto decision is made. Rules on aid can still come.',
          paragraphs: [
            `${veto.happened} ${rules.happened}`,
            status.vetoResult === 'none'
              ? CLOSING_NOTHING_VETOED
              : 'The letter also asked for checks before money is released for the projects that stay. That can still be done.',
            COMPARE,
          ],
          vetoMessageUrl: status.vetoMessageUrl,
        },
      };
    }
  }
}
