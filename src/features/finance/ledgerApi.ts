import { keepPreviousData, useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, requestPage, type Paginated } from '@/lib/api/client'
import { financeKeys } from './api'
import type { SponsorAllocationInput, SplitInput } from './shares'
import type {
  ApprovalStatus,
  Award,
  AwardStatus,
  DocumentStatus,
  DocumentType,
  FeeDocument,
  FeeDocumentDetail,
  Funding,
  Guardian,
  ImportAnswer,
  InvoicePreview,
  InvoiceRun,
  OpeningBalancePreview,
  PayerType,
  Payment,
  PaymentDetail,
  PaymentImportAnswer,
  PaymentMethod,
  PaymentStatus,
  PrintBatch,
  ReceiptMethod,
  Refund,
  RefundDestination,
  RefundSource,
  RunFamilies,
  RunStatus,
  Scheme,
  Sponsor,
  SponsorDetail,
  StudentAccount,
} from './types'

/**
 * Billing and payments (Educa_Lara docs/finance.md). One invoice, note, award
 * or payment changes balances everywhere, so every write refreshes all of finance.
 */

const silent = { silent: true } as const

function useFinanceMutation<I, O>(mutationFn: (input: I) => Promise<O>, { ownErrors = false } = {}) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    ...(ownErrors && { meta: silent }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: financeKeys.all }),
  })
}

const working = (status: RunStatus | undefined) => status === 'queued' || status === 'running'

// -------------------------------------------------------------- documents

export interface DocumentFilters {
  type?: DocumentType
  status?: DocumentStatus
  student_id?: number
  term_id?: number
  class_id?: number
  q?: string
  page?: number
}

export function useDocuments(filters: DocumentFilters, enabled = true) {
  return useQuery({
    queryKey: ['finance', 'documents', filters],
    queryFn: ({ signal }) => requestPage<FeeDocument>('/finance/documents', { query: { ...filters }, signal }),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useDocument(id: number | null) {
  return useQuery({ queryKey: ['finance', 'document', id], queryFn: ({ signal }) => api.get<FeeDocumentDetail>(`/finance/documents/${id}`, { signal }), enabled: id !== null })
}

export type NoteInput = { student_id: number; term_id?: number | null; reason: string } & (
  | { type: 'debit_note'; lines: { fee_category_id: number; description: string; amount: number; due_on: string }[] }
  | { type: 'credit_note'; lines: { against_line_id: number; amount: number }[] }
)

export const useRequestNote = () => useFinanceMutation((input: NoteInput) => api.post<FeeDocumentDetail>('/finance/notes', input), { ownErrors: true })

export interface OpeningBalancesInput {
  academic_year_id: number
  as_of: string
  dry_run: boolean
  rows: Record<string, string>[]
}

export const useImportOpeningBalances = () =>
  useFinanceMutation((input: OpeningBalancesInput) => api.post<ImportAnswer<OpeningBalancePreview>>('/finance/opening-balances/import', input), { ownErrors: true })

// ----------------------------------------------------------- invoice runs

export interface RunInput {
  academic_year_id: number
  term_id: number
  grade_ids?: number[]
  class_ids?: number[]
  issued_on?: string
}

export function useRunPreview() {
  return useMutation({ mutationFn: (input: RunInput) => api.post<InvoicePreview>('/finance/invoice-runs/preview', input), meta: silent })
}

export const useStartRun = () => useFinanceMutation((input: RunInput & { email_guardians: boolean }) => api.post<InvoiceRun>('/finance/invoice-runs', input), { ownErrors: true })

export function useInvoiceRuns() {
  return useQuery({ queryKey: ['finance', 'invoice-runs'], queryFn: ({ signal }) => requestPage<InvoiceRun>('/finance/invoice-runs', { query: { per_page: 10 }, signal }) })
}

export function useInvoiceRun(id: number | null) {
  return useQuery({
    queryKey: ['finance', 'invoice-run', id],
    queryFn: ({ signal }) => api.get<InvoiceRun>(`/finance/invoice-runs/${id}`, { signal }),
    enabled: id !== null,
    // Emails go out one every few seconds, so asking about them more often shows nothing new.
    refetchInterval: (query) => (working(query.state.data?.status) ? 2500 : query.state.data?.emails?.queued ? 5000 : false),
  })
}

export function useRunFamilies(id: number) {
  return useQuery({ queryKey: ['finance', 'invoice-run', id, 'families'], queryFn: ({ signal }) => api.get<RunFamilies>(`/finance/invoice-runs/${id}/families`, { signal }) })
}

export const useEmailRun = () => useFinanceMutation((id: number) => api.post<{ queued: number; no_email: number }>(`/finance/invoice-runs/${id}/email`), { ownErrors: true })

export const useEmailDocument = () => useFinanceMutation((id: number) => api.post<{ sent_to: string }>(`/finance/documents/${id}/email`), { ownErrors: true })

export const useAdjustDifferences = () =>
  useFinanceMutation(
    (input: { term_id: number; student_ids: number[]; reason: string }) =>
      api.post<{ notes: { id: number; type: DocumentType; student_id: number; total: number; status: DocumentStatus }[] }>('/finance/invoice-runs/adjust', input),
    { ownErrors: true },
  )

// --------------------------------------------------------------- printing

export type PrintInput =
  | { kind: 'invoices'; params: { term_id: number; class_id?: number } }
  | { kind: 'family_invoices'; params: { run_id: number } }
  | { kind: 'statements'; params: { academic_year_id: number; term_id?: number; class_id: number } }
  | { kind: 'notices'; params: { guardian_ids: number[] } }

export function useCreatePrintBatch() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: PrintInput) => api.post<PrintBatch>('/finance/print-batches', input),
    meta: silent,
    onSuccess: (batch) => queryClient.setQueryData(['finance', 'print-batch', batch.id], batch),
  })
}

