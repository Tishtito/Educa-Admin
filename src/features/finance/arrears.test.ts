import { arrearsCsv, drillDown, inPrints, onlyAge, onlyRows } from './arrears'
import { subjectPath } from './approvals'
import { awardErrors, awardInput, awardValue, type AwardDraft } from './awards'
import type { Arrears, ArrearsAmounts, ArrearsRow, Scheme } from './types'

const amounts = (outstanding: number, students = 1): ArrearsAmounts => ({ students, not_due: 0, d0_30: outstanding, d31_60: 0, d61_90: 0, d91_180: 0, d180_plus: 0, overdue: outstanding, outstanding })
const row = (key: number, label: string, outstanding: number, prepaid = 0): ArrearsRow => ({ key, label, detail: 'T-1 · Grade 4', phone: '0700', prepaid, ...amounts(outstanding) })
const arrears: Arrears = { as_of: '2026-03-31', group_by: 'student', rows: [row(1, 'Amani', 100.1), row(2, 'Baraka', 200.2, 5), row(3, 'Cheche', 100.1)], totals: amounts(400.4, 3) }

describe('arrears', () => {
  it('opens a class or guardian into its pupils, but not what has no id', () => {
    expect(drillDown('class', { key: 7 })).toEqual({ group: null, class: '7' })
    expect(drillDown('guardian', { key: 9 })).toEqual({ group: null, guardian: '9' })
    expect(drillDown('category', { key: 3 })).toEqual({ group: null, type: '3' })
    expect(drillDown('class', { key: null })).toBeNull()
    expect(drillDown('age', { key: 'd0_30' })).toEqual({ group: null, age: 'd0_30' })
    expect(drillDown('grade', { key: 4 })).toEqual({ group: 'class', grade: '4' })
    expect(drillDown('stream', { key: null })).toBeNull()
  })

  it('adds a family up in cents', () => {
    const family = onlyRows(arrears, [1, 2])
    expect(family.rows).toHaveLength(2)
    expect(family.totals).toMatchObject({ students: 2, d0_30: 300.3, outstanding: 300.3 })
  })

  it('shows only the money of one age, so the total is the age’s own', () => {
    const mixed: Arrears = { ...arrears, rows: [{ ...row(1, 'Amani', 100.1), not_due: 50, outstanding: 150.1 }, { ...row(2, 'Baraka', 0), not_due: 7, outstanding: 7 }] }
    const overdue = onlyAge(mixed, 'd0_30')
    expect(overdue.rows.map((r) => [r.key, r.not_due, r.overdue, r.outstanding])).toEqual([[1, 0, 100.1, 100.1]])
    expect(onlyAge(mixed, 'not_due').totals).toMatchObject({ students: 2, overdue: 0, outstanding: 57 })
  })

  it('exports the same columns and totals as the screen', () => {
    const [head, first, , , total] = arrearsCsv(arrears)
    expect(head).toEqual(['Pupil', 'Details', 'Phone', 'Pupils', 'Not due yet', 'Up to 30 days', '31 to 60 days', '61 to 90 days', '91 to 180 days', 'Over 180 days', 'Overdue', 'Outstanding', 'Paid in advance'])
    expect(first).toEqual(['Amani', 'T-1 · Grade 4', '0700', 1, 0, 100.1, 0, 0, 0, 0, 100.1, 100.1, 0])
    expect(total.slice(-3)).toEqual([400.4, 400.4, 5])
    expect(arrearsCsv({ ...arrears, group_by: 'class' })[0]).not.toContain('Phone')
  })

  it('prints notices in groups the API accepts', () => {
    expect(inPrints(Array.from({ length: 450 }, (_, i) => i)).map((g) => g.length)).toEqual([200, 200, 50])
    expect(inPrints([])).toEqual([])
  })
})

describe('awards', () => {
  const school: Scheme = { id: 1, name: 'Bursary', description: null, funding: 'school', is_active: true, in_use: false }
  const draft: AwardDraft = { studentId: 1, schemeId: 1, sponsorId: 4, yearId: 1, termId: null, valueType: 'percent', value: '50', categoryIds: [], reason: 'Need' }

  it('needs a sponsor only when one pays, and never sends one otherwise', () => {
    expect(awardErrors({ ...draft, sponsorId: null }, school)).toEqual({})
    expect(awardErrors({ ...draft, sponsorId: null }, { ...school, funding: 'sponsor' })).toHaveProperty('fee_sponsor_id')
    expect(awardInput(draft, school)).not.toHaveProperty('fee_sponsor_id')
    expect(awardInput(draft, { ...school, funding: 'sponsor' })).toMatchObject({ fee_sponsor_id: 4, value: 50 })
  })

  it('keeps a percentage within 100', () => {
    expect(awardErrors({ ...draft, value: '100.5' }, school)).toHaveProperty('value')
    expect(awardErrors({ ...draft, value: '5000', valueType: 'fixed' }, school)).toEqual({})
  })

  it('says what an award covers', () => {
    expect(awardValue({ value_type: 'percent', value: 50, categories: [] })).toBe('50% of all fees')
    expect(awardValue({ value_type: 'fixed', value: 5000, categories: [{ id: 1, name: 'Tuition' }] })).toBe('KES 5,000 a term towards Tuition')
  })
})

it('links an approval to what it is about', () => {
  const student = { id: 5, full_name: 'Amani', assessment_no: null, class_name: null }
  const path = (type: Parameters<typeof subjectPath>[0]['type'], who: typeof student | null = student) => subjectPath({ type, subject_id: 12, student: who, status: 'pending' })
  expect([path('note'), path('reversal'), path('award'), path('refund'), path('refund', null)]).toEqual([
    '/finance/invoices/12',
    '/finance/payments/12',
    '/finance/scholarships/awards?student=5&show=12',
    '/finance/refunds?student=5&show=12',
    '/finance/refunds?status=pending&show=12',
  ])
})
