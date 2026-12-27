import { allocationChoices } from './allocation'
import { refundOptions } from './refunds'
import type { PaymentAllocation, PaymentDetail, PaymentSplit, StudentAccount } from './types'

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
  const account = { student: amani, summary: { prepaid: 0 }, deposits: [{ fee_category_id: 3, name: 'Caution', held: 2000 }, { fee_category_id: 4, name: 'Key', held: 0 }] } as unknown as StudentAccount
  expect(refundOptions({ account }).map((o) => [o.key, o.cents])).toEqual([['deposit-3', 2_000_00]])
  expect(refundOptions({ payment: { id: 7, number: 'RCT-7', unidentified: 500.25 } as PaymentDetail })[0]).toMatchObject({ cents: 50025, body: { source: 'unidentified', fee_payment_id: 7 } })
})
