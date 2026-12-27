import { formatKes } from '@/lib/format'
import type { AwardInput } from './ledgerApi'
import { fromCents, parseCents } from './money'
import type { Award, Scheme } from './types'

export interface AwardDraft {
  studentId: number | null
  schemeId: number | null
  sponsorId: number | null
  yearId: number | null
  /** Null: every term of the year. */
  termId: number | null
  valueType: 'percent' | 'fixed'
  value: string
  /** None: every fee type. */
  categoryIds: number[]
  reason: string
}

export function awardErrors(draft: AwardDraft, scheme: Scheme | undefined): Record<string, string> {
  const errors: Record<string, string> = {}
  if (draft.studentId === null) errors.student_id = 'Choose the pupil.'
  if (!scheme) errors.fee_scheme_id = 'Choose the scheme.'
  if (scheme?.funding === 'sponsor' && draft.sponsorId === null) errors.fee_sponsor_id = 'Choose the sponsor who pays.'
  if (draft.yearId === null) errors.academic_year_id = 'Choose the year.'
  const value = parseCents(draft.value)
  if (draft.valueType === 'percent' && (value === null || value > 100_00)) errors.value = 'Enter a percentage above 0, up to 100.'
  if (draft.valueType === 'fixed' && value === null) errors.value = 'Enter an amount, for example 5000.'
  if (draft.reason.trim() === '') errors.reason = 'Say why.'
  return errors
}

/** Only for a draft without errors. A sponsor left over from another scheme is not sent: the API refuses it. */
export const awardInput = (draft: AwardDraft, scheme: Scheme): AwardInput => ({
  student_id: draft.studentId!,
  fee_scheme_id: scheme.id,
  ...(scheme.funding === 'sponsor' && { fee_sponsor_id: draft.sponsorId! }),
  academic_year_id: draft.yearId!,
  term_id: draft.termId,
  value_type: draft.valueType,
  value: fromCents(parseCents(draft.value)!),
  category_ids: draft.categoryIds,
  reason: draft.reason.trim(),
})

/** "50% of Tuition", "KES 5,000 a term". */
export function awardValue(award: Pick<Award, 'value_type' | 'value' | 'categories'>): string {
  const value = award.value_type === 'percent' ? `${award.value}%` : `${formatKes(award.value)} a term`
  const of = award.categories.map((c) => c.name).join(', ')
  if (!of) return award.value_type === 'percent' ? `${value} of all fees` : value
  return `${value} ${award.value_type === 'percent' ? 'of' : 'towards'} ${of}`
}
