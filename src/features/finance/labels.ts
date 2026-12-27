import type {
  AgeBucket,
  ApprovalStatus,
  ApprovalType,
  AwardStatus,
  DocumentStatus,
  DocumentType,
  FeeKind,
  Funding,
  PaymentMethod,
  ReceiptMethod,
  RefundDestination,
  RefundSource,
  Residence,
  RunStatus,
  StructureStatus,
} from './types'

type BadgeVariant = 'default' | 'secondary' | 'destructive' | 'outline'

export const feeKindLabel: Record<FeeKind, string> = { income: 'Fee', refundable_deposit: 'Refundable deposit' }

export const residenceLabel: Record<Residence, string> = { day: 'Day', boarding: 'Boarding' }

export const structureStatus: Record<StructureStatus, { label: string; variant: BadgeVariant }> = {
  draft: { label: 'Draft', variant: 'outline' },
  submitted: { label: 'Waiting for approval', variant: 'default' },
  approved: { label: 'Approved', variant: 'secondary' },
  superseded: { label: 'Replaced', variant: 'outline' },
}

export const approvalTypeLabel: Record<ApprovalType, string> = {
  structure: 'Fee structure',
  award: 'Scholarship or bursary',
  note: 'Debit or credit note',
  refund: 'Refund',
  reversal: 'Payment reversal',
}

export const approvalStatus: Record<ApprovalStatus, { label: string; variant: BadgeVariant }> = {
  pending: { label: 'Waiting', variant: 'default' },
  approved: { label: 'Approved', variant: 'secondary' },
  rejected: { label: 'Rejected', variant: 'destructive' },
}

export const documentTypeLabel: Record<DocumentType, string> = {
  invoice: 'Invoice',
  debit_note: 'Debit note',
  credit_note: 'Credit note',
  opening_balance: 'Balance brought forward',
}

export const documentStatus: Record<DocumentStatus, { label: string; variant: BadgeVariant }> = {
  pending: { label: 'Waiting for approval', variant: 'default' },
  issued: { label: 'Issued', variant: 'secondary' },
  rejected: { label: 'Rejected', variant: 'destructive' },
}

export const runStatus: Record<RunStatus, { label: string; variant: BadgeVariant }> = {
  queued: { label: 'Queued', variant: 'outline' },
  running: { label: 'Issuing', variant: 'default' },
  completed: { label: 'Done', variant: 'secondary' },
  failed: { label: 'Failed', variant: 'destructive' },
}

export const fundingLabel: Record<Funding, string> = { school: 'The school', sponsor: 'A sponsor' }

export const awardStatus: Record<AwardStatus, { label: string; variant: BadgeVariant }> = {
  pending: { label: 'Waiting for approval', variant: 'default' },
  approved: { label: 'Active', variant: 'secondary' },
  rejected: { label: 'Rejected', variant: 'destructive' },
  ended: { label: 'Ended', variant: 'outline' },
}

export const receiptMethodLabel: Record<ReceiptMethod, string> = { cash: 'Cash', mpesa: 'M-Pesa', bank: 'Bank', cheque: 'Cheque', other: 'Other' }

export const paymentMethodLabel: Record<PaymentMethod, string> = {
  ...receiptMethodLabel,
  opening: 'Brought forward',
  deposit_transfer: 'Deposit used for fees',
}

export const refundSourceLabel: Record<RefundSource, string> = { prepayment: 'Paid in advance', deposit: 'Deposit', unidentified: 'Unidentified money', sponsor: 'Held for a sponsor' }

export const refundDestinationLabel: Record<RefundDestination, string> = { paid_out: 'Paid out', fees: 'Used for fees' }

export const ageLabel: Record<AgeBucket, string> = {
  not_due: 'Not due yet',
  d0_30: 'Up to 30 days',
  d31_60: '31 to 60 days',
  d61_90: '61 to 90 days',
  d91_180: '91 to 180 days',
  d180_plus: 'Over 180 days',
}

export const ageBuckets = Object.keys(ageLabel) as AgeBucket[]
