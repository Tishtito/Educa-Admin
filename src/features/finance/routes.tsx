import type { RouteObject } from 'react-router'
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
    { index: true, ...page(() => import('./pages/OverviewPage'), 'OverviewPage') },
    { path: 'invoices', ...page(() => import('./pages/InvoicesPage'), 'InvoicesPage') },
    {
      element: <RequirePermission permission="issue_fee_invoices" fallback="/finance/invoices" />,
      children: [
        { path: 'invoices/run', ...page(() => import('./pages/InvoiceTermPage'), 'InvoiceTermPage') },
        { path: 'invoices/opening-balances', ...page(() => import('./pages/OpeningBalancesPage'), 'OpeningBalancesPage') },
      ],
    },
    { path: 'invoices/:documentId', ...page(() => import('./pages/InvoicePage'), 'InvoicePage') },
    { path: 'payments', ...page(() => import('./pages/PaymentsPage'), 'PaymentsPage') },
    {
      element: <RequirePermission permission="record_fee_payments" fallback="/finance/payments" />,
      children: [
        { path: 'payments/new', ...page(() => import('./pages/RecordPaymentPage'), 'RecordPaymentPage') },
        { path: 'payments/import', ...page(() => import('./pages/PaymentImportPage'), 'PaymentImportPage') },
      ],
    },
    { path: 'payments/:paymentId', ...page(() => import('./pages/PaymentPage'), 'PaymentPage') },
    { path: 'refunds', ...page(() => import('./pages/RefundsPage'), 'RefundsPage') },
    { path: 'pupils/:studentId', ...page(() => import('./pages/PupilAccountPage'), 'PupilAccountPage') },
    { path: 'scholarships/:tab?', ...page(() => import('./pages/ScholarshipsPage'), 'ScholarshipsPage') },
    { path: 'scholarships/sponsors/:sponsorId', ...page(() => import('./pages/SponsorPage'), 'SponsorPage') },
    { path: 'arrears', ...page(() => import('./pages/ArrearsPage'), 'ArrearsPage') },
    { path: 'arrears/notices', ...page(() => import('./pages/NoticesPage'), 'NoticesPage') },
    { path: 'revenue', ...page(() => import('./pages/RevenuePage'), 'RevenuePage') },
    { path: 'statements', ...page(() => import('./pages/StatementsPage'), 'StatementsPage') },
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
