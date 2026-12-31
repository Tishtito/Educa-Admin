import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, requestPage } from '@/lib/api/client'
import type {
  ApprovalStatus,
  ApprovalType,
  FeeCategory,
  FeeKind,
  FeeProfile,
  FeeStructure,
  FeeStructureSummary,
  FinanceApproval,
  Guardian,
  OptionalItems,
  Residence,
  StructureStatus,
  StudentCategory,
} from './types'

export const financeKeys = {
  all: ['finance'] as const,
  feeCategories: ['finance', 'fee-categories'] as const,
  studentCategories: ['finance', 'student-categories'] as const,
  profiles: (yearId: number | null, classId: number | null, includeLeft = false) => ['finance', 'profiles', yearId, classId, includeLeft] as const,
  optionalItems: (yearId: number | null, classId: number | null) => ['finance', 'optional-items', yearId, classId] as const,
  guardians: (filters: GuardianFilters) => ['finance', 'guardians', filters] as const,
  structures: (filters: StructureFilters) => ['finance', 'structures', filters] as const,
  structure: (id: number) => ['finance', 'structure', id] as const,
  approvals: (filters: ApprovalFilters) => ['finance', 'approvals', filters] as const,
}

/** For forms that show their own errors. */
const silent = { silent: true } as const

/** Invalidates parts of the finance cache, e.g. refresh('structures'), and resolves once they are fresh. */
function useFinanceRefresh() {
  const queryClient = useQueryClient()
  return (...parts: string[]) => Promise.all(parts.map((part) => queryClient.invalidateQueries({ queryKey: ['finance', part] })))
}

// -------------------------------------------------------------- fee types

export interface FeeCategoryInput {
  name: string
  description?: string | null
  kind: FeeKind
  sort_order?: number
  is_active?: boolean
}

export function useFeeCategories() {
  return useQuery({ queryKey: financeKeys.feeCategories, queryFn: ({ signal }) => api.get<FeeCategory[]>('/finance/fee-categories', { signal }) })
}

export function useFeeCategoryMutations() {
  const refresh = useFinanceRefresh()
  // Structures and optional items show fee type names.
  const onSuccess = () => void refresh('fee-categories', 'structures', 'structure', 'optional-items')

  return {
    save: useMutation({
      mutationFn: ({ id, ...input }: FeeCategoryInput & { id?: number }) =>
        id ? api.patch<FeeCategory>(`/finance/fee-categories/${id}`, input) : api.post<FeeCategory>('/finance/fee-categories', input),
      meta: silent,
      onSuccess,
    }),
    remove: useMutation({ mutationFn: (id: number) => api.delete<void>(`/finance/fee-categories/${id}`), onSuccess }),
    addStarter: useMutation({ mutationFn: () => api.post<{ added: number }>('/finance/fee-categories/starter'), onSuccess }),
  }
}

// -------------------------------------------------------- pupil categories

export interface StudentCategoryInput {
  name: string
  description?: string | null
  is_active?: boolean
}

export function useStudentCategories() {
  return useQuery({
    queryKey: financeKeys.studentCategories,
    queryFn: ({ signal }) => api.get<StudentCategory[]>('/finance/student-categories', { signal }),
  })
}

export function useStudentCategoryMutations() {
  const refresh = useFinanceRefresh()
  const onSuccess = () => void refresh('student-categories', 'structure')

  return {
    save: useMutation({
      mutationFn: ({ id, ...input }: StudentCategoryInput & { id?: number }) =>
        id ? api.patch<StudentCategory>(`/finance/student-categories/${id}`, input) : api.post<StudentCategory>('/finance/student-categories', input),
      meta: silent,
      onSuccess,
    }),
    remove: useMutation({ mutationFn: (id: number) => api.delete<void>(`/finance/student-categories/${id}`), onSuccess }),
  }
}

// ----------------------------------------------- pupils and optional items

export interface ProfileInput {
  student_id: number
  residence: Residence
  fee_student_category_id: number | null
}

/** Pupils who left are only listed when asked for: they may still owe, or be owed, but nothing new is set up for them. */
export function useFeeProfiles(yearId: number | null, classId: number | null, { includeLeft = false } = {}) {
  return useQuery({
    queryKey: financeKeys.profiles(yearId, classId, includeLeft),
    queryFn: ({ signal }) => api.get<FeeProfile[]>('/finance/profiles', { query: { academic_year_id: yearId, class_id: classId, include_left: includeLeft || undefined }, signal }),
    enabled: yearId !== null && classId !== null,
  })
}

export function useSaveFeeProfiles() {
  const refresh = useFinanceRefresh()
  return useMutation({
    mutationFn: (input: { academic_year_id: number; rows: ProfileInput[] }) => api.put<unknown>('/finance/profiles', input),
    meta: silent,
    // Awaited, so the grid drops its edits only once the saved values are there.
    onSuccess: () => refresh('profiles', 'student-categories'),
  })
}

export function useOptionalItems(yearId: number | null, classId: number | null) {
  return useQuery({
    queryKey: financeKeys.optionalItems(yearId, classId),
    queryFn: ({ signal }) => api.get<OptionalItems>('/finance/optional-items', { query: { academic_year_id: yearId, class_id: classId }, signal }),
    enabled: yearId !== null && classId !== null,
  })
}

/** Exactly these pupils of the class take the item; everyone else in the class stops taking it. */
export function useSaveOptionalItem() {
  const refresh = useFinanceRefresh()
  return useMutation({
    mutationFn: ({ item_key, ...input }: { item_key: string; class_id: number; academic_year_id: number; student_ids: number[] }) =>
      api.put<unknown>(`/finance/optional-items/${item_key}`, input),
    onSuccess: () => refresh('optional-items'),
  })
}

