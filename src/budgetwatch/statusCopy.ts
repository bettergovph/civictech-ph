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

const VETO_RESULT: Record<VetoResult, { line: string; short: string; happened: string }> = {
  none: {
    line: 'none of the added projects',
    short: 'None of the added projects were vetoed.',
    happened: 'The President did not veto any of the added projects on BetterGov.ph’s list.',
  },
  bicam: {
    line: 'only projects added in the bicam',
    short: 'Some of the added projects were vetoed.',
    happened: 'The President vetoed the projects first seen in the bicam, but not the House and Senate additions.',
  },
  'house-senate': {
    line: 'only House and Senate additions',
    short: 'Some of the added projects were vetoed.',
    happened: 'The President vetoed House and Senate additions, but not the projects first seen in the bicam.',
  },
  some: {
    line: 'some of the added projects',
    short: 'Some of the added projects were vetoed.',
    happened:
      'The President vetoed some of the added projects. The letter lists what was asked, and the veto message lists what was decided.',
  },
  all: {
    line: 'the added projects the letter named',
    short: 'The added projects the letter named were vetoed.',
    happened: 'The President vetoed both groups of added projects the letter named.',
  },
};

function rulesResultCopy(rules: RulesResult): { line: string; short: string; happened: string } {
  if (rules.kind === 'none') {
    return {
      line: 'none announced. They can still be issued',
      short: 'No new rule on referrals has been found.',
      happened: 'We have found no new rule on referrals. One can still be issued.',
    };
  }
  const on = formatDate(rules.on);
  return rules.referrals
    ? {
        line: `issued on ${on}`,
        short: 'New rules on aid now cover referrals.',
        happened: `New rules on aid were issued on ${on}, and they cover referrals.`,
      }
    : {
        line: `issued on ${on}, without mention of referrals`,
        short: 'New rules on aid do not mention referrals.',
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
  subhead: string;
  /** What a veto is, and what the letter does not ask for. */
  intro: string;
  /** The results, above the button at the end. Null before the signing, when there is nothing to report. */
  statusLine: { date: string; veto: string; rules: string } | null;
  /** When the budget's status was last checked, and what it was. Always visible, in the notes. */
  statusChecked: string;
  highlights: {
    heading: string;
    /** The words on both sides of "up to" and the amount. */
    amount: readonly [before: string, after: string];
    more: string;
    /** The line above the three calls. */
    calls: string;
  };
  /** The titles on the first letter, in two lines each ("NOT" opens the second line of the second), and the section's name for screen readers. */
  calls: { name: string; asks: readonly [string, string]; doesNotAsk: readonly [string, string]; proposal: string };
  /** The words in the groups' letters that depend on whether they are still asking. */
  positions: { aid: string; projects: string };
  /** The sentence after "What happened:", below each letter. Null while the requests are open. */
  happened: { aid: string; projects: string; regions: string } | null;
  requestsHeading: string;
  next: { heading: string; paragraphs: string[]; vetoMessageUrl?: string };
  /** The last item under "What is uncertain" in the notes. */
  uncertainAmounts: string;
}

const ASKED =
  'Civil society organizations asked President Bongbong Marcos to use his veto powers to remove non-compliant projects in the budget and take steps towards a more equitable financial aid system.';
const ASKED_INTRO = 'A veto rejects items in the budget bill. The letter did not ask for a veto of medical or cash aid.';
const SIGNED_HEADING = 'The President has signed the 2027 budget.';
const UNSIGNED_LAW_HEADING = 'The 2027 budget is law without the President’s signature.';
const CHECKING = 'we are checking the official documents.';
const CHECKING_SHARE_TEXT =
  'A letter asked for a veto of added projects and for rules-based financial aid. We are checking the official documents.';
const EXECUTIVE_ORDER =
  'Rules on aid can still be issued, for example through an executive order, which is an instruction from the President to government agencies.';

const CLOSING_NOTHING_VETOED =
  'The added projects stay in the budget. The letter also asked for checks before money is released, and that can still be done.';
const COMPARE = 'Compare the result with what the letter asked.';
const RESULT_SHARE_TEXT =
  'A letter asked for a veto of added projects and for rules-based financial aid. Here is the result so far.';

const regionsHappened = (published: boolean) =>
  published ? 'We have found these amounts published.' : 'We have not found these amounts published.';

const HIGHLIGHTS_AFTER = {
  amount: ['The groups asked for a veto that could cover', 'in House and Senate additions, in the bill Congress passed.'],
  more: 'They also asked for a special law to use the money a veto frees.',
  calls: 'Civil society organizations called for three things:',
} as const;

/** What the page says once the groups are no longer asking. */
const AFTER = {
  calls: {
    name: 'What they asked for, and what they did not',
    asks: ['What they', 'asked for'],
    doesNotAsk: ['What they did', 'ask for'],
    proposal: 'The groups proposed a level playing field through a rules-based financial aid program.',
  },
  positions: {
    aid: 'The groups lobbied for a more inclusive and rules-based financial aid program under PhilHealth to ensure a level playing field and single point of accountability. Their letter asked for published eligibility rules, with no aid released on a lawmaker’s referral or guarantee letter.',
    projects: 'The groups lobbied for removal of the following:',
  },
  requestsHeading: 'The letter asked for vetoes on projects, rules on aid, and wider reforms.',
  uncertainAmounts:
    'Amounts for 2027 come from the bill Congress passed. They do not show what the President vetoed.',
} as const;
const HAPPENED_CHECKING = { aid: CHECKING, projects: CHECKING, regions: CHECKING };

export function getStatusCopy(status: Status): StatusCopy {
  const asOf = formatDate(status.asOf);

  switch (status.state) {
    case 'before':
      return {
        seo: {
          title: 'Call for veto and reforms: the 2027 budget — CivicTech Journal',
          description:
            'The President has not yet signed the 2027 budget bill. Civil society organizations ask him to remove non-compliant projects and take steps towards a more equitable financial aid system.',
          // Not "not yet signed": social platforms keep old previews after the signing.
          shareTitle: 'Call for veto and reforms: three groups write to the President about the 2027 budget',
          shareText:
            'A letter asks for a veto of projects that lack supporting documents, and for rules-based financial aid. It does not ask to remove cash aid or medical aid.',
        },
        headline: 'Call for veto and reforms',
        subhead:
          'Civil society organizations ask President Bongbong Marcos to use his veto powers to remove non-compliant projects in the budget and take steps towards a more equitable financial aid system.',
        intro: 'A veto rejects items in the budget bill. The letter does not ask for a veto of medical or cash aid.',
        statusLine: null,
        statusChecked: `Budget status checked on ${asOf}: not signed.`,
        highlights: {
          heading: 'The President has not yet signed the 2027 budget bill.',
          amount: ['There is an opportunity for the President to pass a cleaner budget and put', 'to better use.'],
          more: 'That is the most a veto of House and Senate additions in the bill Congress passed could cover. The letter asks for a special law to use the money a veto frees.',
          calls: 'Civil society organizations are calling for three things:',
        },
        calls: {
          name: 'What they are asking for, and what they are not',
          asks: ['What they are', 'asking for'],
          doesNotAsk: ['What they are', 'asking for'],
          proposal: 'The groups are proposing a level playing field through a rules-based financial aid program.',
        },
        positions: {
          aid: 'The groups are lobbying for a more inclusive and rules-based financial aid program under PhilHealth to ensure a level playing field and single point of accountability. Their letter asks for published eligibility rules, with no aid released on a lawmaker’s referral or guarantee letter.',
          projects: 'The groups are lobbying for removal of the following:',
        },
        happened: null,
        requestsHeading: 'The letter asks for vetoes on projects, rules on aid, and wider reforms.',
        next: {
          heading: 'The veto is decided when the President acts on the bill. Rules on aid can come later.',
          paragraphs: [
            'Rules on aid can be set when the budget is signed, or later through an executive order, which is an instruction from the President to government agencies. So even if nothing is vetoed, the request for rules stays open.',
            'We will update this page when the budget is signed.',
          ],
        },
        uncertainAmounts: 'Amounts for 2027 come from the bill Congress passed, not from a signed law.',
      };

    case 'checking':
      return {
        ...AFTER,
        seo: {
          title: 'Call for veto and reforms: the 2027 budget is signed — CivicTech Journal',
          description:
            'The 2027 budget is signed. Civil society organizations had asked for a veto of non-compliant projects and a more equitable financial aid system. We are checking the result.',
          shareTitle: 'Call for veto and reforms: the 2027 budget is signed',
          shareText: CHECKING_SHARE_TEXT,
        },
        headline: 'Call for veto and reforms: the budget is signed',
        highlights: { heading: SIGNED_HEADING, ...HIGHLIGHTS_AFTER },
        subhead: `${ASKED} We are comparing the official documents with what they asked.`,
        intro: ASKED_INTRO,
        statusLine: {
          date: `As of ${asOf}: signed on ${formatDate(status.signedOn)}`,
          veto: 'Veto: checking',
          rules: 'Rules on aid: checking',
        },
        statusChecked: `Budget status checked on ${asOf}: signed on ${formatDate(status.signedOn)}. The results are still being checked.`,
        happened: HAPPENED_CHECKING,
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
          title: 'Call for veto and reforms: law without a signature — CivicTech Journal',
          description:
            'The 2027 budget is now law without the President’s signature. We are checking what this means for the added projects and for financial aid.',
          shareTitle: 'Call for veto and reforms: the 2027 budget is law without a signature',
          shareText: CHECKING_SHARE_TEXT,
        },
        headline: 'Call for veto and reforms: law without a signature',
        highlights: { heading: UNSIGNED_LAW_HEADING, ...HIGHLIGHTS_AFTER },
        subhead: `${ASKED} The budget is now law without his signature. We are checking what that means for both requests.`,
        intro: ASKED_INTRO,
        statusLine: {
          date: `As of ${asOf}: became law on ${formatDate(status.signedOn)}, without a signature`,
          veto: 'Veto: checking',
          rules: 'Rules on aid: checking',
        },
        statusChecked: `Budget status checked on ${asOf}: became law on ${formatDate(status.signedOn)}, without a signature.`,
        happened: HAPPENED_CHECKING,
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
          title: 'Call for veto and reforms: what happened — CivicTech Journal',
          description:
            'The 2027 budget became law without the President’s signature. See what happened to the call for a veto of added projects and for rules-based financial aid.',
          shareTitle: 'Call for veto and reforms: what happened',
          shareText: RESULT_SHARE_TEXT,
        },
        headline: 'Call for veto and reforms: what happened',
        highlights: { heading: UNSIGNED_LAW_HEADING, ...HIGHLIGHTS_AFTER },
        subhead: `${ASKED} The budget is law without his signature. We found no veto of the added projects. ${rules.short}`,
        intro: ASKED_INTRO,
        statusLine: {
          date: `As of ${asOf}: became law on ${formatDate(status.signedOn)}, without a signature`,
          veto: `Veto: ${VETO_RESULT.none.line}`,
          rules: `Rules on aid: ${rules.line}`,
        },
        statusChecked: `Budget status checked on ${asOf}: became law on ${formatDate(status.signedOn)}, without a signature.`,
        happened: { aid: rules.happened, projects: noVeto, regions: regionsHappened(status.regionalAmountsPublished) },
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
          title: 'Call for veto and reforms: what happened — CivicTech Journal',
          description:
            'The 2027 budget is law. See what happened to the call for a veto of added projects and for rules-based financial aid.',
          shareTitle: 'Call for veto and reforms: what happened',
          shareText: RESULT_SHARE_TEXT,
        },
        headline: 'Call for veto and reforms: what happened',
        highlights: { heading: SIGNED_HEADING, ...HIGHLIGHTS_AFTER },
        subhead: `${ASKED} ${veto.short} ${rules.short}`,
        intro: ASKED_INTRO,
        statusLine: {
          date: `As of ${asOf}: signed on ${formatDate(status.signedOn)}`,
          veto: `Veto: ${veto.line}`,
          rules: `Rules on aid: ${rules.line}`,
        },
        statusChecked: `Budget status checked on ${asOf}: signed on ${formatDate(status.signedOn)}.`,
        happened: { aid: rules.happened, projects: veto.happened, regions: regionsHappened(status.regionalAmountsPublished) },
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
