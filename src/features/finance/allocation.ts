import { centsText, sum, toCents } from './money'
import { lineCharge, sponsorCharges, type Charge, type Picks } from './shares'
import type { OpenLine, PaymentSplit, SponsorApplication } from './types'

/**
 * What a share of a payment may pay: everything still open, plus what it pays
 * now, which its replacement frees first.
 */
export function allocationChoices(split: PaymentSplit, open: { lines: OpenLine[] } | { applications: SponsorApplication[] }): { charges: Charge[]; picks: Picks; available: number } {
  const charges = 'lines' in open ? open.lines.map(lineCharge) : sponsorCharges(open.applications)
  const picks: Record<number, number> = {}
  for (const allocation of split.allocations) {
    const id = 'lines' in open ? allocation.line_id : allocation.application_id
    if (id === null) continue
    const cents = toCents(allocation.amount)
    picks[id] = (picks[id] ?? 0) + cents
    const known = charges.find((c) => c.id === id)
    if (known) known.max += cents
    // Fully paid charges are not in the open list.
    else charges.push({ id, label: allocation.description, detail: allocation.document_number ?? '', due_on: null, max: cents })
  }
  // Money refunded out of the share stays refunded.
  const refunded = sum(split.allocations.filter((a) => a.refund_id !== null).map((a) => toCents(a.amount)))
  return { charges, picks: Object.fromEntries(Object.entries(picks).map(([id, cents]) => [id, centsText(cents)])), available: toCents(split.amount) - refunded }
}
