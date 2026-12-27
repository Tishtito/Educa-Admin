import { Link } from 'react-router'
import { HandCoinsIcon, PlusIcon, UploadIcon } from 'lucide-react'
import { useAuth } from '@/auth/useAuth'
import { PageHeader } from '@/components/data/PageHeader'
import { EmptyState, QueryState } from '@/components/data/QueryState'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatKes } from '@/lib/format'
import { FilterSelect } from '../components/FilterSelect'
import { Pager } from '../components/Pager'
import { PaymentsTable } from '../components/PaymentsTable'
import { PupilFilterNote } from '../components/PupilFilterNote'
import { SearchBox } from '../components/SearchBox'
import { paymentMethodLabel } from '../labels'
import { usePayments } from '../ledgerApi'
import type { PaymentMethod } from '../types'
import { useUrlFilters } from '../useUrlFilters'

const methods = Object.keys(paymentMethodLabel) as PaymentMethod[]

export function PaymentsPage() {
  const { can } = useAuth()
  const { get, number, oneOf, page, set } = useUrlFilters()
  const unidentified = get('view') === 'unidentified'
  const studentId = number('student')
  const status = oneOf('status', ['recorded', 'reversed'] as const)
  const payments = usePayments({
    from: get('from'),
    to: get('to'),
    method: oneOf('method', methods),
    status: unidentified ? undefined : status,
    student_id: studentId,
    q: get('q'),
    unidentified,
    page,
  })
  const filtered = ['from', 'to', 'method', 'status', 'student', 'q'].some((name) => get(name))
  const record = can('record_fee_payments')

  return (
    <>
      <PageHeader
        title="Payments"
        description="Money received. A payment is never edited: a wrong one is reversed and recorded again."
        actions={
          record && (
            <>
              <Button variant="outline" asChild>
                <Link to="/finance/payments/import">
                  <UploadIcon /> Import a statement
                </Link>
              </Button>
              <Button asChild>
                <Link to={`/finance/payments/new${studentId ? `?student=${studentId}` : ''}`}>
                  <PlusIcon /> Record a payment
                </Link>
              </Button>
            </>
          )
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Tabs value={unidentified ? 'unidentified' : 'all'} onValueChange={(v) => set({ view: v === 'all' ? null : v })}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="unidentified">Unidentified</TabsTrigger>
          </TabsList>
        </Tabs>
        <SearchBox label="Search payments" placeholder="Receipt, reference, payer or pupil" value={get('q') ?? ''} onSearch={(q) => set({ q })} />
        <FilterSelect label="Method" all="Any method" className="w-40" options={methods.map((m) => ({ value: m, label: paymentMethodLabel[m] }))} value={get('method')} onChange={(method) => set({ method })} />
        {!unidentified && (
          <FilterSelect
            label="Status"
            all="Any status"
            className="w-36"
            options={[
              { value: 'recorded', label: 'Recorded' },
              { value: 'reversed', label: 'Reversed' },
            ]}
            value={status}
            onChange={(value) => set({ status: value })}
          />
        )}
        <Input type="date" className="w-36" aria-label="From" value={get('from') ?? ''} onChange={(e) => set({ from: e.target.value })} />
        <Input type="date" className="w-36" aria-label="To" value={get('to') ?? ''} onChange={(e) => set({ to: e.target.value })} />
      </div>
      {studentId && <PupilFilterNote studentId={studentId} what="payments" onClear={() => set({ student: null })} />}
      <QueryState query={payments}>
        {(result) => (
          <>
            <p className="mb-3 text-sm text-muted-foreground">
              Received <span className="font-medium text-foreground tabular-nums">{formatKes(result.meta.totals.received)}</span>
              {result.meta.totals.unidentified > 0 && (
                <>
                  , of which <span className="font-medium text-foreground tabular-nums">{formatKes(result.meta.totals.unidentified)}</span> is unidentified
                </>
              )}
              . Reversed payments, balances brought forward and deposits used for fees are not counted.
            </p>
            {result.data.length === 0 ? (
              <EmptyState
                icon={<HandCoinsIcon />}
                title={unidentified ? 'Nothing is unidentified' : filtered ? 'No payments match' : 'No payments yet'}
                description={unidentified ? 'Every payment has somebody named for it.' : undefined}
              />
            ) : (
              <>
                <PaymentsTable payments={result.data} />
                <Pager meta={result.meta} onPage={(p) => set({ page: p })} />
              </>
            )}
          </>
        )}
      </QueryState>
    </>
  )
}
