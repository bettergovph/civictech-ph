import type { Status } from '../status';
import type { StatusCopy } from '../statusCopy';

export interface SectionProps {
  status: Status;
  /** Every string that depends on the budget's status. Do not branch on `status` for wording. */
  copy: StatusCopy;
}
