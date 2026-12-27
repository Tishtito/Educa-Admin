import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { AuthContext, type AuthContextValue } from '@/auth/context'
import { InvoiceTermPage } from './InvoiceTermPage'

const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))
const pupil = (id: number, full_name: string) => ({ id, full_name, assessment_no: `T-${id}`, class_name: 'Grade 4' })
const term = (id: number, n: number) => ({ id, academic_year_id: 1, term_number: n, name: `Term ${n}`, starts_on: `2026-0${n}-05`, ends_on: null, feeding_fee: null, is_current: n === 1 })
const preview = {
  to_invoice: 2, total: 25000.5, already_invoiced: 1,
  problems: [{ student: pupil(3, 'Cheche Test'), reason: 'No approved fee structure covers their class.' }],
  rows: [
    { student: pupil(1, 'Amani Test'), total: 12500, aid: 1000, lines: [{ category_name: 'Tuition', description: 'Tuition', amount: 12500, due_on: '2026-01-31' }] },
    { student: pupil(2, 'Baraka Test'), total: 12500.5, aid: 0, lines: [] },
  ],
  differences: [{ student: pupil(4, 'Dalila Test'), document_id: 44, number: 'INV-2026-0044', invoiced: 10000, now: 12500, changes: [{ description: 'Tuition', from: 10000, to: 12500 }] }],
}
const run = { id: 6, term_name: 'Term 1', scope: { grade_ids: [], class_ids: [7] }, issued_on: '2026-01-05', skipped_count: 1, problems: preview.problems, error: null, requested_by: 'Bursar', created_at: '2026-01-05T08:00:00+00:00' }

function renderPage() {
  const sent: { path: string; body: Record<string, unknown> }[] = []
  let polls = 0
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = new URL(String(input)).pathname.replace(/^\/api/, '')
    if (init?.method === 'POST') {
      sent.push({ path: url, body: JSON.parse(String(init.body)) })
      if (url.endsWith('/preview')) return json({ success: true, data: preview })
      if (url.endsWith('/adjust')) return json({ success: true, data: { notes: [{ id: 80, type: 'debit_note', student_id: 4, total: 2500, status: 'pending' }] } }, 201)
      return json({ success: true, data: { ...run, status: 'queued', invoices_count: 0, total: 0, finished_at: null } }, 202)
    }
    if (url === '/academic-years') return json({ data: [{ id: 1, name: '2026', starts_on: null, ends_on: null, is_current: true, terms: [term(11, 1), term(12, 2)] }] })
    if (url === '/grades') return json({ data: [] })
    if (url === '/classes') return json({ data: [{ id: 7, name: 'Grade 4 Blue', grade_id: 4, is_active: true }] })
    if (url === '/finance/invoice-runs') return json({ data: [], meta: { current_page: 1, last_page: 1, per_page: 10, total: 0 } })
    if (url === '/finance/invoice-runs/6') {
      polls++
      return json({ data: polls === 1 ? { ...run, status: 'running', invoices_count: 1, total: 12500, finished_at: null } : { ...run, status: 'completed', invoices_count: 2, total: 25000.5, finished_at: '2026-01-05T08:01:00+00:00' } })
    }
    throw new Error(`unexpected request: ${url}`)
  })
  const router = createMemoryRouter([{ path: '/finance/invoices/run', element: <InvoiceTermPage /> }], { initialEntries: ['/finance/invoices/run'] })
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AuthContext.Provider value={{ can: () => true } as unknown as AuthContextValue}>
        <RouterProvider router={router} />
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
  return { sent, router }
}

describe('invoicing a term', () => {
  afterEach(() => vi.restoreAllMocks())

  it('previews a class, issues on confirmation only, and follows the run to its end', async () => {
    const user = userEvent.setup()
    const { sent, router } = renderPage()

    ;(await screen.findByRole('combobox', { name: 'Who' })).focus()
    await user.keyboard('{Enter}{ArrowDown}{ArrowDown}{Enter}')
    await user.click(screen.getByRole('button', { name: 'Preview' }))
    expect(screen.getByText('Tick at least one class.')).toBeInTheDocument()
    await user.click(await screen.findByRole('checkbox', { name: 'Grade 4 Blue' }))
    await user.click(screen.getByRole('button', { name: 'Preview' }))

    expect(await screen.findByText('No approved fee structure covers their class.')).toBeInTheDocument()
    expect(screen.getByText('KES 1,000 covered by awards', { exact: false })).toBeInTheDocument()
    expect(sent.map((s) => s.path)).toEqual(['/finance/invoice-runs/preview'])

    await user.click(screen.getByRole('button', { name: 'Issue 2 invoices' }))
    const confirm = within(await screen.findByRole('alertdialog'))
    expect(confirm.getByText(/KES 25,000.50 in all/)).toBeInTheDocument()
    await user.dblClick(confirm.getByRole('button', { name: 'Issue' }))

    expect(await screen.findByText('Issuing invoices for Term 1')).toBeInTheDocument()
    expect(router.state.location.search).toBe('?run=6')
    expect(await screen.findByText('Invoices for Term 1 are issued', {}, { timeout: 5000 })).toBeInTheDocument()

    // What was issued is what was previewed, and only once.
    expect(sent).toHaveLength(2)
    expect(sent[1]).toMatchObject({ path: '/finance/invoice-runs', body: { academic_year_id: 1, term_id: 11, class_ids: [7] } })
    expect(sent[1].body).toEqual(sent[0].body)
  }, 20_000)

  it('raises notes for the differences', async () => {
    const user = userEvent.setup()
    const { sent } = renderPage()
    await user.click(await screen.findByRole('button', { name: 'Preview' }))
    await user.click(await screen.findByRole('button', { name: 'Raise notes for 1' }))
    const dialog = within(await screen.findByRole('dialog'))
    expect(dialog.getByText(/Debit notes of KES 2,500 and credit notes of KES 0/)).toBeInTheDocument()
    await user.type(dialog.getByLabelText('Reason'), 'Fees went up')
    await user.click(dialog.getByRole('button', { name: 'Raise notes' }))
    await waitFor(() => expect(sent.find((s) => s.path.endsWith('/adjust'))?.body).toEqual({ term_id: 11, student_ids: [4], reason: 'Fees went up' }))
    // The preview is asked for again: the difference is now covered.
    await waitFor(() => expect(sent.filter((s) => s.path.endsWith('/preview'))).toHaveLength(2))
  }, 20_000)
})
