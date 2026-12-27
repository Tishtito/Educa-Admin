import { centsText, formatCents, fromCents, optionalCents, sum, toCents } from './money'
import type { OpenLine, SponsorApplication, StudentAccount } from './types'

/**
 * Whose a payment is and what it pays. Everything is in whole cents. The API
 * pays each pupil's oldest charges with whatever is not placed by hand, so the
 * automatic split here follows the same order and nothing is sent for it.
 */

/** A charge money can go to: an open invoice line, or an award a sponsor owes. */
export interface Charge {
  id: number
  label: string
  detail: string
  due_on: string | null
  /** In cents. */
  max: number
}

export interface PupilCharges {
  id: number
  name: string
  charges: Charge[]
}

export interface SplitInput {
  student_id: number
  amount: number
  allocations?: { line_id: number; amount: number }[]
}

export interface SponsorAllocationInput {
  application_id: number
  amount: number
}

/** What was typed, by charge id. */
export type Picks = Record<number, string>

export interface ShareDraft {
  /** By pupil id. Null while the split is automatic. */
  shares: Record<number, string> | null
  /** Pupils whose charges were chosen by hand. */
  picks: Record<number, Picks>
}

export const automatic: ShareDraft = { shares: null, picks: {} }

export const lineCharge = (line: OpenLine): Charge => ({
  id: line.line_id,
  label: line.description,
  detail: line.document_number ?? '',
  due_on: line.due_on,
  max: toCents(line.outstanding),
})

export const pupilCharges = (account: StudentAccount): PupilCharges => ({ id: account.student.id, name: account.student.full_name, charges: account.open_lines.map(lineCharge) })

/** What a sponsor still owes, oldest first: the order the API pays them in. */
export const sponsorCharges = (applications: SponsorApplication[]): Charge[] =>
  [...applications]
    .sort((a, b) => a.applied_on.localeCompare(b.applied_on) || a.id - b.id)
    .map((a) => ({
      id: a.id,
      label: `${a.student.full_name}: ${a.description}`,
      detail: [a.scheme, a.document_number].filter(Boolean).join(' · '),
      due_on: a.applied_on,
      max: toCents(a.amount) - toCents(a.paid),
    }))
    .filter((charge) => charge.max > 0)

export const owed = (charges: Charge[]) => sum(charges.map((c) => c.max))

/** Fills the charges in the order given until the money runs out. */
export function fillInOrder(cents: number, charges: Charge[]): Record<number, number> {
  const filled: Record<number, number> = {}
  let left = cents
  for (const charge of charges) {
    const use = Math.min(left, charge.max)
    if (use <= 0) continue
    filled[charge.id] = use
    left -= use
  }
  return filled
}

/**
 * The oldest charge of any of the pupils first. What is left over is one
 * pupil's advance when there is only one; with several, whose it is would be a
 * guess, so it is left for the person to say.
 */
export function splitOldestFirst(cents: number, pupils: PupilCharges[]): Record<number, number> {
  if (pupils.length === 1) return { [pupils[0].id]: cents }

  const shares: Record<number, number> = Object.fromEntries(pupils.map((p) => [p.id, 0]))
  // A stable sort, so pupils keep their order and each pupil's charges theirs. No due date is oldest, as in the API.
  const all = pupils.flatMap((p) => p.charges.map((charge) => ({ pupil: p.id, charge }))).sort((a, b) => (a.charge.due_on ?? '').localeCompare(b.charge.due_on ?? ''))
  let left = cents
  for (const { pupil, charge } of all) {
    const use = Math.min(left, charge.max)
    shares[pupil] += use
    left -= use
  }
  return shares
}

/** Each pupil's share in cents; NaN for something typed that is not an amount. */
export function shareCents(cents: number, pupils: PupilCharges[], draft: ShareDraft): Record<number, number> {
  if (draft.shares === null) return splitOldestFirst(cents, pupils)
  return Object.fromEntries(pupils.map((p) => [p.id, optionalCents(draft.shares?.[p.id] ?? '')]))
}

/** Typing one share fixes the others where they are, so they do not move under the person's hands. */
export function editShare(cents: number, pupils: PupilCharges[], draft: ShareDraft, pupilId: number, text: string): ShareDraft {
  const current = draft.shares ?? Object.fromEntries(Object.entries(splitOldestFirst(cents, pupils)).map(([id, share]) => [id, centsText(share)]))
  return { ...draft, shares: { ...current, [pupilId]: text } }
}

export interface ShareSummary {
  pupils: { id: number; name: string; share: number; pays: number; advance: number }[]
  /** Not given to anybody. Negative when the shares come to more than the payment. */
  unidentified: number
}

