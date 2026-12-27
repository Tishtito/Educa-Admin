import type { ApprovalStatus, ApprovalType, FeeKind, Residence, StructureStatus } from './types'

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
