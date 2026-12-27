import type { StructureInput, StructureItemInput } from './api'
import type { FeeStructure, Residence, StructureItem, StructureTarget } from './types'

/**
 * A fee structure as the editor holds it, and the rules it checks before
 * sending. Item errors use the API's own keys (items.2.amount), so its answers
 * and ours land in the same places.
 */

export interface ItemDraft {
  /** Local identity for React; never sent. */
  key: string
  /** Null until the API has saved the item once. */
  item_key: string | null
  fee_category_id: number | null
  term_id: number | null
  description: string
  amount: string
  due_on: string
  residence: Residence | null
  fee_student_category_id: number | null
  is_optional: boolean
}

export interface StructureDraft {
  academic_year_id: number | null
  name: string
  notes: string
  /** Whole grades and single classes. A class of a chosen grade is not listed too. */
  gradeIds: number[]
  classIds: number[]
  items: ItemDraft[]
}

let nextKey = 0
export const newItemKey = () => `item-${++nextKey}`

export const emptyDraft = (yearId: number | null): StructureDraft => ({ academic_year_id: yearId, name: '', notes: '', gradeIds: [], classIds: [], items: [] })

const present = (value: number | null | undefined): value is number => value !== null && value !== undefined

export const itemDraft = (item: StructureItem): ItemDraft => ({
  key: item.item_key,
  item_key: item.item_key,
  fee_category_id: item.fee_category_id,
  term_id: item.term_id,
  description: item.description ?? '',
  amount: String(item.amount),
  due_on: item.due_on,
  residence: item.residence,
  fee_student_category_id: item.fee_student_category_id,
  is_optional: item.is_optional,
})

export const draftOf = (structure: FeeStructure): StructureDraft => ({
  academic_year_id: structure.academic_year_id,
  name: structure.name,
  notes: structure.notes ?? '',
  gradeIds: structure.targets.map((t) => t.grade_id).filter(present),
  classIds: structure.targets.map((t) => t.class_id).filter(present),
  items: structure.items.map(itemDraft),
})

// ---------------------------------------------------------------- amounts

/** "12,500.50" → 12500.5. Null when it is not a positive amount with at most two decimals. */
export function parseAmount(text: string): number | null {
  const clean = text.replace(/[,\s]/g, '')
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(clean)) return null
  const value = Number(clean)
  return value > 0 ? value : null
}

/** Adds in whole cents, so 0.1 + 0.2 is 0.3. */
export const sumAmounts = (amounts: number[]) => amounts.reduce((cents, amount) => cents + Math.round(amount * 100), 0) / 100

// ----------------------------------------------------------------- totals

export interface ItemAmount {
  fee_category_id: number | null
  term_id: number | null
  amount: number
  residence: Residence | null
  fee_student_category_id: number | null
  is_optional: boolean
}

/** Somebody who pays: a day or boarding pupil, in a pupil category or in none. */
export interface Payer {
  residence: Residence
  categoryId: number | null
}

/**
 * What this pupil is charged, optional items aside. An item for their category
 * replaces the "every pupil" items of the same fee type and term.
 */
export function itemsFor(items: ItemAmount[], { residence, categoryId }: Payer): ItemAmount[] {
  const theirs = items.filter((item) => !item.is_optional && (item.residence === null || item.residence === residence) && (item.fee_student_category_id === null || item.fee_student_category_id === categoryId))
  const slot = (item: ItemAmount) => `${item.fee_category_id}:${item.term_id}`
  const replaced = new Set(theirs.filter((item) => item.fee_student_category_id !== null).map(slot))
  return theirs.filter((item) => item.fee_student_category_id !== null || !replaced.has(slot(item)))
}

const total = (items: ItemAmount[]) => sumAmounts(items.map((item) => item.amount))

export interface TotalsColumn {
  label: string
  total: (items: ItemAmount[]) => number
}

/**
 * There is no single "total": day and boarding pupils pay different amounts,
 * and so do pupil categories. Each has its own column, and only when it says
 * something. Optional items are on top, for the pupils who take them.
 */
export function totalsColumns(items: ItemAmount[], categoryName: (id: number) => string): TotalsColumn[] {
  const required = items.filter((item) => !item.is_optional)
  const split = required.some((item) => item.residence !== null)
  const residences: [Residence, string][] = split
    ? [
        ['day', 'Day pupil'],
        ['boarding', 'Boarder'],
      ]
    : [['day', 'Every pupil']]
  const categories = [...new Set(required.map((item) => item.fee_student_category_id).filter(present))]
  const column = (label: string, payer: Payer): TotalsColumn => ({ label, total: (of) => total(itemsFor(of, payer)) })

  return [
    ...residences.map(([residence, label]) => column(!split && categories.length > 0 ? 'Other pupils' : label, { residence, categoryId: null })),
    ...categories.flatMap((categoryId) => residences.map(([residence, label]) => column(split ? `${categoryName(categoryId)}, ${label.toLowerCase()}` : categoryName(categoryId), { residence, categoryId }))),
    ...(items.some((item) => item.is_optional) ? [{ label: 'Optional', total: (of: ItemAmount[]) => total(of.filter((item) => item.is_optional)) }] : []),
  ]
}