export function usePrintBatch(id: number | null) {
  return useQuery({
    queryKey: ['finance', 'print-batch', id],
    queryFn: ({ signal }) => api.get<PrintBatch>(`/finance/print-batches/${id}`, { signal }),
    enabled: id !== null,
    refetchInterval: (query) => (working(query.state.data?.status) ? 2500 : false),
  })
}

// ----------------------------------------------------------- scholarships

export function useSchemes() {
  return useQuery({ queryKey: ['finance', 'schemes'], queryFn: ({ signal }) => api.get<Scheme[]>('/finance/schemes', { signal }) })
}

export function useSchemeMutations() {
  return {
    save: useFinanceMutation(
      ({ id, ...input }: { id?: number; name: string; description: string | null; funding: Funding; is_active: boolean }) =>
        id ? api.patch<Scheme>(`/finance/schemes/${id}`, input) : api.post<Scheme>('/finance/schemes', input),
      { ownErrors: true },
    ),
    remove: useFinanceMutation((id: number) => api.delete<void>(`/finance/schemes/${id}`)),
    addStarter: useFinanceMutation<void, { added: number }>(() => api.post('/finance/schemes/starter')),
  }
}

export function useSponsors(enabled = true) {
  return useQuery({ queryKey: ['finance', 'sponsors'], queryFn: ({ signal }) => api.get<Sponsor[]>('/finance/sponsors', { signal }), enabled })
}

export function useSponsor(id: number | null) {
  return useQuery({ queryKey: ['finance', 'sponsor', id], queryFn: ({ signal }) => api.get<SponsorDetail>(`/finance/sponsors/${id}`, { signal }), enabled: id !== null })
}

export function useSponsorMutations() {
  return {
    save: useFinanceMutation(
      ({ id, ...input }: { id?: number; name: string; contact_name: string | null; phone: string | null; email: string | null; is_active: boolean }) =>
        id ? api.patch<Sponsor>(`/finance/sponsors/${id}`, input) : api.post<Sponsor>('/finance/sponsors', input),
      { ownErrors: true },
    ),
    remove: useFinanceMutation((id: number) => api.delete<void>(`/finance/sponsors/${id}`)),
  }
}

export interface AwardFilters {
  student_id?: number
  scheme_id?: number
  status?: AwardStatus
  academic_year_id?: number
  page?: number
}

export function useAwards(filters: AwardFilters) {
  return useQuery({
    queryKey: ['finance', 'awards', filters],
    queryFn: ({ signal }) => requestPage<Award>('/finance/awards', { query: { ...filters }, signal }),
    placeholderData: keepPreviousData,
  })
}

export interface AwardInput {
  student_id: number
  fee_scheme_id: number
  fee_sponsor_id?: number
  academic_year_id: number
  term_id: number | null
  value_type: 'percent' | 'fixed'
  value: number
  category_ids: number[]
  reason: string
}

export function useAwardMutations() {
  return {
    create: useFinanceMutation((input: AwardInput) => api.post<Award>('/finance/awards', input), { ownErrors: true }),
    end: useFinanceMutation(({ id, reason }: { id: number; reason: string }) => api.post<Award>(`/finance/awards/${id}/end`, { reason }), { ownErrors: true }),
  }
}

// --------------------------------------------------------------- payments

export interface PaymentFilters {
  from?: string
  to?: string
  method?: PaymentMethod
  status?: PaymentStatus
  student_id?: number
  q?: string
  unidentified?: boolean
  page?: number
}

type PaymentPage = Paginated<Payment> & { meta: { totals: { received: number; unidentified: number } } }

export function usePayments(filters: PaymentFilters) {
  return useQuery({
    queryKey: ['finance', 'payments', filters],
    queryFn: ({ signal }) => requestPage<Payment>('/finance/payments', { query: { ...filters, unidentified: filters.unidentified || undefined }, signal }) as Promise<PaymentPage>,
    placeholderData: keepPreviousData,
  })
}

