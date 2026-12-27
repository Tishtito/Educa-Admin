import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { toast } from 'sonner'
import { RecordPaymentPage } from './RecordPaymentPage'

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() } }))

const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))

const amani = { id: 1, full_name: 'Amani Test', assessment_no: 'T-1', class_name: 'Grade 4' }
const baraka = { id: 2, full_name: 'Baraka Test', assessment_no: 'T-2', class_name: 'Grade 6' }
const guardian = {
  id: 9, name: 'Jane Test', phone: '0700000000', email: null, needs_review: false,
  students: [amani, baraka].map((s) => ({ ...s, relationship: 'Mother', is_primary: true })),
}
const line = (id: number, due_on: string, outstanding: number) => ({ line_id: id, document_number: `INV-2026-0${id}`, category_name: 'Tuition', description: `Tuition ${id}`, due_on, amount: outstanding, outstanding })
const account = (student: typeof amani, lines: ReturnType<typeof line>[]) => {
  const outstanding = lines.reduce((total, l) => total + l.outstanding, 0)
  return {
    student, guardian: { id: 9, name: 'Jane Test', phone: '0700000000', email: null },
    summary: { billed: outstanding, credited: 0, aid: 0, sponsored: 0, paid: 0, outstanding, overdue: 0, prepaid: 0, balance: outstanding, deposits_held: 0 },
    open_lines: lines, deposits: [], pending_refunds: [],
  }
}
const sponsor = { id: 4, name: 'The County', contact_name: null, phone: null, email: null, is_active: true, in_use: true, owed: 6000, paid: 1000, balance: 5000, held: 0 }

/** The payment as the API answers it, for what was sent. */
const recorded = (body: Record<string, unknown>) => ({
  id: 70, number: 'RCT-2026-0070', amount: body.amount, method: body.method, received_on: body.received_on, reference: body.reference ?? null,
  splits: ((body.splits ?? []) as { student_id: number; amount: number }[]).map((s) => ({ student: { id: s.student_id }, amount: s.amount })),
})

function renderAt(path: string, answer?: (body: Record<string, unknown>) => Promise<Response>) {
  const sent: { path: string; body: Record<string, unknown> }[] = []
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = new URL(String(input)).pathname.replace(/^\/api/, '')
    if (init?.method === 'POST') {
      sent.push({ path: url, body: JSON.parse(String(init.body)) })
      return answer?.(sent.at(-1)!.body) ?? json({ success: true, data: recorded(sent.at(-1)!.body) }, 201)
    }
    if (url === '/finance/guardians') return json({ data: [guardian], meta: { current_page: 1, last_page: 1, per_page: 50, total: 1 } })
    if (url === '/finance/guardians/9') return json({ data: guardian })
    if (url === '/finance/students/1/account') return json({ data: account(amani, [line(11, '2026-01-31', 10000), line(12, '2026-02-28', 3000)]) })
    if (url === '/finance/students/2/account') return json({ data: account(baraka, [line(21, '2025-09-30', 5000.5)]) })
    if (url === '/finance/sponsors') return json({ data: [sponsor] })
    if (url === '/finance/sponsors/4') {
      const application = (id: number, amount: number, paid: number) => ({ id, student: amani, scheme: 'County scholarship', document_number: 'INV-1', description: 'Tuition', amount, paid, applied_on: '2026-01-05' })
      return json({ data: { ...sponsor, applications: [application(32, 4000, 0), application(31, 2000, 1000)] } })
    }
    throw new Error(`unexpected request: ${url}`)
  })
  const router = createMemoryRouter(
    [
      { path: '/finance/payments/new', element: <RecordPaymentPage /> },
      { path: '/finance/payments/:id', element: <p>Receipt page</p> },
    ],
    { initialEntries: [path] },
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { sent, router }
}

const choose = async (user: ReturnType<typeof userEvent.setup>, name: string, presses = '{Enter}') => {
  screen.getByRole('combobox', { name }).focus()
  await user.keyboard('{Enter}')
  await user.keyboard(presses)
}

