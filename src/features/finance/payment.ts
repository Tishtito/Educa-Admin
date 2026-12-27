import type { PaymentInput } from './ledgerApi'
import { fromCents, parseCents, sum } from './money'
import { applicationsInput, centsOfPicks, owed, pickErrors, shareErrors, shareSummary, splitsInput, type Charge, type Picks, type PupilCharges, type ShareDraft, type ShareErrors } from './shares'
import type { Guardian, PayerType, ReceiptMethod } from './types'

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
