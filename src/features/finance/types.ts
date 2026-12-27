/**
 * TypeScript mirrors of the /finance responses (Educa_Lara docs/finance.md,
 * "Set-up"). Amounts are numbers in shillings, dates YYYY-MM-DD.
 */

/** income is earned; a refundable deposit is held for the family and never counted as revenue. */
export type FeeKind = 'income' | 'refundable_deposit'
export type Residence = 'day' | 'boarding'
export type StructureStatus = 'draft' | 'submitted' | 'approved' | 'superseded'
export type ApprovalStatus = 'pending' | 'approved' | 'rejected'
export type ApprovalType = 'structure' | 'award' | 'note' | 'refund' | 'reversal'

/** A pupil, wherever the finance API names one. */
export interface FinanceStudent {
  id: number
  full_name: string
  assessment_no: string | null
  class_name: string | null
}

export interface FeeCategory {
  id: number
  name: string
  description: string | null
  kind: FeeKind
  sort_order: number
  is_active: boolean
  in_use: boolean
}

export interface StudentCategory {
  id: number
  name: string
  description: string | null
  is_active: boolean
  in_use: boolean
}

export interface FeeProfile {
  student: FinanceStudent
  residence: Residence
  fee_student_category_id: number | null
  /** False until somebody has saved it: billed as a day pupil with no category. */
  is_set: boolean
}

export interface OptionalItem {
  item_key: string
  category_name: string
  description: string | null
  term_id: number
  term_name: string
  amount: number
}

export interface OptionalItems {
  items: OptionalItem[]
  students: { student: FinanceStudent; item_keys: string[] }[]
}

export interface GuardianStudent extends FinanceStudent {
  relationship: string | null
  /** The guardian who is billed for this pupil. */
  is_primary: boolean
}

export interface Guardian {
  id: number
  name: string
  phone: string | null
  email: string | null
  /** May be the same person as another guardian. */
  needs_review: boolean
  students: GuardianStudent[]
}

/** Exactly one of grade_id and class_id is set. */
export interface StructureTarget {
  grade_id: number | null
  class_id: number | null
  name: string
}

export interface FeeStructureSummary {
  id: number
  name: string
  version: number
  status: StructureStatus
  academic_year_id: number
  academic_year: string
  targets: StructureTarget[]
  total: number
  items_count: number
  created_by: string | null
  approved_by: string | null
  approved_at: string | null
  updated_at: string
}

export interface StructureItem {
  id: number
  item_key: string
  fee_category_id: number
  category_name: string
  kind: FeeKind
  term_id: number
  term_name: string
  description: string | null
  amount: number
  due_on: string
  /** Null: day and boarding alike. */
  residence: Residence | null
  /** Null: every pupil category. */
  fee_student_category_id: number | null
  student_category_name: string | null
  is_optional: boolean
}

export interface FeeStructure extends FeeStructureSummary {
  notes: string | null
  previous_id: number | null
  pending_approval_id: number | null
  items: StructureItem[]
}

export interface FinanceApproval {
  id: number
  type: ApprovalType
  subject_id: number
  title: string
  amount: number | null
  reason: string | null
  status: ApprovalStatus
  student: FinanceStudent | null
  requested_by: string | null
  requested_at: string
  decided_by: string | null
  decided_at: string | null
  decision_note: string | null
}