describe('recording a payment', () => {
  afterEach(() => vi.restoreAllMocks())

  it('splits a guardian’s payment oldest first, says what is left over, and records it once', async () => {
    const user = userEvent.setup()
    const { sent, router } = renderAt('/finance/payments/new')

    await user.type(screen.getByLabelText('Find the guardian'), 'Jane')
    await user.click(await screen.findByRole('button', { name: /Jane Test/ }))
    await screen.findByLabelText('Amount for Baraka Test')

    // More than both owe: 18,000.50. Nobody is named for the rest.
    await user.type(screen.getByLabelText('Amount (KES)'), '20,000')
    expect(screen.getByLabelText('Amount for Amani Test')).toHaveValue('13000')
    expect(screen.getByLabelText('Amount for Baraka Test')).toHaveValue('5000.50')
    expect(screen.getByText('KES 1,999.50')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /in advance for Amani Test/ }))
    expect(screen.getByLabelText('Amount for Amani Test')).toHaveValue('14999.50')
    expect(screen.queryByText(/Unidentified/)).not.toBeInTheDocument()

    // The method was forgotten.
    await user.click(screen.getByRole('button', { name: 'Record payment' }))
    expect(screen.getByText('Choose how it was paid.')).toBeInTheDocument()
    await choose(user, 'How it was paid', '{ArrowDown}{Enter}')
    expect(screen.queryByText('Choose how it was paid.')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Record payment' }))
    expect(screen.getByText('Enter the M-Pesa code.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Reference'), 'SAB1')
    await user.click(screen.getByRole('button', { name: 'Record payment' }))

    const confirm = within(await screen.findByRole('alertdialog'))
    expect(confirm.getByText(/Amani Test: KES 14,999.50, of which KES 1,999.50 in advance/)).toBeInTheDocument()
    expect(sent).toHaveLength(0)
    await user.dblClick(confirm.getByRole('button', { name: 'Record' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/finance/payments/70'))
    expect(sent).toHaveLength(1)
    expect(sent[0]).toMatchObject({
      path: '/finance/payments',
      body: { payer_type: 'guardian', guardian_id: 9, method: 'mpesa', reference: 'SAB1', amount: 20000, splits: [{ student_id: 1, amount: 14999.5 }, { student_id: 2, amount: 5000.5 }] },
    })
    expect(sent[0].body.splits).toEqual([{ student_id: 1, amount: 14999.5 }, { student_id: 2, amount: 5000.5 }])
  }, 20_000)

  it('starts from one pupil, sends chosen charges and shows the API’s errors beside the fields', async () => {
    const user = userEvent.setup()
    const { sent } = renderAt('/finance/payments/new?student=1', () =>
      json({ success: false, message: 'Invalid', errors: { reference: ['This reference is already recorded on receipt RCT-1 of 2 Mar 2026.'], 'splits.0.allocations.0.amount': ['Too much for this charge.'] } }, 422),
    )
    // The guardian is filled in, but the other pupil waits to be added.
    await screen.findByLabelText('Amount for Amani Test')
    expect(screen.getByRole('button', { name: 'Baraka Test' })).toBeInTheDocument()

    await user.type(screen.getByLabelText('Amount (KES)'), '3000')
    await user.click(screen.getByRole('button', { name: 'Choose the charges' }))
    await user.clear(screen.getByLabelText(/Tuition 11/))
    await user.type(screen.getByLabelText(/Tuition 12/), '3000.01')
    await choose(user, 'How it was paid')
    await user.click(screen.getByRole('button', { name: 'Record payment' }))
    expect(screen.getByText('Only KES 3,000 is left on this.')).toBeInTheDocument()

    await user.clear(screen.getByLabelText(/Tuition 12/))
    await user.type(screen.getByLabelText(/Tuition 12/), '3000')
    await user.click(screen.getByRole('button', { name: 'Record payment' }))
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Record' }))

    expect(await screen.findByText(/already recorded on receipt RCT-1/)).toBeInTheDocument()
    expect(screen.getByText('Too much for this charge.')).toBeInTheDocument()
    expect(sent[0].body.splits).toEqual([{ student_id: 1, amount: 3000, allocations: [{ line_id: 12, amount: 3000 }] }])
  }, 20_000)

  it('sends the same key when a try got no answer, and says so when the first one had been saved', async () => {
    const user = userEvent.setup()
    let first: Record<string, unknown> | null = null
    const { sent, router } = renderAt('/finance/payments/new?student=1', (body) => {
      if (!first) {
        first = body
        return Promise.reject(new TypeError('Failed to fetch'))
      }
      // As the API answers a key it knows.
      if (body.amount !== first.amount) return json({ success: false, message: 'This was already recorded as receipt RCT-2026-0070, for KES 1,000.00. If that is wrong, reverse it and record it again.' }, 409)
      return json({ success: true, data: recorded(first) })
    })
    await screen.findByLabelText('Amount for Amani Test')
    await user.type(screen.getByLabelText('Amount (KES)'), '1000')
    await choose(user, 'How it was paid')
    const record = async () => {
      await user.click(screen.getByRole('button', { name: 'Record payment' }))
      await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Record' }))
    }
    await record()
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('will not be recorded twice'), expect.anything())

    await user.type(screen.getByLabelText('Amount (KES)'), '{Backspace}5')
    await record()
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('already recorded as receipt RCT-2026-0070')))

    // The amount put back, but a reference added: the API answers with the first one.
    await user.type(screen.getByLabelText('Amount (KES)'), '{Backspace}0')
    await user.type(screen.getByLabelText('Reference (optional)'), 'Slip 9')
    await record()
    await waitFor(() => expect(router.state.location.pathname).toBe('/finance/payments/70'))
    expect(sent[0].body.client_key).toMatch(/^[0-9a-f-]{36}$/)
    expect(new Set(sent.map((s) => s.body.client_key)).size).toBe(1)
    expect(sent.map((s) => s.body.amount)).toEqual([1000, 1005, 1000])
    expect(toast.warning).toHaveBeenCalledWith(expect.stringContaining('What you changed after that was not'), expect.anything())
  }, 20_000)

  it('puts a sponsor’s money on what they owe and holds the rest', async () => {
    const user = userEvent.setup()
    const { sent } = renderAt('/finance/payments/new?sponsor=4')
    await screen.findByRole('button', { name: 'Choose what it pays' })
    await user.type(screen.getByLabelText('Amount (KES)'), '6000')
    expect(screen.getByText('Held for the sponsor').nextSibling).toHaveTextContent('KES 1,000')

    await user.click(screen.getByRole('button', { name: 'Choose what it pays' }))
    const [first] = screen.getAllByLabelText(/Amani Test: Tuition/)
    // Award 31 is older by id and half paid.
    expect(first).toHaveValue('1000')
    await user.clear(first)
    await choose(user, 'How it was paid')
    await user.click(screen.getByRole('button', { name: 'Record payment' }))
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Record' }))
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0].body).toMatchObject({ payer_type: 'sponsor', fee_sponsor_id: 4, amount: 6000, sponsor_allocations: [{ application_id: 32, amount: 4000 }] })
    expect(sent[0].body).not.toHaveProperty('splits')
  }, 20_000)
})
