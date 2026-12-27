import { allocationChoices } from './allocation'
import { creditable, creditableDocuments } from './notes'
import { canRefund, refundOptions, waitingRefunds } from './refunds'
import type { FeeDocument, PaymentAllocation, PaymentDetail, PaymentSplit, SponsorDetail, StudentAccount } from './types'

const amani = { id: 1, full_name: 'Amani', assessment_no: null, class_name: null }
const allocation = (id: number, amount: number, change: Partial<PaymentAllocation>): PaymentAllocation => ({
  id, line_id: null, application_id: null, refund_id: null, document_number: 'INV-1', description: 'Tuition', amount, allocated_on: '2026-01-05', ...change,
})
const line = { line_id: 11, document_number: 'INV-1', category_name: 'Tuition', description: 'Tuition', due_on: '2026-01-31', amount: 10000, outstanding: 4000 }

it('offers what a share pays now again, with charges it has paid in full, but not what was refunded', () => {
  const split: PaymentSplit = {
    id: 5, student: amani, sponsor: null, amount: 9000.5, prepaid: 0,
    allocations: [allocation(1, 6000, { line_id: 11 }), allocation(2, 2000.5, { line_id: 12, description: 'Transport' }), allocation(3, 1000, { refund_id: 8 })],
  }
  const { charges, picks, available } = allocationChoices(split, { lines: [line] })
  expect(charges.map((c) => [c.id, c.max])).toEqual([[11, 10_000_00], [12, 2_000_50]])
  expect(picks).toEqual({ 11: '6000', 12: '2000.50' })
  expect(available).toBe(8_000_50)
})

it('refunds only what is held', () => {
  const account = { student: amani, summary: { prepaid: 0 }, deposits: [{ fee_category_id: 3, name: 'Caution', held: 2000 }, { fee_category_id: 4, name: 'Key', held: 0 }], pending_refunds: [] } as unknown as StudentAccount
  expect(refundOptions({ account }).map((o) => [o.key, o.cents])).toEqual([['deposit-3', 2_000_00]])
  expect(refundOptions({ payment: { id: 7, number: 'RCT-7', unidentified: 500.25 } as PaymentDetail })[0]).toMatchObject({ cents: 50025, body: { source: 'unidentified', fee_payment_id: 7 } })
})

it('does not offer money another request is waiting for', () => {
  const pending = (source: string, amount: number, fee_category_id: number | null = null) => ({ id: amount, source, fee_category_id, amount })
  const account = {
    student: amani, summary: { prepaid: 1000.5 }, deposits: [{ fee_category_id: 3, name: 'Caution', held: 2000 }],
    pending_refunds: [pending('prepayment', 400.25), pending('deposit', 2000, 3)],
  } as unknown as StudentAccount
  expect(refundOptions({ account }).map((o) => [o.key, o.cents, o.waiting])).toEqual([['prepayment', 600_25, 400_25]])
  expect(waitingRefunds(account)).toBe(2_400_25)
  expect(canRefund({ account: { ...account, summary: { ...account.summary, prepaid: 400.25 } } })).toBe(false)
})

it('takes a sponsor’s waiting refunds off what is held', () => {
  const sponsor = (held: number, refunds_waiting: number) => ({ id: 4, name: 'The County', held, refunds_waiting }) as SponsorDetail
  expect(refundOptions({ sponsor: sponsor(1000, 250.5) })[0]).toMatchObject({ cents: 749_50, waiting: 250_50, body: { source: 'sponsor', fee_sponsor_id: 4 } })
  expect(canRefund({ sponsor: sponsor(1000, 1000) })).toBe(false)
})

it('credits paid charges too, and lists a bill still owed first', () => {
  const l = (id: number, amount: number, credited: number, outstanding: number) => ({ id, category_name: null, description: 'Tuition', amount, due_on: null, against_line_id: null, credited, aid: 0, sponsored: 0, paid: 0, outstanding })
  expect(creditable([l(1, 100, 0, 0), l(2, 100, 100, 0), l(3, 100, 40, 60)]).map((c) => [c.id, c.max])).toEqual([[1, 10000], [3, 6000]])
  const d = (id: number, type: string, outstanding: number, status = 'issued') => ({ id, type, status, outstanding }) as FeeDocument
  expect(creditableDocuments([d(9, 'invoice', 0), d(8, 'credit_note', 0), d(7, 'debit_note', 0, 'pending'), d(5, 'opening_balance', 50)]).map((x) => x.id)).toEqual([5, 9])
})
