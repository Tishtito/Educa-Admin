import { toCents } from './money'
import type { PaymentDetail, StudentAccount } from './types'

export type RefundOf = { account: StudentAccount } | { payment: PaymentDetail }

/** Something that can be given back, and how much of it there is. */
interface RefundOption {
  key: string
  label: string
  cents: number
  body: { source: 'prepayment'; student_id: number } | { source: 'deposit'; student_id: number; fee_category_id: number } | { source: 'unidentified'; fee_payment_id: number }
}

const pupilOptions = (account: StudentAccount): RefundOption[] => [
  ...(account.summary.prepaid > 0 ? [{ key: 'prepayment', label: 'Paid in advance', cents: toCents(account.summary.prepaid), body: { source: 'prepayment' as const, student_id: account.student.id } }] : []),
  ...account.deposits
    .filter((d) => d.held > 0)
    .map((d) => ({ key: `deposit-${d.fee_category_id}`, label: d.name, cents: toCents(d.held), body: { source: 'deposit' as const, student_id: account.student.id, fee_category_id: d.fee_category_id } })),
]

export const canRefund = (account: StudentAccount) => pupilOptions(account).length > 0

export const refundOptions = (of: RefundOf): RefundOption[] =>
  'account' in of
    ? pupilOptions(of.account)
    : [{ key: 'unidentified', label: `Unidentified on ${of.payment.number}`, cents: toCents(of.payment.unidentified), body: { source: 'unidentified', fee_payment_id: of.payment.id } }]
