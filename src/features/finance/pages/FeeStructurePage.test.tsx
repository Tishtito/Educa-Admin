import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { AuthContext, type AuthContextValue } from '@/auth/context'
import type { Permission } from '@/lib/permissions'
import { FeeStructurePage, NewFeeStructurePage } from './FeeStructurePage'

const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))

const term = (id: number, n: number) => ({ id, academic_year_id: 1, term_number: n, name: `Term ${n}`, starts_on: `2026-0${n}-05`, ends_on: null, feeding_fee: null, is_current: n === 1 })
const structure = (status: string) => ({
  id: 5, name: 'Lower primary', version: 1, status, academic_year_id: 1, academic_year: '2026',
  targets: [{ grade_id: 4, class_id: null, name: 'Grade 4' }], total: 12500, items_count: 1,
  created_by: 'Bursar', approved_by: null, approved_at: null, updated_at: '2026-01-02T08:00:00+00:00',
  notes: null, previous_id: null, pending_approval_id: status === 'submitted' ? 77 : null,
  items: [
    {
      id: 1, item_key: 'k-1', fee_category_id: 3, category_name: 'Tuition', kind: 'income', term_id: 11, term_name: 'Term 1', description: null,
      amount: 12500, due_on: '2026-01-15', residence: null, fee_student_category_id: null, student_category_name: null, is_optional: false,
    },
  ],
})

function renderAt(path: string, permissions: Permission[], status = 'draft', approvedMeanwhile = false) {
  const sent: { method: string; path: string; body: unknown }[] = []
  let current = status

  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = new URL(String(input)).pathname.replace(/^\/api/, '')
    if (init?.method !== 'GET') {
      sent.push({ method: init?.method ?? '', path: url, body: init?.body ? JSON.parse(String(init.body)) : null })
      if (approvedMeanwhile) {
        current = 'approved'
        return json({ success: false, message: 'This structure is approved and cannot be edited.' }, 409)
      }
      if (url.endsWith('/submit')) current = 'submitted'
      if (url.endsWith('/approve')) current = 'approved'
      return json({ data: structure(current) })
    }
    if (url === '/academic-years') return json({ data: [{ id: 1, name: '2026', starts_on: null, ends_on: null, is_current: true, terms: [term(11, 1), term(12, 2)] }] })
    if (url === '/levels') return json({ data: [{ id: 1, code: 'lower_primary', name: 'Lower primary', min_grade: 1, max_grade: 4, grades: [{ id: 4, level_id: 1, code: 'G4', name: 'Grade 4', ordinal: 4 }] }] })
    if (url === '/classes') return json({ data: [] })
    if (url === '/finance/fee-categories') return json({ data: [{ id: 3, name: 'Tuition', description: null, kind: 'income', sort_order: 1, is_active: true, in_use: true }] })
    if (url === '/finance/student-categories') return json({ data: [] })
    if (url === '/finance/approvals') return json({ data: [], meta: { current_page: 1, last_page: 1, per_page: 50, total: 0 } })
    if (url === '/finance/structures/5') return json({ data: structure(current) })
    throw new Error(`unexpected request: ${url}`)
  })

  const auth = { school: { name: 'Hilltop', modules: ['finance'] }, can: (...asked: Permission[]) => asked.some((p) => permissions.includes(p)) } as unknown as AuthContextValue
  const router = createMemoryRouter(
    [
      { path: '/finance/structures/new', element: <NewFeeStructurePage /> },
      { path: '/finance/structures/:structureId', element: <FeeStructurePage /> },
    ],
    { initialEntries: [path] },
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AuthContext.Provider value={auth}>
        <RouterProvider router={router} />
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
  return { sent, router }
}

describe('FeeStructurePage', () => {
  afterEach(() => vi.restoreAllMocks())

  it('builds a structure with one charge in two terms, saves it and opens it', async () => {
    const user = userEvent.setup()
    const { sent, router } = renderAt('/finance/structures/new', ['manage_fee_structures'])

    await user.type(await screen.findByLabelText('Name'), 'Lower primary')
    await user.click(await screen.findByRole('checkbox', { name: 'Grade 4' }))
    await user.click(screen.getByRole('button', { name: 'Add item' }))

    const dialog = within(await screen.findByRole('dialog'))
    await user.click(dialog.getByRole('button', { name: 'Add' }))
    expect(dialog.getByText('Choose the fee type.')).toBeInTheDocument()
    expect(dialog.getByText('Tick at least one term.')).toBeInTheDocument()

    dialog.getByRole('combobox', { name: 'Fee type' }).focus()
    await user.keyboard('{Enter}')
    await user.keyboard('{Enter}')
    await user.click(dialog.getByRole('checkbox', { name: 'Term 1' }))
    await user.type(dialog.getByLabelText('Amount (KES)'), '12,500')
    // The second term copies the amount and starts from its own date.
    await user.click(dialog.getByRole('checkbox', { name: 'Term 2' }))
    await user.click(dialog.getByRole('button', { name: 'Add' }))

    await user.click(screen.getByRole('button', { name: 'Save draft' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/finance/structures/5'))

    expect(sent).toHaveLength(1)
    expect(sent[0]).toMatchObject({ method: 'POST', path: '/finance/structures', body: { academic_year_id: 1, name: 'Lower primary', targets: [{ grade_id: 4 }] } })
    const { items } = sent[0].body as { items: Record<string, unknown>[] }
    expect(items.map((i) => [i.term_id, i.amount, i.due_on])).toEqual([
      [11, 12500, '2026-01-05'],
      [12, 12500, '2026-02-05'],
    ])
  }, 20_000)

  it('approves a submitted structure on its own page', async () => {
    const user = userEvent.setup()
    const { sent } = renderAt('/finance/structures/5', ['approve_finance'], 'submitted')

    await user.click(await screen.findByRole('button', { name: 'Approve' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Approve' }))

    expect(await screen.findByText('Approved')).toBeInTheDocument()
    expect(sent).toEqual([{ method: 'POST', path: '/finance/approvals/77/approve', body: { note: null } }])
  })

  it('stops looking like a draft when somebody approved it meanwhile, and says the changes were not saved', async () => {
    const user = userEvent.setup()
    const { sent } = renderAt('/finance/structures/5', ['manage_fee_structures'], 'draft', true)
    await user.type(await screen.findByLabelText('Name'), ' new')
    await user.click(screen.getByRole('button', { name: 'Save draft' }))
    expect(await screen.findByText('Your last changes were not saved')).toBeInTheDocument()
    expect(screen.getByText('Approved')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save draft' })).not.toBeInTheDocument()
    expect(sent).toHaveLength(1)
  })

  it('is read-only for people who may only look', async () => {
    renderAt('/finance/structures/5', ['view_finance'], 'submitted')
    expect(await screen.findByRole('heading', { name: 'Lower primary' })).toBeInTheDocument()
    for (const name of ['Approve', 'Reject', 'Save draft', 'Copy to another year']) expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
  })
})
