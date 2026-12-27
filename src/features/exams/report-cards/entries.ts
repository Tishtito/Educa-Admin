import type { ReportEntries, ReportEntryRow } from '@/lib/api/types'

export interface EntryRow {
  remarks: string
  fee: string
}

export const savedRow = (student: Pick<ReportEntryRow, 'class_teacher_remarks' | 'fee_balance'>): EntryRow => ({
  remarks: student.class_teacher_remarks ?? '',
  fee: student.fee_balance === null ? '' : String(student.fee_balance),
})

/**
 * What the finance module says a pupil owes, offered only where no balance has
 * been saved and the cards can still change. It is a suggestion: the card shows
 * nothing until somebody saves it.
 */
export function suggestedFee(student: Pick<ReportEntryRow, 'fee_balance' | 'finance_balance'>, editable: boolean): string | null {
  if (!editable || student.fee_balance !== null || student.finance_balance === null || student.finance_balance === undefined) return null
  return String(student.finance_balance)
}

export const savedRows = (entries: ReportEntries): Record<number, EntryRow> => Object.fromEntries(entries.students.map((s) => [s.enrolment_id, savedRow(s)]))

/** The rows as they open: what is saved, with suggestions in the empty balances. */
export const startingRows = (entries: ReportEntries): Record<number, EntryRow> =>
  Object.fromEntries(
    entries.students.map((s) => {
      const row = savedRow(s)
      return [s.enrolment_id, { ...row, fee: suggestedFee(s, entries.editable) ?? row.fee }]
    }),
  )

/** A fee balance as typed: blank is "none", negative means the family is in credit. */
export function parseFee(value: string): number | null | typeof Number.NaN {
  const trimmed = value.trim().replace(/,/g, '')
  if (trimmed === '') return null
  if (!/^-?\d+(\.\d{1,2})?$/.test(trimmed)) return Number.NaN
  return Number(trimmed)
}

export const sameRow = (a: EntryRow, b: EntryRow) => a.remarks.trim() === b.remarks.trim() && parseFee(a.fee) === parseFee(b.fee)
