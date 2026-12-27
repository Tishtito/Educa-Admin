import { render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { api } from '@/lib/api/client'
import { session } from '@/lib/api/session'
import { AuthProvider } from './AuthProvider'
import { useAuth } from './useAuth'

const stored: Record<string, string | null> = {}
vi.mock('@/lib/storage', () => ({
  storage: {
    get: vi.fn(async (key: string) => stored[key] ?? null),
    set: vi.fn(async (key: string, value: string | null) => {
      stored[key] = value
    }),
  },
  StorageKeys: { token: 'token', actingSchool: 'acting_school' },
}))

const json = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))

function Probe() {
  const { status, school } = useAuth()
  return <p>{status === 'authenticated' ? `modules: ${school?.modules?.join(',') || 'none'}` : status}</p>
}

const renderApp = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthProvider>
        <Probe />
      </AuthProvider>
    </QueryClientProvider>,
  )

/** Add-ons change while people are signed in: what is on the device must not outlive them. */
describe('AuthProvider: add-ons', () => {
  afterEach(() => vi.restoreAllMocks())

  it('asks again which add-ons the school a superadmin left open has', async () => {
    stored.token = '1|t'
    stored.acting_school = JSON.stringify({ uuid: 'u-1', slug: 'hilltop', name: 'Hilltop' })
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input)
      if (url.endsWith('/auth/me')) return json(200, { data: { is_platform_admin: true, permissions: ['access_admin_app'], school: null } })
      if (url.includes('/platform/schools?search=hilltop')) return json(200, { data: [{ uuid: 'u-1', slug: 'hilltop', name: 'Hilltop', modules: ['finance'] }] })
      throw new Error(`unexpected request: ${url}`)
    })

    renderApp()

    expect(await screen.findByText('modules: finance')).toBeInTheDocument()
    expect(session.actingSchool?.modules).toEqual(['finance'])
  })

  it('reloads the school when the API says it no longer has the add-on', async () => {
    stored.token = '1|t'
    stored.acting_school = null
    let modules = ['finance']
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input)
      if (url.endsWith('/auth/me')) {
        return json(200, { data: { is_platform_admin: false, permissions: ['access_admin_app'], school: { slug: 'hilltop', name: 'Hilltop', modules } } })
      }
      return json(403, { success: false, message: 'Hilltop does not have the Finance module. Ask Elimu Pass to add it.', module_required: 'finance' })
    })

    renderApp()
    expect(await screen.findByText('modules: finance')).toBeInTheDocument()

    modules = []
    await expect(api.get('/finance/structures')).rejects.toThrow('does not have the Finance module')
    await waitFor(() => expect(screen.getByText('modules: none')).toBeInTheDocument())
  })
})
