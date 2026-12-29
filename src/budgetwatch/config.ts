/** Fixed details of /budgetwatch. For the budget's status, see status.ts. */
export const PAGE_PATH = '/budgetwatch';
export const PAGE_NAME = 'Budget Watch';

/** The file's size is read from the file itself, and reaches the sections as `letterSize`. */
export const LETTER_URL = '/budgetwatch/veto-letter-2027-budget.pdf';

export const SOURCES = {
  path: '/budgetwatch/sources',
  /** From the opening note of source-trace.md. */
  description:
    'This file shows where the numbers from BetterGov.ph and the People’s Budget Coalition (PBC) come from, and how to check them yourself.',
} as const;

export const REPORT_ERROR_URL = '/contact';

export const SHARE_IMAGE = {
  url: '/budgetwatch/share.png',
  alt: 'A black line drawing of a path that splits in two. One branch passes a notice board, the other an office door. Both lead to a hospital payment counter.',
} as const;
