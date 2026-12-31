import type { RunInput } from './ledgerApi'
import type { InvoiceDifference, InvoiceRun } from './types'

export type ScopeKind = 'school' | 'grades' | 'classes'

export interface RunDraft {
  yearId: number | null
  termId: number | null
  kind: ScopeKind
  gradeIds: number[]
  classIds: number[]
  issuedOn: string
}

export function runErrors(draft: RunDraft): Record<string, string> {
  const errors: Record<string, string> = {}
  if (draft.termId === null) errors.term_id = 'Choose the term.'
  if (draft.kind === 'grades' && draft.gradeIds.length === 0) errors.scope = 'Tick at least one grade.'
  if (draft.kind === 'classes' && draft.classIds.length === 0) errors.scope = 'Tick at least one class.'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.issuedOn)) errors.issued_on = 'Enter the date of the invoices.'
  return errors
}

/** Only for a draft without errors. Without grades or classes the API invoices the whole school. */
export const runInput = (draft: RunDraft): RunInput => ({
  academic_year_id: draft.yearId!,
  term_id: draft.termId!,
  ...(draft.kind === 'grades' && { grade_ids: draft.gradeIds }),
  ...(draft.kind === 'classes' && { class_ids: draft.classIds }),
  issued_on: draft.issuedOn,
})

/** "1 family", "3 families". */
export const countOf = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

export const toggle = (ids: number[], id: number) => (ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id])

/** How far a run is, 0 to 100, or null when nobody knows how many there will be. */
export function runProgress(run: Pick<InvoiceRun, 'status' | 'invoices_count'>, expected: number | null): number | null {
  if (run.status === 'completed') return 100
  if (!expected) return null
  return Math.min(100, Math.round((run.invoices_count * 100) / expected))
}

/** The API raises notes for at most this many pupils at a time. */
export const MAX_ADJUST = 500

/** More, less or both: what raising notes for these pupils will do. */
export function differenceTotals(differences: InvoiceDifference[]): { debit: number; credit: number } {
  let debit = 0
  let credit = 0
  for (const change of differences.flatMap((d) => d.changes)) {
    const by = Math.round(change.to * 100) - Math.round(change.from * 100)
    if (by > 0) debit += by
    else credit -= by
  }
  return { debit, credit }
}
