import type { ReactElement } from 'react'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { AuthContext, type AuthContextValue } from '@/auth/context'
import type { Permission } from '@/lib/permissions'
import { FeesCard } from '../components/FeesCard'
import { ArrearsPage } from './ArrearsPage'
import { NoticesPage } from './NoticesPage'
import { OverviewPage } from './OverviewPage'
import { RevenuePage } from './RevenuePage'
import { StatementsPage } from './StatementsPage'

const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))
const amani = { id: 1, full_name: 'Amani Test', assessment_no: 'T-1', class_name: 'Grade 4' }
const ages = (d0_30: number) => ({ not_due: 0, d0_30, d31_60: 0, d61_90: 0, d91_180: 0, d180_plus: 0 })
const amounts = (value: number, students = 1) => ({ students, ...ages(value), overdue: value, outstanding: value })
const family = (guardian_id: number, name: string, email: string | null) => ({ guardian_id, name, phone: '0700', email, students: [{ ...amani, balance: 500 }], balance: 500, overdue: 500, last_sent_on: null })

const answers: Record<string, unknown> = {
  '/academic-years': [{ id: 1, name: '2026', starts_on: '2026-01-05', ends_on: '2026-11-30', is_current: true, terms: [{ id: 11, name: 'Term 1', is_current: true }] }],
  '/classes': [{ id: 7, name: 'Grade 4', grade_id: 4, is_active: true }],
  '/finance/fee-categories': [],
  '/finance/overview': {
    billed: 100000, credited: 500, aid: 1000, collected: 60000.5, outstanding: 40000, overdue: 10000, prepaid: 700, unidentified: 300, deposits_held: 2000, sponsors_owe: 5000, settled_otherwise: 900,
    collection_rate: 60.9, pending_approvals: 3, ageing: ages(10000), by_category: [{ name: 'Tuition', billed: 100000, collected: 60000.5 }],
    recent_payments: [{ id: 70, number: 'RCT-70', payer_name: 'Jane Test', method: 'mpesa', amount: 500, received_on: '2026-03-02', status: 'recorded', unidentified: 0, students: ['Amani Test'] }],
  },
  '/finance/revenue': {
    from: '2026-01-05', to: '2026-03-31', billed_by_category: [{ id: 3, name: 'Tuition', billed: 1000.1, credited: 0, aid: 100, sponsored: 0, net: 900.1 }, { id: 4, name: 'Lunch', billed: 0.2, credited: 0, aid: 0, sponsored: 0, net: 0.2 }],
    collected_by_method: [{ method: 'mpesa', amount: 700 }], collected_by_category: [{ id: null, name: 'Brought forward', collected: 200 }], liabilities: { prepaid: 450, unidentified: 0, deposits_held: 50 }, refunds: 0, deposits_used_for_fees: 75,
  },
  '/finance/guardians/9': { id: 9, name: 'Jane Test', phone: null, email: null, needs_review: false, students: [{ ...amani, relationship: null, is_primary: true }] },
  '/finance/guardians/9/statement': {
    guardian: { id: 9, name: 'Jane Test', phone: null, email: null }, students: [amani], period: { academic_year_id: 1, academic_year: '2026', term_id: null, term_name: null, from: '2026-01-05', to: '2026-12-31' },
    opening: 0, entries: [{ date: '2026-03-02', type: 'payment', reference: 'RCT-70', description: 'Payment, M-Pesa', debit: 0, credit: 500, balance: -500 }], closing: -500,
  },
  '/finance/notices/preview': [family(9, 'Jane Test', 'jane@example.test'), family(10, 'John Test', null)],
  '/finance/students/1/account': {
    student: amani, guardian: null, summary: { billed: 500, credited: 0, aid: 0, sponsored: 0, paid: 0, outstanding: 500, overdue: 500, prepaid: 0, balance: 500, deposits_held: 0 },
    open_lines: [{ line_id: 11, document_number: 'INV-1', category_name: null, description: 'Balance brought forward', due_on: '2026-01-05', amount: 500, outstanding: 500 }], deposits: [], pending_refunds: [{ id: 3, source: 'prepayment', fee_category_id: null, amount: 200 }],
  },
}

