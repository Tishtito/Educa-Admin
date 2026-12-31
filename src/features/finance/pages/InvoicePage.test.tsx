import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router'
import { AuthContext, type AuthContextValue } from '@/auth/context'
import type { FeeDocumentDetail } from '../types'
import { InvoicePage } from './InvoicePage'

const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))
const invoice: FeeDocumentDetail = {
  id: 44, type: 'invoice', status: 'issued', number: 'INV-2026-00044', student: { id: 1, full_name: 'Amani Test', assessment_no: 'T-1', class_name: 'Grade 4' },
  guardian_name: 'Mama Amani', term_name: 'Term 1', total: 1000, outstanding: 1000, issued_on: '2026-01-05', reason: null, lines: [], related_document: null, created_by: null,
  email_to: { name: 'Mama Amani', email: 'mama@example.test' }, last_emailed: null,
}

function renderPage(document: FeeDocumentDetail, can = true) {
  const sent: string[] = []
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    if (init?.method === 'POST') {
      sent.push(new URL(String(input)).pathname)
      return json({ success: true, data: { sent_to: 'mama@example.test' } }, 202)
    }
    return json({ data: sent.length > 0 ? { ...document, last_emailed: { status: 'sent', recipient: 'mama@example.test', error: null, at: '2026-01-06T08:00:00+00:00' } } : document })
  })
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AuthContext.Provider value={{ can: () => can } as unknown as AuthContextValue}>
        <MemoryRouter initialEntries={['/finance/invoices/44']}>
          <Routes>
            <Route path="/finance/invoices/:documentId" element={<InvoicePage />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
  return sent
}

describe('emailing one invoice', () => {
  afterEach(() => vi.restoreAllMocks())

  it('names the address before sending, then says when it went', async () => {
    const user = userEvent.setup()
    const sent = renderPage(invoice)
    await user.click(await screen.findByRole('button', { name: 'Email' }))
    const confirm = within(await screen.findByRole('alertdialog'))
    expect(confirm.getByText('mama@example.test')).toBeInTheDocument()
    expect(sent).toHaveLength(0)
    await user.click(confirm.getByRole('button', { name: 'Send' }))
    expect(await screen.findByText(/Last emailed .* to mama@example.test/)).toBeInTheDocument()
    expect(sent).toEqual([expect.stringMatching(/\/finance\/documents\/44\/email$/)])
  })

  it('offers nothing without an address or the permission', async () => {
    renderPage({ ...invoice, email_to: { name: 'Mama Amani', email: null } })
    expect(await screen.findByText('Mama Amani has no usable email address.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Email' })).not.toBeInTheDocument()
  })

  it('needs the permission to issue invoices', async () => {
    renderPage(invoice, false)
    expect(await screen.findByText('INV-2026-00044')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Email' })).not.toBeInTheDocument()
  })
})
