import {
  apiPickErrors,
  apiShareErrors,
  automatic,
  editShare,
  fillInOrder,
  pickErrors,
  shareErrors,
  shareSummary,
  splitOldestFirst,
  splitsInput,
  sponsorCharges,
  type Charge,
  type PupilCharges,
} from './shares'
import { centsText, optionalCents, parseCents } from './money'

const charge = (id: number, max: number, due_on: string | null): Charge => ({ id, label: `Charge ${id}`, detail: '', due_on, max })
const amani: PupilCharges = { id: 1, name: 'Amani', charges: [charge(11, 10_000_00, '2026-01-31'), charge(12, 3_000_00, '2026-02-28')] }
const baraka: PupilCharges = { id: 2, name: 'Baraka', charges: [charge(21, 5_000_50, '2025-09-30'), charge(22, 8_000_00, '2026-01-31')] }

describe('money', () => {
  it('reads and writes whole cents', () => {
    expect(parseCents('12,500.50')).toBe(1250050)
    expect(parseCents('0.29')).toBe(29)
    expect(parseCents('0')).toBeNull()
    expect(optionalCents(' ')).toBe(0)
    expect(optionalCents('0.00')).toBe(0)
    expect(optionalCents('12a')).toBeNaN()
    expect([centsText(0), centsText(1250000), centsText(1250050)]).toEqual(['', '12500', '12500.50'])
  })
})

describe('splitting a payment', () => {
  it('pays the oldest charge of any pupil first', () => {
    // Baraka's old balance, then both January charges in pupil order.
    expect(splitOldestFirst(12_000_00, [amani, baraka])).toEqual({ 1: 6_999_50, 2: 5_000_50 })
    expect(splitOldestFirst(20_000_00, [amani, baraka])).toEqual({ 1: 10_000_00, 2: 10_000_00 })
  })

  it('treats a charge without a due date as the oldest, as the API does', () => {
    const cheche: PupilCharges = { id: 3, name: 'Cheche', charges: [charge(31, 100, null)] }
    expect(splitOldestFirst(100, [amani, cheche])).toEqual({ 1: 0, 3: 100 })
  })

  it('holds a single pupil’s overpayment in advance, but never guesses between two', () => {
    expect(shareSummary(15_000_00, [amani], automatic)).toEqual({ pupils: [{ id: 1, name: 'Amani', share: 15_000_00, pays: 13_000_00, advance: 2_000_00 }], unidentified: 0 })
    expect(shareSummary(30_000_00, [amani, baraka], automatic)).toMatchObject({ unidentified: 3_999_50 })
    expect(shareSummary(500_00, [], automatic).unidentified).toBe(500_00)
  })

  it('keeps the other shares still when one is typed', () => {
    const draft = editShare(12_000_00, [amani, baraka], automatic, 1, '7,000')
    expect(draft.shares).toEqual({ 1: '7,000', 2: '5000.50' })
    expect(shareErrors(12_000_00, [amani, baraka], draft).all).toBe('The shares come to KES 0.50 more than the payment.')
    expect(shareErrors(12_000_00, [amani, baraka], { ...draft, shares: { 1: 'x', 2: '' } })).toHaveProperty('1')
  })

  it('checks charges chosen by hand against what is owed and the share', () => {
    expect(pickErrors({ 11: '10000.01' }, amani.charges, 20_000_00, 'the share')).toEqual({ 11: 'Only KES 10,000 is left on this.' })
    expect(pickErrors({ 11: '600', 12: '500' }, amani.charges, 1_000_00, 'the share')).toEqual({ charges: 'These come to KES 100 more than the share.' })
  })

  it('sends amounts in shillings, without empty shares or untouched charges', () => {
    const draft = { shares: { 1: '3000.50', 2: '0' }, picks: { 1: { 12: '3000', 11: '' } } }
    expect(splitsInput(5_000_00, [amani, baraka], draft)).toEqual([{ student_id: 1, amount: 3000.5, allocations: [{ line_id: 12, amount: 3000 }] }])
    expect(splitsInput(5_000_00, [amani], automatic)).toEqual([{ student_id: 1, amount: 5000 }])
  })

  it('puts the API’s errors on the pupil and charge they are about', () => {
    const sent = [{ student_id: 9, amount: 5, allocations: [{ line_id: 77, amount: 5 }] }]
    expect(apiShareErrors({ 'splits.0.student_id': ['Gone.'], 'splits.0.allocations.0.amount': ['Too much.'], 'splits.0.allocations': ['All too much.'], splits: ['Sum.'], amount: ['No.'] }, sent)).toEqual({
      9: 'Gone.',
      '9.77': 'Too much.',
      '9.charges': 'All too much.',
      all: 'Sum.',
    })
    expect(apiPickErrors('allocations', { 'allocations.1.amount': ['Bad.'], allocations: ['All.'] }, [4, 5])).toEqual({ 5: 'Bad.', charges: 'All.' })
  })
})

describe('sponsors', () => {
  it('lists what is still owed, oldest first', () => {
    const student = { id: 1, full_name: 'Amani', assessment_no: null, class_name: null }
    const row = (id: number, amount: number, paid: number, applied_on: string) => ({ id, student, scheme: 'County', document_number: 'INV-1', description: 'Tuition', amount, paid, applied_on })
    const charges = sponsorCharges([row(3, 100, 100, '2026-01-01'), row(2, 6000, 4000.5, '2026-05-01'), row(1, 50, 0, '2026-01-02')])
    expect(charges.map((c) => [c.id, c.max])).toEqual([[1, 5000], [2, 199950]])
    expect(fillInOrder(60_00, charges)).toEqual({ 1: 5000, 2: 1000 })
  })
})