function renderPage(element: ReactElement, path = '/', { modules = ['finance'], permissions }: { modules?: string[]; permissions?: Permission[] } = {}) {
  const requests: { method: string; path: string; query: URLSearchParams; body?: unknown }[] = []
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = new URL(String(input))
    const at = url.pathname.replace(/^\/api/, '')
    requests.push({ method: init?.method ?? 'GET', path: at, query: url.searchParams, body: init?.body ? JSON.parse(String(init.body)) : undefined })
    if (at === '/finance/arrears') {
      const group_by = url.searchParams.get('group_by')
      const rows: unknown[] = group_by === 'class' ? [{ key: 7, label: 'Grade 4', detail: null, ...amounts(500) }, { key: null, label: 'Not in a class this year', detail: null, ...amounts(5) }] : [{ key: 1, label: 'Amani Test', detail: 'T-1 · Grade 4', phone: null, prepaid: 0, ...amounts(500) }]
      if (group_by === 'guardian') rows.push({ key: null, label: 'No guardian recorded', detail: null, ...amounts(800, 2) })
      return json({ success: true, data: { as_of: url.searchParams.get('as_of'), group_by, rows, totals: amounts(505, 2) } })
    }
    if (at === '/finance/awards') return json({ data: [], meta: { current_page: 1, last_page: 1, per_page: 50, total: 0 } })
    if (at === '/finance/notices') return json({ data: { sent: 1, no_email: 0 } })
    if (at === '/finance/students/2/statement') return json({ success: false, message: 'Set the dates of the terms of 2026 first.' }, 409)
    if (at in answers) return json({ success: true, data: answers[at] })
    throw new Error(`unexpected request: ${at}`)
  })
  const auth = { user: null, isPlatformAdmin: false, school: { name: 'Hilltop', modules }, can: (...asked: Permission[]) => !permissions || asked.some((p) => permissions.includes(p)) } as unknown as AuthContextValue
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AuthContext.Provider value={auth}>
        <RouterProvider router={createMemoryRouter([{ path: '*', element }], { initialEntries: [path] })} />
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
  return requests
}

describe('finance reports', () => {
  afterEach(() => vi.restoreAllMocks())

  it('shows the overview of the current year with every figure as text', async () => {
    const requests = renderPage(<OverviewPage />)
    expect(await screen.findByText('KES 60,000.50 of KES 100,000')).toBeInTheDocument()
    expect(screen.getByText(/KES 900 more from deposits used/)).toBeInTheDocument()
    expect(screen.getByText('3 waiting for approval')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'RCT-70' })).toHaveAttribute('href', '/finance/payments/70')
    expect(requests.find((r) => r.path === '/finance/overview')?.query.toString()).toBe('academic_year_id=1')
  })

  it('opens a class into its pupils', async () => {
    const user = userEvent.setup()
    const requests = renderPage(<ArrearsPage />, '/?group=class')
    await user.click(await screen.findByRole('button', { name: 'Grade 4' }))
    expect(await screen.findByRole('link', { name: 'Amani Test' })).toHaveAttribute('href', '/finance/pupils/1')
    const last = requests.filter((r) => r.path === '/finance/arrears').at(-1)!.query
    expect([last.get('group_by'), last.get('class_id')]).toEqual(['student', '7'])
  })

  it('keeps liabilities out of revenue and adds in cents', async () => {
    renderPage(<RevenuePage />)
    const revenue = (await screen.findByText('Billed, less credits and school aid')).parentElement!
    expect(within(revenue).getByText('KES 900.30')).toBeInTheDocument()
    expect(within(screen.getByText('Held, not earned').closest('[data-slot=card]') as HTMLElement).getByText('KES 450')).toBeInTheDocument()
  })

  it('shows a family’s statement, and why a statement cannot be made', async () => {
    renderPage(<StatementsPage />, '/?guardian=9')
    expect((await screen.findAllByText('KES 500 in advance')).length).toBeGreaterThan(0)
    vi.restoreAllMocks()
    renderPage(<StatementsPage />, '/?student=2')
    expect(await screen.findByText('Set the dates of the terms of 2026 first.')).toBeInTheDocument()
  })

  it('emails only the families chosen', async () => {
    const user = userEvent.setup()
    const requests = renderPage(<NoticesPage />)
    expect(await screen.findByText(/2 pupils who owe KES 800 have no guardian/)).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'With an email' }))
    await user.click(screen.getByRole('button', { name: 'Email notices' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Send' }))
    await waitFor(() => expect(requests.find((r) => r.method === 'POST')?.body).toEqual({ guardian_ids: [9], message: null }))
  })

  it('shows a pupil’s fees only with the add-on and permission', async () => {
    renderPage(<FeesCard studentId={1} />)
    expect(await screen.findByText('Owes KES 500')).toBeInTheDocument()
    expect(screen.getByText(/KES 200 is waiting for approval/)).toBeInTheDocument()
    vi.restoreAllMocks()
    expect(renderPage(<FeesCard studentId={1} />, '/', { modules: [] })).toHaveLength(0)
    vi.restoreAllMocks()
    expect(renderPage(<FeesCard studentId={1} />, '/', { permissions: ['view_students'] })).toHaveLength(0)
  })
})