// -------------------------------------------------------------- guardians

export interface GuardianFilters {
  q?: string
  needs_review?: boolean
  page?: number
}

export interface GuardianInput {
  name: string
  phone?: string | null
  email?: string | null
}

export function useGuardians(filters: GuardianFilters, enabled = true) {
  return useQuery({
    queryKey: financeKeys.guardians(filters),
    queryFn: ({ signal }) =>
      requestPage<Guardian>('/finance/guardians', { query: { q: filters.q, needs_review: filters.needs_review || undefined, page: filters.page }, signal }),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useGuardianMutations() {
  const refresh = useFinanceRefresh()
  const queryClient = useQueryClient()
  const onSuccess = () => {
    // A guardian's email is also on their pupils.
    void queryClient.invalidateQueries({ queryKey: ['people'] })
    return refresh('guardians')
  }

  return {
    save: useMutation({
      mutationFn: ({ id, ...input }: GuardianInput & { id?: number }) =>
        id ? api.patch<Guardian>(`/finance/guardians/${id}`, input) : api.post<Guardian>('/finance/guardians', input),
      meta: silent,
      onSuccess,
    }),
    linkStudent: useMutation({
      mutationFn: ({ id, ...input }: { id: number; student_id: number; relationship?: string | null; is_primary?: boolean }) =>
        api.post<unknown>(`/finance/guardians/${id}/students`, input),
      meta: silent,
      onSuccess,
    }),
    unlinkStudent: useMutation({
      mutationFn: ({ id, studentId }: { id: number; studentId: number }) => api.delete<void>(`/finance/guardians/${id}/students/${studentId}`),
      onSuccess,
    }),
    /** Moves everything of guardian `id` to `into_id` and removes `id`. */
    merge: useMutation({
      mutationFn: ({ id, into_id }: { id: number; into_id: number }) => api.post<unknown>(`/finance/guardians/${id}/merge`, { into_id }),
      onSuccess,
    }),
    keep: useMutation({ mutationFn: (id: number) => api.post<unknown>(`/finance/guardians/${id}/keep`), onSuccess }),
    sync: useMutation({
      mutationFn: () => api.post<{ created: number; linked: number; review: number }>('/finance/guardians/sync'),
      onSuccess,
    }),
  }
}

// ------------------------------------------------------------- structures

export interface StructureFilters {
  academic_year_id?: number
  status?: StructureStatus
}

export interface StructureItemInput {
  /** Keeps the item the same one, so pupils who take an optional item keep it. */
  item_key?: string
  fee_category_id: number
  term_id: number
  description: string | null
  amount: number
  due_on: string
  residence: Residence | null
  fee_student_category_id: number | null
  is_optional: boolean
}

export interface StructureInput {
  academic_year_id: number
  name: string
  notes: string | null
  targets: ({ grade_id: number } | { class_id: number })[]
  items: StructureItemInput[]
}

export function useFeeStructures(filters: StructureFilters, enabled = true) {
  return useQuery({
    queryKey: financeKeys.structures(filters),
    queryFn: ({ signal }) => api.get<FeeStructureSummary[]>('/finance/structures', { query: { ...filters }, signal }),
    enabled,
  })
}

export function useFeeStructure(id: number) {
  return useQuery({ queryKey: financeKeys.structure(id), queryFn: ({ signal }) => api.get<FeeStructure>(`/finance/structures/${id}`, { signal }) })
}

export function useStructureMutations() {
  const refresh = useFinanceRefresh()
  // Awaited, so the editor reopens on what was saved.
  const onSuccess = () => refresh('structures', 'structure', 'approvals', 'fee-categories', 'student-categories')

  return {
    save: useMutation({
      mutationFn: ({ id, ...input }: StructureInput & { id?: number }) =>
        id ? api.put<FeeStructure>(`/finance/structures/${id}`, input) : api.post<FeeStructure>('/finance/structures', input),
      meta: silent,
      onSuccess,
    }),
    submit: useMutation({ mutationFn: (id: number) => api.post<unknown>(`/finance/structures/${id}/submit`), onSuccess }),
    newVersion: useMutation({ mutationFn: (id: number) => api.post<FeeStructure>(`/finance/structures/${id}/new-version`), onSuccess }),
    copy: useMutation({
      mutationFn: ({ id, ...input }: { id: number; academic_year_id: number; name: string }) => api.post<FeeStructure>(`/finance/structures/${id}/copy`, input),
      meta: silent,
      onSuccess,
    }),
    // Not 'structure': the deleted one is still on screen and would be asked for again.
    remove: useMutation({ mutationFn: (id: number) => api.delete<void>(`/finance/structures/${id}`), onSuccess: () => refresh('structures', 'fee-categories') }),
  }
}

// -------------------------------------------------------------- approvals

export interface ApprovalFilters {
  status: ApprovalStatus
  type?: ApprovalType
  page?: number
}

export function useApprovals(filters: ApprovalFilters) {
  return useQuery({
    queryKey: financeKeys.approvals(filters),
    queryFn: ({ signal }) => requestPage<FinanceApproval>('/finance/approvals', { query: { ...filters }, signal }),
    placeholderData: keepPreviousData,
  })
}

/** Approving issues or applies the thing itself, so everything in finance may have changed. */
export function useDecideApproval() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, decision, note }: { id: number; decision: 'approve' | 'reject'; note: string | null }) =>
      api.post<unknown>(`/finance/approvals/${id}/${decision}`, { note }),
    meta: silent,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: financeKeys.all }),
  })
}
