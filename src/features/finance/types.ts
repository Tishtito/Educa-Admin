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
  /** False until somebody has saved it this year: billed as shown all the same. */
  is_set: boolean
  /** The earlier year the values are carried over from; null when they are this year's own, or a new pupil's defaults. */
  inherited_from: string | null
  /** No longer in the class. Only listed when asked for. */
  has_left: boolean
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

// ---------------------------------------------------------------- billing

export type DocumentType = 'invoice' | 'debit_note' | 'credit_note' | 'opening_balance'
export type DocumentStatus = 'pending' | 'issued' | 'rejected'
export type RunStatus = 'queued' | 'running' | 'completed' | 'failed'
export type Funding = 'school' | 'sponsor'
export type AwardStatus = 'pending' | 'approved' | 'rejected' | 'ended'

export interface FeeDocument {
  id: number
  type: DocumentType
  status: DocumentStatus
  /** Notes have none until they are approved. */
  number: string | null
  /** With the class it was issued in, not the pupil's class today. */
  student: FinanceStudent
  guardian_name: string | null
  term_name: string | null
  total: number
  outstanding: number
  issued_on: string | null
  reason: string | null
}

export interface DocumentLine {
  id: number
  category_name: string | null
  description: string
  amount: number
  due_on: string | null
  against_line_id: number | null
  credited: number
  aid: number
  sponsored: number
  paid: number
  outstanding: number
}

export interface FeeDocumentDetail extends FeeDocument {
  lines: DocumentLine[]
  related_document: { id: number; type: DocumentType; number: string | null } | null
  created_by: string | null
  /** Null when it cannot be emailed; its email is null when the guardian has no usable one. */
  email_to: { name: string; email: string | null } | null
  last_emailed: { status: 'sent' | 'queued' | 'failed'; recipient: string; error: string | null; at: string } | null
}

export interface RunProblem {
  student: FinanceStudent
  reason: string
}

export interface InvoicePreviewRow {
  student: FinanceStudent
  total: number
  aid: number
  lines: { category_name: string | null; description: string; amount: number; due_on: string }[]
}

export interface InvoiceDifference {
  student: FinanceStudent
  document_id: number
  number: string | null
  invoiced: number
  now: number
  changes: { description: string; from: number; to: number }[]
}

export interface InvoicePreview {
  to_invoice: number
  total: number
  already_invoiced: number
  problems: RunProblem[]
  /** The first 100 only. */
  rows: InvoicePreviewRow[]
  differences: InvoiceDifference[]
  /** Of the pupils to invoice, by their guardian. */
  families: number
  families_with_email: number
}

export interface RunEmailCounts {
  asked: boolean
  families: number
  sent: number
  queued: number
  failed: number
  no_email: number
  /** Not emailed yet, or failed, with an address to try. */
  to_send: number
  without_guardian: number
}

export interface RunFamilies {
  families: {
    guardian_id: number
    name: string
    phone: string | null
    email: string | null
    status: 'sent' | 'queued' | 'failed' | 'no_email' | 'none'
    error: string | null
    students: FinanceStudent[]
  }[]
  without_guardian: FinanceStudent[]
}

export interface InvoiceRun {
  id: number
  status: RunStatus
  term_name: string
  scope: { grade_ids: number[]; class_ids: number[] }
  issued_on: string
  invoices_count: number
  skipped_count: number
  total: number
  problems: RunProblem[]
  error: string | null
  requested_by: string | null
  created_at: string
  finished_at: string | null
  /** Only when one run is asked for. */
  emails?: RunEmailCounts
}

export interface PrintBatch {
  id: number
  kind: 'invoices' | 'family_invoices' | 'statements' | 'notices'
  status: RunStatus
  documents_count: number | null
  error: string | null
}

export interface RowError {
  /** From 1, not counting the headings. */
  row: number
  field: string
  message: string
}

export interface ImportAnswer<P> {
  total: number
  valid: number
  errors: RowError[]
  /** The first 25. */
  preview: P[]
  created: number
  committed: boolean
}

