import { normaliseHeader, parseCsv } from '@/lib/csv'

/** Matching a spreadsheet's columns to what an import needs, and the rows sent from it. */

export interface ImportField {
  field: string
  label: string
  required: boolean
}

export interface CsvTable {
  header: string[]
  body: string[][]
  /** The line of the first body row in the file, as a spreadsheet shows it. */
  firstLine: number
}

/** Field → column index. */
export type ColumnMap = Record<string, number | null>

/** The API's own limits per request. */
export const MAX_PAYMENT_ROWS = 500
export const MAX_OPENING_ROWS = 2000

export const paymentFields: ImportField[] = [
  { field: 'received_on', label: 'Date received', required: true },
  { field: 'amount', label: 'Amount', required: true },
  { field: 'reference', label: 'Reference', required: true },
  { field: 'assessment_no', label: 'Assessment no.', required: false },
  { field: 'payer_name', label: 'Payer', required: false },
  { field: 'payer_phone', label: 'Payer’s phone', required: false },
]

export const openingFields: ImportField[] = [
  { field: 'assessment_no', label: 'Assessment no.', required: true },
  { field: 'amount', label: 'Balance', required: true },
]

const assessment = {
  assessment_no: 'assessment_no',
  assessment_number: 'assessment_no',
  assessment: 'assessment_no',
  assmt_no: 'assessment_no',
}

/** Headings of bank and M-Pesa statements, and of lists people keep. */
export const paymentAliases: Record<string, string> = {
  ...assessment,
  account: 'assessment_no',
  account_no: 'assessment_no',
  account_number: 'assessment_no',
  a_c_no: 'assessment_no',
  received_on: 'received_on',
  date: 'received_on',
  date_received: 'received_on',
  date_paid: 'received_on',
  payment_date: 'received_on',
  transaction_date: 'received_on',
  value_date: 'received_on',
  completion_time: 'received_on',
  amount: 'amount',
  amount_paid: 'amount',
  paid_in: 'amount',
  credit: 'amount',
  credit_amount: 'amount',
  money_in: 'amount',
  reference: 'reference',
  ref: 'reference',
  ref_no: 'reference',
  reference_no: 'reference',
  reference_number: 'reference',
  receipt_no: 'reference',
  receipt_number: 'reference',
  transaction_id: 'reference',
  transaction_code: 'reference',
  mpesa_code: 'reference',
  payer_name: 'payer_name',
  payer: 'payer_name',
  name: 'payer_name',
  paid_by: 'payer_name',
  depositor: 'payer_name',
  other_party_info: 'payer_name',
  payer_phone: 'payer_phone',
  phone: 'payer_phone',
  phone_number: 'payer_phone',
  msisdn: 'payer_phone',
}

export const openingAliases: Record<string, string> = {
  ...assessment,
  amount: 'amount',
  balance: 'amount',
  opening_balance: 'amount',
  fee_balance: 'amount',
  fees_balance: 'amount',
  balance_brought_forward: 'amount',
  balance_b_f: 'amount',
  arrears: 'amount',
}

/** Statements start with lines about the account; the headings are the first line most of ours are found on. */
export function readTable(text: string, aliases: Record<string, string>): CsvTable | null {
  const rows = parseCsv(text)
  const known = (row: string[]) => new Set(row.map((h) => normaliseHeader(h, aliases)).filter(Boolean)).size
  const top = rows.slice(0, 25)
  const best = Math.max(0, ...top.map(known))
  const at = best >= 2 ? top.findIndex((row) => known(row) === best) : 0
  const body = rows.slice(at + 1)
  return body.length === 0 ? null : { header: rows[at].map((h, i) => h.trim() || `Column ${i + 1}`), body, firstLine: at + 2 }
}

/** The first column with a heading we know, for each field. */
export function guessColumns(header: string[], fields: ImportField[], aliases: Record<string, string>): ColumnMap {
  const found = header.map((h) => normaliseHeader(h, aliases))
  return Object.fromEntries(
    fields.map(({ field }) => {
      const index = found.indexOf(field)
      return [field, index === -1 ? null : index]
    }),
  )
}

export const missingColumns = (map: ColumnMap, fields: ImportField[]) => fields.filter((f) => f.required && map[f.field] === null).map((f) => f.label)

export interface ImportRows {
  rows: Record<string, string>[]
  /** The file line of each row sent. */
  lines: number[]
  /** Statement lines without money received. */
  skipped: number
}

function mappedRows(table: CsvTable, map: ColumnMap): ImportRows {
  const rows = table.body.map((cells) => Object.fromEntries(Object.entries(map).flatMap(([field, index]) => (index === null ? [] : [[field, (cells[index] ?? '').trim()]]))))
  return { rows, lines: rows.map((_, i) => table.firstLine + i), skipped: 0 }
}

/** "21-03-2026 10:22:33" → "21-03-2026": the API takes dates, statements give times. */
export const dateOnly = (value: string) => value.replace(/[T\s]+\d{1,2}:\d{2}.*$/, '')

/** A withdrawal has an empty, zero or negative "Paid in"; only money received is imported. */
const noMoneyIn = (amount: string) => /^-|^[0.,\s]*$/.test(amount)

export function paymentRows(table: CsvTable, map: ColumnMap): ImportRows {
  const { rows, lines } = mappedRows(table, map)
  const kept = rows.map((row, i) => ({ row: { ...row, received_on: dateOnly(row.received_on ?? '') }, line: lines[i] })).filter(({ row }) => !noMoneyIn((row as Record<string, string>).amount ?? ''))
  return { rows: kept.map((k) => k.row), lines: kept.map((k) => k.line), skipped: rows.length - kept.length }
}

export const openingRows = mappedRows

export function tooManyRows(count: number, max: number): string | null {
  if (count <= max) return null
  const files = Math.ceil(count / max)
  return `This file has ${count.toLocaleString('en-KE')} rows, and at most ${max.toLocaleString('en-KE')} can be imported at a time. Split it into ${files} files and import them one after another.`
}
