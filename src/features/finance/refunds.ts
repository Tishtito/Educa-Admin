import { sum, toCents } from './money'
import type { PaymentDetail, SponsorDetail, StudentAccount } from './types'

export type RefundOf = { account: StudentAccount } | { payment: PaymentDetail } | { sponsor: SponsorDetail }

/** Something that can be given back, and how much of it there is. */
interface RefundOption {
  key: string
  label: string
  /** Less what other requests are waiting for. */
  cents: number
  waiting: number
  body:
    | { source: 'prepayment'; student_id: number }
    | { source: 'deposit'; student_id: number; fee_category_id: number }
    | { source: 'unidentified'; fee_payment_id: number }
    | { source: 'sponsor'; fee_sponsor_id: number }
}

/** What is asked for and not decided, in cents: all of it, or for one kind of money. */
export const waitingRefunds = (account: StudentAccount, source?: 'prepayment' | 'deposit', categoryId?: number): number =>
  sum(account.pending_refunds.filter((r) => (!source || r.source === source) && (categoryId === undefined || r.fee_category_id === categoryId)).map((r) => toCents(r.amount)))

function pupilOptions(account: StudentAccount): RefundOption[] {
  const student_id = account.student.id
  const option = (key: string, label: string, held: number, waiting: number, body: RefundOption['body']): RefundOption => ({ key, label, cents: Math.max(0, toCents(held) - waiting), waiting, body })
  return [
    option('prepayment', 'Paid in advance', account.summary.prepaid, waitingRefunds(account, 'prepayment'), { source: 'prepayment', student_id }),
    ...account.deposits.map((d) =>
      option(`deposit-${d.fee_category_id}`, d.name, d.held, waitingRefunds(account, 'deposit', d.fee_category_id), { source: 'deposit', student_id, fee_category_id: d.fee_category_id }),
    ),
  ].filter((o) => o.cents > 0)
}

export function refundOptions(of: RefundOf): RefundOption[] {
  if ('account' in of) return pupilOptions(of.account)
  if ('sponsor' in of) {
    const waiting = toCents(of.sponsor.refunds_waiting)
    return [{ key: 'sponsor', label: 'Held for the sponsor', cents: Math.max(0, toCents(of.sponsor.held) - waiting), waiting, body: { source: 'sponsor', fee_sponsor_id: of.sponsor.id } }]
  }
  return [{ key: 'unidentified', label: `Unidentified on ${of.payment.number}`, cents: toCents(of.payment.unidentified), waiting: 0, body: { source: 'unidentified', fee_payment_id: of.payment.id } }]
}

export function refundTitle(of: RefundOf): string {
  if ('account' in of) return `Refund for ${of.account.student.full_name}`
  if ('sponsor' in of) return `Refund to ${of.sponsor.name}`
  return `Refund from ${of.payment.number}`
}

/** Who most likely gets it. */
export function refundPayee(of: RefundOf): string {
  if ('account' in of) return of.account.guardian?.name ?? ''
  if ('sponsor' in of) return of.sponsor.name
  return of.payment.payer_name ?? ''
}

export const canRefund = (of: RefundOf) => refundOptions(of).some((option) => option.cents > 0)
