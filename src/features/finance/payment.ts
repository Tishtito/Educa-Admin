import type { PaymentInput } from './ledgerApi'
import { fromCents, parseCents, sum, toCents } from './money'
import { applicationsInput, centsOfPicks, owed, pickErrors, shareErrors, shareSummary, splitsInput, type Charge, type Picks, type PupilCharges, type ShareDraft, type ShareErrors } from './shares'
import type { Guardian, PayerType, PaymentDetail, ReceiptMethod } from './types'

/** A payment as the form holds it. */
export interface PaymentDraft {
  payerType: PayerType
  guardian: Guardian | null
  sponsorId: number | null
  payerName: string
  payerPhone: string
  method: ReceiptMethod | null
  reference: string
  amount: string
  receivedOn: string
  notes: string
  clientKey: string
}

/** Money that leaves a trace must be recorded with it. Cash and the rest may have none. */
export const needsReference = (method: ReceiptMethod | null) => method === 'mpesa' || method === 'bank' || method === 'cheque'

const referenceName: Partial<Record<ReceiptMethod, string>> = { mpesa: 'M-Pesa code', bank: 'bank reference', cheque: 'cheque number' }

/** Which of the API's fields a change to the form puts right. */
export const fieldsOf: Record<keyof PaymentDraft, string[]> = {
  payerType: ['guardian_id', 'fee_sponsor_id', 'payer_name', 'payer_phone'],
  guardian: ['guardian_id'],
  sponsorId: ['fee_sponsor_id'],
  payerName: ['payer_name'],
  payerPhone: ['payer_phone'],
  // Whether a reference is needed, or used already, depends on the method.
  method: ['method', 'reference'],
  reference: ['reference'],
  amount: ['amount'],
  receivedOn: ['received_on'],
  notes: ['notes'],
  clientKey: [],
}

/**
 * Whether the payment answered is the one just sent. It is not when an earlier
 * try was saved without anybody hearing of it, and the form was changed since.
 */
export const isWhatWasSent = (input: PaymentInput, payment: Pick<PaymentDetail, 'amount' | 'method' | 'received_on' | 'reference' | 'splits'>) => {
  const shares = (rows: { id: number | undefined; amount: number }[]) =>
    rows
      .filter((r) => r.id !== undefined)
      .map((r) => `${r.id}:${toCents(r.amount)}`)
      .sort()
      .join()
  return (
    toCents(payment.amount) === toCents(input.amount) &&
    payment.method === input.method &&
    payment.received_on === input.received_on &&
    (payment.reference ?? '') === (input.reference ?? '') &&
    shares(payment.splits.map((s) => ({ id: s.student?.id, amount: s.amount }))) === shares((input.splits ?? []).map((s) => ({ id: s.student_id, amount: s.amount })))
  )
}

export interface PaymentParts {
  form: PaymentDraft
  pupils: PupilCharges[]
  shares: ShareDraft
  /** What the sponsor owes, and what was chosen of it (null: the oldest first). */
  charges: Charge[]
  picks: Picks | null
}

/** Where the money will go, in cents. A sponsor's money is never unidentified: the rest is held for them. */
export function paymentParts({ form, pupils, shares, charges, picks }: PaymentParts) {
  const cents = parseCents(form.amount) ?? 0
  if (form.payerType === 'sponsor') {
    const chosen = picks ? centsOfPicks(picks) : 0
    // Nothing chosen is the same as choosing the oldest.
    const pays = chosen > 0 ? chosen : Math.min(cents, owed(charges))
    return { payerName: null, pupils: [], pays, advance: cents - pays, unidentified: 0 }
  }
  const summary = shareSummary(cents, pupils, shares)
  const given = summary.pupils.filter((p) => p.share > 0)
  return {
    payerName: form.guardian?.name ?? (form.payerName.trim() || null),
    pupils: given,
    pays: sum(given.map((p) => p.pays)),
    advance: sum(given.map((p) => p.advance)),
    unidentified: summary.unidentified,
  }
}

export function paymentErrors({ form, pupils, shares, charges, picks }: PaymentParts): { fields: Record<string, string>; shares: ShareErrors; picks: Record<string, string> } {
  const fields: Record<string, string> = {}
  const cents = parseCents(form.amount)
  if (cents === null) fields.amount = 'Enter an amount, for example 12500 or 12500.50.'
  if (form.method === null) fields.method = 'Choose how it was paid.'
  if (needsReference(form.method) && form.reference.trim() === '') fields.reference = `Enter the ${referenceName[form.method!]}.`
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.receivedOn)) fields.received_on = 'Enter the date it was received.'
  if (form.payerType === 'guardian' && !form.guardian) fields.guardian_id = 'Choose the guardian, or record it as paid by someone else.'
  if (form.payerType === 'sponsor' && form.sponsorId === null) fields.fee_sponsor_id = 'Choose the sponsor.'
  const sponsor = form.payerType === 'sponsor'
  return {
    fields,
    // Without an amount every share would also be wrong; one message is enough.
    shares: sponsor || cents === null ? {} : shareErrors(cents, pupils, shares),
    picks: sponsor && picks && cents !== null ? pickErrors(picks, charges, cents, 'the payment') : {},
  }
}

/** Only for a draft without errors. */
export function paymentInput({ form, pupils, shares, charges, picks }: PaymentParts): PaymentInput {
  const cents = parseCents(form.amount)!
  const text = (value: string) => value.trim() || undefined
  const sponsor = form.payerType === 'sponsor'
  const splits = sponsor ? [] : splitsInput(cents, pupils, shares)
  const applications = sponsor && picks ? applicationsInput(picks, charges) : []
  return {
    client_key: form.clientKey,
    payer_type: form.payerType,
    guardian_id: form.payerType === 'guardian' ? form.guardian?.id : undefined,
    fee_sponsor_id: sponsor ? form.sponsorId! : undefined,
    payer_name: form.payerType === 'other' ? text(form.payerName) : undefined,
    payer_phone: form.payerType === 'other' ? text(form.payerPhone) : undefined,
    method: form.method!,
    reference: text(form.reference),
    amount: fromCents(cents),
    received_on: form.receivedOn,
    notes: text(form.notes),
    splits: splits.length > 0 ? splits : undefined,
    sponsor_allocations: applications.length > 0 ? applications : undefined,
  }
}
