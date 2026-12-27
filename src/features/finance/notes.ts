import { formatCents, toCents } from './money'
import type { Charge } from './shares'
import type { DocumentLine, FeeDocument } from './types'

/**
 * What may still be taken off a document's charges, paid ones included. Notes
 * waiting for approval also count against it; only the API knows those.
 */
export const creditable = (lines: DocumentLine[]): Charge[] =>
  lines
    .map((l) => ({
      id: l.id,
      label: l.description,
      detail: l.outstanding === 0 ? 'nothing owed now' : `${formatCents(toCents(l.outstanding))} owed`,
      due_on: l.due_on,
      max: toCents(l.amount) - toCents(l.credited),
    }))
    .filter((charge) => charge.max > 0)

/** Documents a credit note can reduce, one that is still owed first. */
export const creditableDocuments = (documents: FeeDocument[]): FeeDocument[] =>
  documents.filter((d) => d.type !== 'credit_note' && d.status === 'issued').sort((a, b) => Number(b.outstanding > 0) - Number(a.outstanding > 0) || b.id - a.id)
