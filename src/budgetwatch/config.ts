/** Fixed details of /budgetwatch. For the budget's status, see status.ts. */
export const PAGE_PATH = '/budgetwatch';
export const PAGE_NAME = 'Budget Watch';

export const LETTER = {
  url: '/budgetwatch/veto-letter-2027-budget.pdf',
  /** Printed beside the button. The build fails if it does not match the file. */
  size: '1.7 MB',
} as const;

export const SOURCE_TRACE_URL = '/budgetwatch/source-trace.pdf';
export const REPORT_ERROR_URL = '/contact';

export const SHARE_IMAGE = {
  url: '/budgetwatch/share.png',
  alt: 'A black line drawing of a path that splits in two. One branch passes a notice board, the other an office door. Both lead to a hospital payment counter.',
} as const;
