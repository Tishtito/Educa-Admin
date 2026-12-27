import { formatKes } from '@/lib/format'
import { parseAmount } from './structure'

/** The API sends shillings; everything added, split or compared here is whole cents. */
export const toCents = (amount: number) => Math.round(amount * 100)

export const fromCents = (cents: number) => cents / 100

export const formatCents = (cents: number) => formatKes(fromCents(cents))

/** What was typed, in cents. Null unless it is an amount above zero with at most two decimals. */
export function parseCents(text: string): number | null {
  const amount = parseAmount(text)
  return amount === null ? null : toCents(amount)
}

/** For an input: "" for nothing, "12500", "12500.50". */
export const centsText = (cents: number) => (cents === 0 ? '' : cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2))

export const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)

/** Blank is nothing; NaN is something that is not an amount. */
export function optionalCents(text: string): number {
  if (/^[\s0.,]*$/.test(text)) return 0
  return parseCents(text) ?? Number.NaN
}
