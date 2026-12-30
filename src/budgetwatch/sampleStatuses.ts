import { STATUS, type Status } from './status';

/**
 * Made-up dates and results for looking at each state in development and for the tests. The build
 * never uses them: only entry-static.tsx renders the published page, and it reads STATUS.
 */
const asOf = '2027-01-15';
const signedOn = '2027-01-04';

export const SAMPLE_STATUSES: Record<string, Status> = {
  current: STATUS,
  before: { state: 'before', asOf: '2026-12-29' },
  checking: { state: 'checking', asOf, signedOn },
  'law-without-signature': { state: 'law-without-signature', asOf, signedOn },
  'law-without-signature-results': {
    state: 'law-without-signature-results', asOf, signedOn, rulesResult: { kind: 'none' }, regionalAmountsPublished: false,
  },
  'law-without-signature-results-rules': {
    state: 'law-without-signature-results', asOf, signedOn, regionalAmountsPublished: true,
    rulesResult: { kind: 'issued', on: '2027-01-12', referrals: true },
  },
  'results-none': {
    state: 'results', asOf, signedOn, vetoResult: 'none', rulesResult: { kind: 'none' }, regionalAmountsPublished: false,
  },
  'results-bicam': {
    state: 'results', asOf, signedOn, vetoResult: 'bicam', rulesResult: { kind: 'none' }, regionalAmountsPublished: false,
    vetoMessageUrl: 'https://example.org/veto-message',
  },
  'results-house-senate': {
    state: 'results', asOf, signedOn, vetoResult: 'house-senate', regionalAmountsPublished: true,
    rulesResult: { kind: 'issued', on: '2027-01-12', referrals: false }, vetoMessageUrl: 'https://example.org/veto-message',
  },
  'results-some': {
    state: 'results', asOf, signedOn, vetoResult: 'some', regionalAmountsPublished: true,
    rulesResult: { kind: 'issued', on: '2027-01-12', referrals: true }, vetoMessageUrl: 'https://example.org/veto-message',
  },
  'results-all': {
    state: 'results', asOf, signedOn, vetoResult: 'all', regionalAmountsPublished: true,
    rulesResult: { kind: 'issued', on: '2027-01-12', referrals: true }, vetoMessageUrl: 'https://example.org/veto-message',
  },
};
