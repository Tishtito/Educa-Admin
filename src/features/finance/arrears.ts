import { ageBuckets, ageLabel } from './labels'
import { fromCents, sum, toCents } from './money'
import type { AgeBucket, Arrears, ArrearsAmounts, ArrearsGroup, ArrearsRow } from './types'

export const groupLabel: Record<ArrearsGroup, string> = {
  student: 'Pupil',
  guardian: 'Guardian',
  class: 'Class',
  grade: 'Grade',
  stream: 'Stream',
  year: 'Academic year',
  term: 'Term',
  category: 'Fee type',
  age: 'How long overdue',
}

export const groups = Object.keys(groupLabel) as ArrearsGroup[]

/** Whose advance payments are known: they belong to a pupil, not to a term or fee type. */
export const showsPrepaid = (group: ArrearsGroup) => group === 'student' || group === 'guardian'

/** The address filter that opens a row into its pupils. */
const filterOf: Partial<Record<ArrearsGroup, string>> = { guardian: 'guardian', class: 'class', age: 'age', year: 'year', term: 'term', category: 'type' }

/** What to set in the address to open a row: into its pupils, or a grade or stream into its classes. Null when it cannot be opened. */
export function drillDown(group: ArrearsGroup, row: Pick<ArrearsRow, 'key'>): Record<string, string | null> | null {
  if ((group === 'grade' || group === 'stream') && row.key !== null) return { group: 'class', [group]: String(row.key) }
  const filter = filterOf[group]
  // "No guardian recorded", "Not in a class" and "Brought forward" have no id to filter by.
  if (!filter || row.key === null) return null
  return { group: null, [filter]: String(row.key) }
}

const amounts = [...ageBuckets, 'overdue', 'outstanding'] as const

/** Only these rows, added up again. */
const withRows = (arrears: Arrears, rows: ArrearsRow[]): Arrears => ({
  ...arrears,
  rows,
  totals: { ...(Object.fromEntries(amounts.map((name) => [name, fromCents(sum(rows.map((row) => toCents(row[name]))))])) as ArrearsAmounts), students: sum(rows.map((row) => row.students)) },
})

/** The API cannot filter by guardian, grade or stream, so their pupils or classes are picked out here. A pupil or class is in one row only, so the counts add up. */
export const onlyRows = (arrears: Arrears, ids: number[]): Arrears => withRows(arrears, arrears.rows.filter((row) => row.key !== null && ids.includes(Number(row.key))))

/** Pupils with money of one age, showing only that money, so the total is the age's own. */
export const onlyAge = (arrears: Arrears, age: AgeBucket): Arrears =>
  withRows(
    arrears,
    arrears.rows
      .filter((row) => row[age] !== 0)
      .map((row) => ({ ...row, ...(Object.fromEntries(ageBuckets.map((b) => [b, b === age ? row[b] : 0])) as Record<AgeBucket, number>), overdue: age === 'not_due' ? 0 : row[age], outstanding: row[age] })),
  )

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