export function shareSummary(cents: number, pupils: PupilCharges[], draft: ShareDraft): ShareSummary {
  const shares = shareCents(cents, pupils, draft)
  const rows = pupils.map((p) => {
    const share = shares[p.id] || 0
    // Chosen charges or not, the rest of a share pays whatever else the pupil owes.
    const pays = Math.min(share, owed(p.charges))
    return { id: p.id, name: p.name, share, pays, advance: share - pays }
  })
  return { pupils: rows, unidentified: cents - sum(rows.map((r) => r.share)) }
}

/** "all", "<pupil>", "<pupil>.charges" or "<pupil>.<charge>". */
export type ShareErrors = Record<string, string>

const NOT_AN_AMOUNT = 'Enter an amount, for example 12500 or 12500.50.'

/** By charge id, and "charges" for all of them together. */
export function pickErrors(picks: Picks, charges: Charge[], available: number, moneyName: string): Record<string, string> {
  const errors: Record<string, string> = {}
  let total = 0
  for (const charge of charges) {
    const cents = optionalCents(picks[charge.id] ?? '')
    if (Number.isNaN(cents)) errors[charge.id] = NOT_AN_AMOUNT
    else if (cents > charge.max) errors[charge.id] = `Only ${formatCents(charge.max)} is left on this.`
    total += cents || 0
  }
  if (total > available) errors.charges = `These come to ${formatCents(total - available)} more than ${moneyName}.`
  return errors
}

export function shareErrors(cents: number, pupils: PupilCharges[], draft: ShareDraft): ShareErrors {
  const errors: ShareErrors = {}
  const shares = shareCents(cents, pupils, draft)
  for (const pupil of pupils) {
    const share = shares[pupil.id]
    if (Number.isNaN(share)) errors[pupil.id] = NOT_AN_AMOUNT
    const picks = draft.picks[pupil.id]
    if (picks) for (const [key, message] of Object.entries(pickErrors(picks, pupil.charges, share || 0, 'this pupil’s share'))) errors[`${pupil.id}.${key}`] = message
  }
  const { unidentified } = shareSummary(cents, pupils, draft)
  if (unidentified < 0) errors.all = `The shares come to ${formatCents(-unidentified)} more than the payment.`
  return errors
}

const pickRows = (picks: Picks, charges: Charge[]) => charges.map((c) => ({ id: c.id, cents: optionalCents(picks[c.id] ?? '') })).filter((row) => row.cents > 0)

/** Only for a draft without errors. Pupils with no share are not sent. */
export function splitsInput(cents: number, pupils: PupilCharges[], draft: ShareDraft): SplitInput[] {
  const shares = shareCents(cents, pupils, draft)
  return pupils
    .filter((p) => shares[p.id] > 0)
    .map((p) => {
      const chosen = pickRows(draft.picks[p.id] ?? {}, p.charges)
      return {
        student_id: p.id,
        amount: fromCents(shares[p.id]),
        ...(chosen.length > 0 && { allocations: chosen.map((row) => ({ line_id: row.id, amount: fromCents(row.cents) })) }),
      }
    })
}

export const linesInput = (picks: Picks, charges: Charge[]) => pickRows(picks, charges).map((row) => ({ line_id: row.id, amount: fromCents(row.cents) }))

export const applicationsInput = (picks: Picks, charges: Charge[]): SponsorAllocationInput[] =>
  pickRows(picks, charges).map((row) => ({ application_id: row.id, amount: fromCents(row.cents) }))

/** The API names a share by its place in what was sent; the form by its pupil. */
export function apiShareErrors(fieldErrors: Record<string, string[]>, sent: SplitInput[]): ShareErrors {
  const errors: ShareErrors = {}
  for (const [key, [message]] of Object.entries(fieldErrors)) {
    if (!message) continue
    const [root, index, field, line] = key.split('.')
    if (root !== 'splits') continue
    const split = sent[Number(index)]
    if (index === undefined || !split) errors.all ??= message
    else if (field === 'allocations') {
      const allocation = split.allocations?.[Number(line)]
      errors[`${split.student_id}.${line !== undefined && allocation ? allocation.line_id : 'charges'}`] ??= message
    } else errors[split.student_id] ??= message
  }
  return errors
}

/** The same for a plain list of allocations: "allocations.2.amount" → the third charge sent. */
export function apiPickErrors(prefix: string, fieldErrors: Record<string, string[]>, sentIds: number[]): Record<string, string> {
  const errors: Record<string, string> = {}
  for (const [key, [message]] of Object.entries(fieldErrors)) {
    if (!message || (key !== prefix && !key.startsWith(`${prefix}.`))) continue
    const index = key.slice(prefix.length + 1).split('.')[0]
    errors[index !== '' && sentIds[Number(index)] !== undefined ? sentIds[Number(index)] : 'charges'] ??= message
  }
  return errors
}

/** Amounts as they are typed. */
export const picksOf = (cents: Record<number, number>): Picks => Object.fromEntries(Object.entries(cents).map(([id, c]) => [id, centsText(c)]))

export const centsOfPicks = (picks: Picks) => sum(Object.values(picks).map((text) => optionalCents(text) || 0))