export interface OpeningBalancePreview {
  assessment_no: string
  student: FinanceStudent | null
  amount: number | null
}

export interface Scheme {
  id: number
  name: string
  description: string | null
  funding: Funding
  is_active: boolean
  in_use: boolean
}

export interface Sponsor {
  id: number
  name: string
  contact_name: string | null
  phone: string | null
  email: string | null
  is_active: boolean
  in_use: boolean
  owed: number
  paid: number
  balance: number
  /** Paid ahead: not used for any award yet. */
  held: number
}

/** One charge a sponsor has taken over from a family. */
export interface SponsorApplication {
  id: number
  student: FinanceStudent
  scheme: string
  document_number: string | null
  description: string
  amount: number
  paid: number
  applied_on: string
}

export interface SponsorDetail extends Sponsor {
  /** Of what is held, asked to be refunded and not decided. */
  refunds_waiting: number
  applications: SponsorApplication[]
}

export interface Award {
  id: number
  student: FinanceStudent
  scheme: { id: number; name: string; funding: Funding }
  sponsor: { id: number; name: string } | null
  academic_year_id: number
  term_id: number | null
  term_name: string | null
  value_type: 'percent' | 'fixed'
  value: number
  /** None: every fee type. */
  categories: { id: number; name: string }[]
  status: AwardStatus
  reason: string | null
  applied_total: number
  created_by: string | null
  approved_by: string | null
}

// --------------------------------------------------------------- payments

export type PayerType = 'guardian' | 'sponsor' | 'other'
/** The ones a person may choose. */
export type ReceiptMethod = 'cash' | 'bank' | 'cheque' | 'mpesa' | 'other'
/** opening and deposit_transfer are not money received. */
export type PaymentMethod = ReceiptMethod | 'opening' | 'deposit_transfer'
export type PaymentStatus = 'recorded' | 'reversed'

export interface Payment {
  id: number
  number: string
  payer_type: PayerType
  payer_name: string | null
  payer_phone: string | null
  method: PaymentMethod
  reference: string | null
  amount: number
  received_on: string
  status: PaymentStatus
  unidentified: number
  students: string[]
  recorded_by: string | null
  reversal_pending: boolean
}

export interface PaymentAllocation {
  id: number
  /** What it paid: exactly one of these three. */
  line_id: number | null
  application_id: number | null
  refund_id: number | null
  document_number: string | null
  description: string
  amount: number
  allocated_on: string
}

export interface PaymentSplit {
  id: number
  student: FinanceStudent | null
  sponsor: { id: number; name: string } | null
  amount: number
  /** Not used yet: held in advance. */
  prepaid: number
  allocations: PaymentAllocation[]
}

export interface PaymentDetail extends Payment {
  notes: string | null
  reversed_on: string | null
  reversal_reason: string | null
  splits: PaymentSplit[]
}

export interface PaymentImportRow {
  row: number
  received_on: string | null
  amount: number | null
  reference: string
  payer_name: string | null
  payer_phone: string | null
  assessment_no: string | null
  student: { id: number; full_name: string; assessment_no: string | null } | null
  unidentified: boolean
}

export interface PaymentImportAnswer extends ImportAnswer<PaymentImportRow> {
  /** All of them, not only those in the preview. */
  unidentified: PaymentImportRow[]
}

export interface OpenLine {
  line_id: number
  document_number: string | null
  category_name: string | null
  description: string
  due_on: string | null
  amount: number
  outstanding: number
}

export interface StudentAccount {
  student: FinanceStudent
  guardian: { id: number; name: string; phone: string | null; email: string | null } | null
  summary: {
    billed: number
    credited: number
    aid: number
    sponsored: number
    paid: number
    outstanding: number
    overdue: number
    prepaid: number
    /** Outstanding less prepaid. */
    balance: number
    deposits_held: number
  }
  open_lines: OpenLine[]
  deposits: { fee_category_id: number; name: string; held: number }[]
  /** Refunds asked for and not decided: that money is spoken for. */
  pending_refunds: { id: number; source: RefundSource; fee_category_id: number | null; amount: number }[]
}

