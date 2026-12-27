import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import type { Permission } from '@/lib/permissions'
import { AuthContext, type AuthContextValue } from './context'
import { RequireModule, RequirePermission } from './guards'

function renderAt(modules: string[], permissions: Permission[]) {
  const auth = {
    school: { name: 'Hilltop', slug: 'hilltop', modules },
    can: (...asked: Permission[]) => asked.some((p) => permissions.includes(p)),
  } as unknown as AuthContextValue
  const router = createMemoryRouter(
    [
      { path: '/', element: <p>Start page</p> },
      {
        path: '/finance',
        element: (
          <RequirePermission permission="view_finance">
            <RequireModule module="finance" />
          </RequirePermission>
        ),
        children: [{ index: true, element: <p>Fees</p> }],
      },
    ],
    { initialEntries: ['/finance'] },
  )
  render(
    <AuthContext.Provider value={auth}>
      <RouterProvider router={router} />
    </AuthContext.Provider>,
  )
}

describe('RequireModule', () => {
  it('opens the page when the school has the add-on', () => {
    renderAt(['finance'], ['view_finance'])
    expect(screen.getByText('Fees')).toBeInTheDocument()
  })

  it('says why when the school does not have it', () => {
    renderAt([], ['view_finance'])
    expect(screen.queryByText('Fees')).not.toBeInTheDocument()
    expect(screen.getByText('Hilltop does not have Finance')).toBeInTheDocument()
  })

  it('sends people without the permission to the start page, module or not', () => {
    renderAt([], [])
    expect(screen.getByText('Start page')).toBeInTheDocument()
  })
})
