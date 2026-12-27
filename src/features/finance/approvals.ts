import type { FinanceApproval } from './types'

/**
 * Where the full record is. Awards and refunds have no page of their own, so
 * they open their list with the row marked: the pupil's, or for unidentified
 * money the refunds with the same status.
 */
export function subjectPath({ type, subject_id: id, student, status }: Pick<FinanceApproval, 'type' | 'subject_id' | 'student' | 'status'>): string {
  const only = student ? `student=${student.id}` : `status=${status}`
  switch (type) {
    case 'structure':
      return `/finance/structures/${id}`
    case 'note':
      return `/finance/invoices/${id}`
    case 'reversal':
      return `/finance/payments/${id}`
    case 'award':
      return `/finance/scholarships/awards?${only}&show=${id}`
    case 'refund':
      return `/finance/refunds?${only}&show=${id}`
  }
}
