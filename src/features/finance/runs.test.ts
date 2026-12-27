import { differenceTotals, runErrors, runInput, runProgress, toggle, type RunDraft } from './runs'

const draft: RunDraft = { yearId: 1, termId: 11, kind: 'school', gradeIds: [4], classIds: [7], issuedOn: '2026-01-05' }

it('sends only the chosen kind of scope', () => {
  expect(runInput(draft)).toEqual({ academic_year_id: 1, term_id: 11, issued_on: '2026-01-05' })
  expect(runInput({ ...draft, kind: 'grades' })).toMatchObject({ grade_ids: [4] })
  expect(runInput({ ...draft, kind: 'classes' })).toEqual({ academic_year_id: 1, term_id: 11, class_ids: [7], issued_on: '2026-01-05' })
})

it('asks for a term and somebody to invoice', () => {
  expect(runErrors(draft)).toEqual({})
  expect(Object.keys(runErrors({ ...draft, termId: null, kind: 'classes', classIds: [] }))).toEqual(['term_id', 'scope'])
})

it('knows how far a run is only when the preview said how many', () => {
  expect(runProgress({ status: 'running', invoices_count: 30 }, 120)).toBe(25)
  expect(runProgress({ status: 'running', invoices_count: 30 }, null)).toBeNull()
  expect(runProgress({ status: 'completed', invoices_count: 0 }, null)).toBe(100)
})

it('adds up what goes up and what goes down separately', () => {
  const student = { id: 1, full_name: 'Amani', assessment_no: null, class_name: null }
  const change = (from: number, to: number) => ({ description: 'Tuition', from, to })
  expect(differenceTotals([{ student, document_id: 1, number: 'INV-1', invoiced: 0, now: 0, changes: [change(100.1, 200.3), change(50, 0)] }])).toEqual({ debit: 10020, credit: 5000 })
})

it('toggles', () => expect([toggle([1], 2), toggle([1, 2], 1)]).toEqual([[1, 2], [2]]))
