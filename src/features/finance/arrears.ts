import { ageBuckets, ageLabel } from './labels'
import { fromCents, sum, toCents } from './money'
import type { Arrears, ArrearsAmounts, ArrearsGroup, ArrearsRow } from './types'

export const groupLabel: Record<ArrearsGroup, string> = {
  student: 'Pupil',
  guardian: 'Guardian',
  class: 'Class',
  year: 'Academic year',
  term: 'Term',
  category: 'Fee type',
  age: 'How long overdue',
}

export const groups = Object.keys(groupLabel) as ArrearsGroup[]

/** Whose advance payments are known: they belong to a pupil, not to a term or fee type. */
export const showsPrepaid = (group: ArrearsGroup) => group === 'student' || group === 'guardian'

/** The address filter that opens a row into its pupils. */
const filterOf: Partial<Record<ArrearsGroup, string>> = { guardian: 'guardian', class: 'class', year: 'year', term: 'term', category: 'type' }

/** What to set in the address to see the pupils of a row, or null when it cannot be opened. */
export function drillDown(group: ArrearsGroup, row: Pick<ArrearsRow, 'key'>): Record<string, string | null> | null {
  const filter = filterOf[group]
  // "No guardian recorded", "Not in a class" and "Brought forward" have no id to filter by.
  if (!filter || row.key === null) return null
  return { group: null, [filter]: String(row.key) }
}

const amounts = [...ageBuckets, 'overdue', 'outstanding'] as const

/** The API cannot filter by guardian, so one family is picked out of the pupils here. */
export function onlyPupils(arrears: Arrears, studentIds: number[]): Arrears {
  const rows = arrears.rows.filter((row) => studentIds.includes(Number(row.key)))
  const totals = Object.fromEntries(amounts.map((name) => [name, fromCents(sum(rows.map((row) => toCents(row[name]))))])) as ArrearsAmounts
  return { ...arrears, rows, totals: { ...totals, students: rows.length } }
}

export function arrearsCsv(arrears: Arrears): (string | number | null)[][] {
  const group = arrears.group_by
  const prepaid = showsPrepaid(group)
  const row = (label: string, detail: string | null, phone: string | null, a: ArrearsAmounts, advance: number | null) => [
    label,
    detail,
    ...(prepaid ? [phone] : []),
    a.students,
    ...ageBuckets.map((bucket) => a[bucket]),
    a.overdue,
    a.outstanding,
    ...(prepaid ? [advance] : []),
  ]
  return [
    [groupLabel[group], 'Details', ...(prepaid ? ['Phone'] : []), 'Pupils', ...ageBuckets.map((bucket) => ageLabel[bucket]), 'Overdue', 'Outstanding', ...(prepaid ? ['Paid in advance'] : [])],
    ...arrears.rows.map((r) => row(r.label, r.detail, r.phone ?? null, r, r.prepaid ?? 0)),
    row('Total', `As of ${arrears.as_of}`, null, arrears.totals, prepaid ? fromCents(sum(arrears.rows.map((r) => toCents(r.prepaid ?? 0)))) : null),
  ]
}

/** The API makes at most this many notices or invoices in one PDF. */
export const MAX_PRINT = 200

/** Ids in groups small enough to print. */
export const inPrints = (ids: number[]): number[][] => Array.from({ length: Math.ceil(ids.length / MAX_PRINT) }, (_, i) => ids.slice(i * MAX_PRINT, (i + 1) * MAX_PRINT))
