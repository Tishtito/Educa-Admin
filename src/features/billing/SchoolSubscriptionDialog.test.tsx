import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { SchoolModule } from '@/lib/api/types'
import { SchoolSubscriptionDialog } from './SchoolSubscriptionDialog'

/** Adding, pricing and removing Finance: removal stops a school's access, so it is asked twice. */
describe('SchoolSubscriptionDialog: Finance', () => {
  const json = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } }))

  function open(modules: SchoolModule[]) {
    const sent: unknown[] = []
    const state = {
      data: {
        subscription: {
          status: 'active', paid_until: '2027-01-17', days_left: 30, is_trial: false, cycle_months: 4, price_kes: 12000,
          cycle_price_kes: 12000 + modules.reduce((sum, m) => sum + (m.price_kes ?? 0), 0), credit_kes: 0, amount_due_kes: 12000, modules,
        },
        history: [],
      },
    }
    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = String(input)
      if (url.endsWith('/platform/schools/u-1/subscription')) return json(state)
      if (url.endsWith('/platform/schools/u-1/modules/finance') && init?.method === 'PUT') {
        sent.push(JSON.parse(String(init.body)))
        return json(state)
      }
      throw new Error(`unexpected request: ${url}`)
    })
    const onClose = vi.fn()
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <SchoolSubscriptionDialog school={{ uuid: 'u-1', name: 'Hilltop' }} onClose={onClose} />
      </QueryClientProvider>,
    )
    return { sent, onClose }
  }

  afterEach(() => vi.restoreAllMocks())

  it('adds Finance with a price and a reason, and shows the new total first', async () => {
    const user = userEvent.setup()
    const { sent, onClose } = open([])

    await user.click(await screen.findByRole('tab', { name: 'Modules' }))
    await user.click(screen.getByRole('switch', { name: /Finance/ }))
    await user.type(screen.getByLabelText('Finance price per cycle (KES)'), '5000')
    expect(screen.getByText(/a cycle costs KES 17,000/)).toBeInTheDocument()

    await user.type(screen.getByLabelText('Reason'), 'Signed for finance')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(sent).toEqual([{ enabled: true, price_kes: 5000, reason: 'Signed for finance' }])
  })

  it('asks before removing it, and says nothing is deleted', async () => {
    const user = userEvent.setup()
    const { sent, onClose } = open([{ module: 'finance', name: 'Finance', price_kes: 5000 }])

    await user.click(await screen.findByRole('tab', { name: 'Modules' }))
    await user.click(screen.getByRole('switch', { name: /Finance/ }))

    // No reason yet: said on the field, before the confirmation.
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByText('Say why, for the record.')).toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()

    await user.type(screen.getByLabelText('Reason'), 'No longer wanted')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Nothing is deleted')
    expect(sent).toEqual([])

    await user.click(screen.getByRole('button', { name: 'Remove Finance' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(sent).toEqual([{ enabled: false, price_kes: null, reason: 'No longer wanted' }])
  })
})
