/**
 * The one switch for /budgetwatch. When the budget's status changes, edit STATUS and nothing else:
 * every headline, status line, page title and share text follows from it (see statusCopy.ts).
 *
 * Use a results state only after a named person has checked the result against the official documents.
 * Dates are Philippine calendar dates, written YYYY-MM-DD.
 */
export type VetoResult = 'none' | 'bicam' | 'house-senate' | 'some' | 'all';

export type RulesResult =
  | { kind: 'none' }
  /** `referrals: false` means the rules were issued but do not mention referrals. */
  | { kind: 'issued'; on: string; referrals: boolean };

export type Status =
  /** Not signed yet. */
  | { state: 'before'; asOf: string }
  /** Signed; the vetoes are being checked. */
  | { state: 'checking'; asOf: string; signedOn: string }
  /** Became law without a signature. `signedOn` is the day it became law. */
  | { state: 'law-without-signature'; asOf: string; signedOn: string }
  /** Became law without a signature, and the results are known. There is no veto message. If the
   *  official documents do show a veto, stay in `law-without-signature` until a person has looked. */
  | {
      state: 'law-without-signature-results';
      asOf: string;
      signedOn: string;
      rulesResult: RulesResult;
      /** Whether amounts per region and per person were found published. */
      regionalAmountsPublished: boolean;
    }
  /** Signed, and the results are known. */
  | {
      state: 'results';
      asOf: string;
      signedOn: string;
      vetoResult: VetoResult;
      rulesResult: RulesResult;
      /** The official veto message. Leave it out if there is none. */
      vetoMessageUrl?: string;
      /** Whether amounts per region and per person were found published. */
      regionalAmountsPublished: boolean;
    };

export const STATUS: Status = { state: 'before', asOf: '2026-12-29' };
