import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api/client'
import type { Arrears, ArrearsGroup, FinanceSettings, NoticeFamily, Overview, Revenue, Statement } from './types'

export function useOverview(yearId: number | null, termId: number | null) {
  return useQuery({
    queryKey: ['finance', 'overview', yearId, termId],
    queryFn: ({ signal }) => api.get<Overview>('/finance/overview', { query: { academic_year_id: yearId, term_id: termId }, signal }),
    enabled: yearId !== null,
  })
}

export interface ArrearsFilters {
  group_by: ArrearsGroup
  as_of: string
  academic_year_id?: number
  term_id?: number
  class_id?: number
  fee_category_id?: number
}

export function useArrears(filters: ArrearsFilters) {
  return useQuery({
    queryKey: ['finance', 'arrears', filters],
    queryFn: ({ signal }) => api.get<Arrears>('/finance/arrears', { query: { ...filters }, signal }),
    placeholderData: keepPreviousData,
  })
}

/** Without dates the API answers this year so far, and says which days it used. */
export function useRevenue(from: string | null, to: string | null) {
  return useQuery({
    queryKey: ['finance', 'revenue', from, to],
    queryFn: ({ signal }) => api.get<Revenue>('/finance/revenue', { query: { from, to }, signal }),
    placeholderData: keepPreviousData,
  })
}

/** Whose statement. */
export type StatementOf = { kind: 'students' | 'guardians'; id: number }

export const statementPath = (of: StatementOf) => `/finance/${of.kind}/${of.id}/statement`

export function useStatement(of: StatementOf, yearId: number | null, termId: number | null) {
  return useQuery({
    queryKey: ['finance', 'statement', of.kind, of.id, yearId, termId],
    queryFn: ({ signal }) => api.get<Statement>(statementPath(of), { query: { academic_year_id: yearId, term_id: termId }, signal }),
    enabled: yearId !== null,
  })
}

export interface NoticeFilters {
  class_id?: number
  min_balance?: number
  overdue_only?: boolean
}

export function useNoticePreview(filters: NoticeFilters) {
  return useQuery({
    queryKey: ['finance', 'notices', filters],
    queryFn: ({ signal }) => api.get<NoticeFamily[]>('/finance/notices/preview', { query: { ...filters, overdue_only: filters.overdue_only || undefined }, signal }),
    placeholderData: keepPreviousData,
  })
}

export function useSendNotices() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { guardian_ids: number[]; message: string | null }) => api.post<{ sent: number; no_email: number }>('/finance/notices', input),
    meta: { silent: true },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['finance', 'notices'] }),
  })
}

export function useFinanceSettings() {
  return useQuery({ queryKey: ['finance', 'settings'], queryFn: ({ signal }) => api.get<FinanceSettings>('/finance/settings', { signal }) })
}

export function useSaveFinanceSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: FinanceSettings) => api.put<FinanceSettings>('/finance/settings', input),
    meta: { silent: true },
    onSuccess: (saved) => queryClient.setQueryData(['finance', 'settings'], saved),
  })
}
