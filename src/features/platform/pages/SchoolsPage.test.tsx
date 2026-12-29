import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthContextValue } from '@/auth/context'
import { api } from '@/lib/api/client'
import { SchoolsPage } from './SchoolsPage'

const school = (slug: string, name: string) => ({ uuid: `u-${slug}`, slug, name, short_name: null, county: null, status: 'onboarding' })

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AuthContext.Provider value={{} as AuthContextValue}>
        <MemoryRouter>
          <SchoolsPage />
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
}

describe('SchoolsPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    // jsdom has none, and the invitation switch measures itself with it.
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
    vi.spyOn(api, 'get').mockResolvedValue([school('EP0001', 'Hilltop Academy'), school('riverside', 'Riverside School')])
  })

  it('creates a school without asking for a code, then shows the one it was given', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({
      school: school('EP0002', 'Lakeview Academy'),
      admin_username: 'grace',
      temporary_password: null,
      invitation_sent_to: 'grace@example.test',
    })
    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: /new school/i }))
    expect(screen.queryByLabelText('School code')).toBeNull()

    fireEvent.change(screen.getByLabelText('School name'), { target: { value: 'Lakeview Academy' } })
    fireEvent.change(screen.getByLabelText('First administrator'), { target: { value: 'Grace Head' } })
    fireEvent.change(screen.getByLabelText('Their username'), { target: { value: 'grace' } })
    fireEvent.change(screen.getByLabelText('Their email'), { target: { value: 'grace@example.test' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create school' }))

    expect(await screen.findByText('EP0002')).toBeTruthy()
    expect(post.mock.calls[0][0]).toBe('/platform/schools')
    expect(post.mock.calls[0][1]).not.toHaveProperty('slug')
  })

  it('finds a school by its code in any case', async () => {
    renderPage()
    await screen.findByText('Riverside School')

    fireEvent.change(screen.getByPlaceholderText('Name or school code'), { target: { value: 'ep0001' } })

    expect(screen.getByText('Hilltop Academy')).toBeTruthy()
    expect(screen.queryByText('Riverside School')).toBeNull()
  })
})