export type RefundSource = 'prepayment' | 'deposit' | 'unidentified' | 'sponsor'
export type RefundDestination = 'paid_out' | 'fees'

export interface Refund {
  id: number
  number: string | null
  source: RefundSource
  destination: RefundDestination
  student: FinanceStudent | null
  sponsor: { id: number; name: string } | null
  category_name: string | null
  payment_number: string | null
  amount: number
  method: ReceiptMethod | null
  reference: string | null
  paid_to: string | null
  reason: string | null
  status: ApprovalStatus
  refunded_on: string | null
  created_by: string | null
  approved_by: string | null
}

// ---------------------------------------------------------------- reports

export type AgeBucket = 'not_due' | 'd0_30' | 'd31_60' | 'd61_90' | 'd91_180' | 'd180_plus'

export interface Overview {
  billed: number
  credited: number
  aid: number
  collected: number
  /** Deposits used for fees, and credits brought forward put on these bills. Not money collected, but no longer owed. */
  settled_otherwise: number
  outstanding: number
  overdue: number
  /** Collected and settled otherwise, of what is due after credits and aid. Null when nothing is billed. */
  collection_rate: number | null
  /** The next three are the whole school's, now: that money belongs to no term. */
  prepaid: number
  unidentified: number
  deposits_held: number
  sponsors_owe: number
  pending_approvals: number
  ageing: Record<AgeBucket, number>
  by_category: { name: string; billed: number; collected: number }[]
  recent_payments: Pick<Payment, 'id' | 'number' | 'payer_name' | 'method' | 'amount' | 'received_on' | 'status' | 'unidentified' | 'students'>[]
}

export type ArrearsGroup = 'student' | 'guardian' | 'class' | 'grade' | 'stream' | 'year' | 'term' | 'category' | 'age'

export type ArrearsAmounts = Record<AgeBucket | 'overdue' | 'outstanding' | 'students', number>

export interface ArrearsRow extends ArrearsAmounts {
  /** An id, an age bucket, or null for "none recorded". */
  key: number | string | null
  label: string
  detail: string | null
  /** Pupil and guardian rows only. */
  phone?: string | null
  prepaid?: number
}

export interface Arrears {
  as_of: string
  group_by: ArrearsGroup
  rows: ArrearsRow[]
  totals: ArrearsAmounts
}

export interface Revenue {
  from: string
  to: string
  billed_by_category: { id: number; name: string; billed: number; credited: number; aid: number; sponsored: number; net: number }[]
  collected_by_method: { method: ReceiptMethod; amount: number }[]
  /** Null id: balances brought forward. */
  collected_by_category: { id: number | null; name: string; collected: number }[]
  liabilities: { prepaid: number; unidentified: number; deposits_held: number }
  refunds: number
  /** Moved from deposits held to fees: earned in the period, but not received in it. */
  deposits_used_for_fees: number
}

export interface StatementPeriod {
  academic_year_id: number
  academic_year: string
  term_id: number | null
  term_name: string | null
  from: string
  to: string
}

export interface Statement {
  /** A pupil's statement has student; a family's has guardian and students. */
  student?: FinanceStudent
  guardian?: { id: number; name: string; phone: string | null; email: string | null }
  students?: FinanceStudent[]
  period: StatementPeriod
  opening: number
  entries: { date: string; type: string; reference: string | null; description: string; debit: number; credit: number; balance: number }[]
  closing: number
}

export interface NoticeFamily {
  guardian_id: number
  name: string
  phone: string | null
  email: string | null
  students: (FinanceStudent & { balance: number })[]
  balance: number
  overdue: number
  last_sent_on: string | null
}

export interface FinanceSettings {
  payment_instructions: string | null
  reminders: { enabled: boolean; days_before: number; every_days_after: number }
}
