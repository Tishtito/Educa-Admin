import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { EntriesEditor } from './EntriesEditor'

const student = (id: number, name: string, fee_balance: number | null) => ({
  enrolment_id: id, student_id: id, assessment_no: `T-${id}`, name, class_teacher_remarks: null, fee_balance, finance_balance: 1500.5, updated_at: null,
})

function renderEditor(editable: boolean) {
  const sent: unknown[] = []
  vi.spyOn(globalThis, 'fetch').mockImplementation((_input, init) => {
    sent.push(JSON.parse(String(init?.body)))
    return Promise.resolve(new Response(JSON.stringify({ data: { saved: 1 } }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
  })
  const onDirtyChange = vi.fn()
  const entries = { editable, students: [student(1, 'Amani Test', null), student(2, 'Baraka Test', 300)] }
  const router = createMemoryRouter([{ path: '/', element: <EntriesEditor examId={5} classId={7} entries={entries} onDirtyChange={onDirtyChange} /> }])
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { sent, onDirtyChange }
}

describe('report card fee balances', () => {
  afterEach(() => vi.restoreAllMocks())

  it('fills an empty balance from finance, says so, and saves it only when asked', async () => {
    const user = userEvent.setup()
    const { sent, onDirtyChange } = renderEditor(true)
    expect(screen.getByLabelText('Fee balance for Amani Test')).toHaveValue('1500.5')
    expect(screen.getByLabelText('Fee balance for Baraka Test')).toHaveValue('300')
    expect(screen.getAllByText('From finance, not saved yet')).toHaveLength(1)
    // Looking at the page is not work that could be lost.
    expect(onDirtyChange).not.toHaveBeenCalledWith(true)
    expect(sent).toHaveLength(0)

    await user.click(screen.getByRole('button', { name: 'Save 1' }))
    await waitFor(() => expect(screen.queryByText('From finance, not saved yet')).not.toBeInTheDocument())
    expect(sent).toHaveLength(1)
    expect(JSON.stringify(sent[0])).toContain('"fee_balance":1500.5')
    expect(JSON.stringify(sent[0])).not.toContain('"enrolment_id":2')
  })

  it('leaves published cards alone', () => {
    renderEditor(false)
    expect(screen.queryByText('1500.5')).not.toBeInTheDocument()
    expect(screen.queryByText('From finance, not saved yet')).not.toBeInTheDocument()
  })
})
