import { Navigate, type RouteObject } from 'react-router'
import { page } from '@/app/lazyPage'
import { RequireModule, RequirePermission } from '@/auth/guards'

/**
 * Every /finance page. app/router.tsx puts this inside the subscription lock;
 * here it needs the Finance add-on and view_finance, which every GET under
 * /finance asks for. Pages hide what needs more. Menu items are in
 * app/navigation.ts.
 */
export const financeRoutes: RouteObject = {
  path: '/finance',
  element: (
    <RequirePermission permission="view_finance">
      <RequireModule module="finance" />
    </RequirePermission>
  ),
  children: [
    { index: true, element: <Navigate to="/finance/structures" replace /> },
    { path: 'structures', ...page(() => import('./pages/FeeStructuresPage'), 'FeeStructuresPage') },
    {
      element: <RequirePermission permission="manage_fee_structures" fallback="/finance/structures" />,
      children: [{ path: 'structures/new', ...page(() => import('./pages/FeeStructurePage'), 'NewFeeStructurePage') }],
    },
    { path: 'structures/:structureId', ...page(() => import('./pages/FeeStructurePage'), 'FeeStructurePage') },
    { path: 'approvals', ...page(() => import('./pages/ApprovalsPage'), 'ApprovalsPage') },
    { path: 'setup/:tab?', ...page(() => import('./pages/FinanceSetupPage'), 'FinanceSetupPage') },
  ],
}