const paymentQuery = (id: number) => ({
  queryKey: ['finance', 'payment', id],
  queryFn: ({ signal }: { signal: AbortSignal }) => api.get<PaymentDetail>(`/finance/payments/${id}`, { signal }),
})

export const usePayment = (id: number) => useQuery(paymentQuery(id))

/** A sponsor's payments that still hold money. */
export function useHeldPayments(sponsorId: number, enabled: boolean) {
  const payments = useQuery({
    queryKey: ['finance', 'payments', 'of-sponsor', sponsorId],
    queryFn: ({ signal }) => requestPage<Payment>('/finance/payments', { query: { fee_sponsor_id: sponsorId, status: 'recorded', per_page: 200 }, signal }),
    enabled,
  })
  const details = useQueries({ queries: (payments.data?.data ?? []).map((p) => paymentQuery(p.id)) })
  return {
    pending: payments.isPending || details.some((d) => d.isPending),
    error: payments.error ?? details.find((d) => d.error)?.error ?? null,
    held: details.flatMap((d) => (d.data?.splits ?? []).filter((s) => s.sponsor?.id === sponsorId && s.prepaid > 0).map((split) => ({ payment: d.data!, split }))),
  }
}

export interface PaymentInput {
  /** The same key again answers with the payment already recorded, so a request that got no answer can be repeated. Anything changed since is a 409. */
  client_key: string
  payer_type: PayerType
  guardian_id?: number
  fee_sponsor_id?: number
  payer_name?: string
  payer_phone?: string
  method: ReceiptMethod
  reference?: string
  amount: number
  received_on: string
  notes?: string
  splits?: SplitInput[]
  sponsor_allocations?: SponsorAllocationInput[]
}

export type SplitAllocationInput = { line_id: number; amount: number } | SponsorAllocationInput

export function usePaymentMutations() {
  return {
    record: useFinanceMutation((input: PaymentInput) => api.post<PaymentDetail>('/finance/payments', input), { ownErrors: true }),
    identify: useFinanceMutation(({ id, splits }: { id: number; splits: SplitInput[] }) => api.post<PaymentDetail>(`/finance/payments/${id}/splits`, { splits }), { ownErrors: true }),
    allocate: useFinanceMutation(
      ({ splitId, allocations }: { splitId: number; allocations: SplitAllocationInput[] }) => api.put<PaymentDetail>(`/finance/splits/${splitId}/allocations`, { allocations }),
      { ownErrors: true },
    ),
    requestReversal: useFinanceMutation(({ id, reason }: { id: number; reason: string }) => api.post<PaymentDetail>(`/finance/payments/${id}/reversal`, { reason }), { ownErrors: true }),
    importRows: useFinanceMutation(
      (input: { dry_run: boolean; method: ReceiptMethod; rows: Record<string, string>[] }) => api.post<PaymentImportAnswer>('/finance/payments/import', input),
      { ownErrors: true },
    ),
  }
}

// --------------------------------------------------------------- accounts

const accountQuery = (id: number) => ({
  queryKey: ['finance', 'account', id],
  queryFn: ({ signal }: { signal: AbortSignal }) => api.get<StudentAccount>(`/finance/students/${id}/account`, { signal }),
})

export function useStudentAccount(id: number | null) {
  return useQuery({ ...accountQuery(id ?? 0), enabled: id !== null })
}

/** Several pupils' accounts, in the order asked for; undefined for one still loading. */
export const useStudentAccounts = (ids: number[]) => useQueries({ queries: ids.map(accountQuery) })

export function useGuardian(id: number | null) {
  return useQuery({ queryKey: ['finance', 'guardian', id], queryFn: ({ signal }) => api.get<Guardian>(`/finance/guardians/${id}`, { signal }), enabled: id !== null })
}

// ---------------------------------------------------------------- refunds

export interface RefundFilters {
  status?: ApprovalStatus
  student_id?: number
  page?: number
}

export function useRefunds(filters: RefundFilters) {
  return useQuery({
    queryKey: ['finance', 'refunds', filters],
    queryFn: ({ signal }) => requestPage<Refund>('/finance/refunds', { query: { ...filters }, signal }),
    placeholderData: keepPreviousData,
  })
}

export interface RefundInput {
  source: RefundSource
  destination: RefundDestination
  student_id?: number
  fee_payment_id?: number
  fee_category_id?: number
  fee_sponsor_id?: number
  amount: number
  method?: ReceiptMethod
  reference?: string
  paid_to?: string
  reason: string
}

export const useRequestRefund = () => useFinanceMutation((input: RefundInput) => api.post<Refund>('/finance/refunds', input), { ownErrors: true })