/** Draft items as amounts; one still being typed counts as nothing. */
export const draftAmounts = (items: ItemDraft[]): ItemAmount[] => items.map((item) => ({ ...item, amount: parseAmount(item.amount) ?? 0 }))

// ---------------------------------------------------------------- targets

/** Choosing a whole grade drops its single classes: they are already in it. */
export function toggleGrade(draft: StructureDraft, gradeId: number, classIdsOfGrade: number[]): StructureDraft {
  if (draft.gradeIds.includes(gradeId)) return { ...draft, gradeIds: draft.gradeIds.filter((id) => id !== gradeId) }
  return { ...draft, gradeIds: [...draft.gradeIds, gradeId], classIds: draft.classIds.filter((id) => !classIdsOfGrade.includes(id)) }
}

export function toggleClass(draft: StructureDraft, classId: number): StructureDraft {
  const chosen = draft.classIds.includes(classId)
  return { ...draft, classIds: chosen ? draft.classIds.filter((id) => id !== classId) : [...draft.classIds, classId] }
}

export const targetsLabel = (targets: Pick<StructureTarget, 'name'>[]) => (targets.length === 0 ? 'No classes yet' : targets.map((t) => t.name).join(', '))

// ------------------------------------------------------------- validation

export type DraftErrors = Record<string, string>

export function itemErrors(item: ItemDraft): DraftErrors {
  const errors: DraftErrors = {}
  if (item.fee_category_id === null) errors.fee_category_id = 'Choose the fee type.'
  if (item.term_id === null) errors.term_id = 'Choose the term.'
  if (parseAmount(item.amount) === null) errors.amount = 'Enter an amount, for example 12500 or 12500.50.'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(item.due_on)) errors.due_on = 'Enter the due date.'
  return errors
}

export function draftErrors(draft: StructureDraft): DraftErrors {
  const errors: DraftErrors = {}
  if (draft.academic_year_id === null) errors.academic_year_id = 'Choose the academic year.'
  if (draft.name.trim() === '') errors.name = 'Give it a name, for example “Lower primary 2026”.'
  if (draft.gradeIds.length + draft.classIds.length === 0) errors.targets = 'Choose at least one grade or class.'
  if (draft.items.length === 0) errors.items = 'Add at least one item.'
  draft.items.forEach((item, index) => {
    for (const [field, message] of Object.entries(itemErrors(item))) errors[`items.${index}.${field}`] = message
  })
  return errors
}

/** Everything wrong with one item, whichever field it is about. */
export function errorsOfItem(errors: DraftErrors, index: number): string[] {
  const prefix = `items.${index}`
  return Object.entries(errors)
    .filter(([key]) => key === prefix || key.startsWith(`${prefix}.`))
    .map(([, message]) => message)
}

/** Everything about the targets: the API answers targets, or targets.0.grade_id. */
export const targetError = (errors: DraftErrors) => Object.entries(errors).find(([key]) => key === 'targets' || key.startsWith('targets.'))?.[1]

// ------------------------------------------------------------------- send

/** Only for a draft without errors. */
export function draftInput(draft: StructureDraft): StructureInput {
  return {
    academic_year_id: draft.academic_year_id!,
    name: draft.name.trim(),
    notes: draft.notes.trim() || null,
    targets: [...draft.gradeIds.map((grade_id) => ({ grade_id })), ...draft.classIds.map((class_id) => ({ class_id }))],
    items: draft.items.map(
      (item): StructureItemInput => ({
        ...(item.item_key && { item_key: item.item_key }),
        fee_category_id: item.fee_category_id!,
        term_id: item.term_id!,
        description: item.description.trim() || null,
        amount: parseAmount(item.amount)!,
        due_on: item.due_on,
        residence: item.residence,
        fee_student_category_id: item.fee_student_category_id,
        is_optional: item.is_optional,
      }),
    ),
  }
}

/** Whether the editor holds something the API does not. Local keys do not count. */
export const sameDraft = (a: StructureDraft, b: StructureDraft) => comparable(a) === comparable(b)

const comparable = (draft: StructureDraft) => JSON.stringify({ ...draft, items: draft.items.map((item) => ({ ...item, key: undefined })) })
