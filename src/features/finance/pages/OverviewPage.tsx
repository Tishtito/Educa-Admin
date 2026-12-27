import { Link } from 'react-router'
import { PlusIcon } from 'lucide-react'
import { useAuth } from '@/auth/useAuth'
import { PageHeader } from '@/components/data/PageHeader'
import { EmptyState, ErrorPanel, QueryState } from '@/components/data/QueryState'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAcademicYears } from '@/features/reference/api'
import { formatKes } from '@/lib/format'
import { CollectionBars } from '../components/CollectionBars'
import { Figure, FigureGrid } from '../components/Figure'
import { FilterSelect } from '../components/FilterSelect'
import { PaymentsTable } from '../components/PaymentsTable'
import { YearSelect } from '../components/YearSelect'
import { ageBuckets, ageLabel } from '../labels'
import { useOverview } from '../reportsApi'
import type { Overview } from '../types'
import { useUrlFilters } from '../useUrlFilters'

export function OverviewPage() {
  const { can } = useAuth()
  const { number, set } = useUrlFilters()
  const years = useAcademicYears()
  const year = years.data?.find((y) => y.id === number('year')) ?? years.data?.find((y) => y.is_current) ?? years.data?.[0]
  const term = year?.terms.find((t) => t.id === number('term'))
  const overview = useOverview(year?.id ?? null, term?.id ?? null)

  return (
    <>
      <PageHeader
        title="Finance"
        description="The bills of the chosen year or term as they stand today. For money received between two dates, see Revenue."
        actions={
          can('record_fee_payments') && (
            <Button asChild>
              <Link to="/finance/payments/new">
                <PlusIcon /> Record a payment
              </Link>
            </Button>
          )
        }
      />
      {years.isError ? (
        <ErrorPanel error={years.error} onRetry={() => void years.refetch()} />
      ) : years.data?.length === 0 ? (
        <EmptyState title="No academic year" description="Create an academic year under School set-up → Calendar first." />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            <YearSelect years={years.data ?? []} value={year?.id ?? null} onChange={(id) => set({ year: id, term: null })} />
            <FilterSelect label="Term" all="The whole year" options={(year?.terms ?? []).map((t) => ({ value: t.id, label: t.name }))} value={term?.id} onChange={(v) => set({ term: v })} />
          </div>
          <QueryState query={overview}>
            {(data) => <Figures overview={data} arrearsQuery={term ? `term=${term.id}` : `year=${year?.id}`} period={term ? `${term.name}, ${year?.name}` : (year?.name ?? '')} />}
          </QueryState>
        </>
      )}
    </>
  )
}

function Figures({ overview: o, arrearsQuery, period }: { overview: Overview; arrearsQuery: string; period: string }) {
  return (
    <div className="grid gap-4">
      {o.pending_approvals > 0 && (
        <Link to="/finance/approvals" className="rounded-xl border bg-primary/5 px-4 py-3 text-sm font-medium hover:bg-primary/10">
          {o.pending_approvals} waiting for approval
        </Link>
      )}
      <section className="grid gap-2">
        <h2 className="text-sm font-medium">Bills for {period}</h2>
        <FigureGrid>
          <Figure label="Billed" value={o.billed} hint={o.credited > 0 || o.aid > 0 ? `less ${formatKes(o.credited)} credits and ${formatKes(o.aid)} aid` : undefined} strong />
          <Figure label="Collected of these bills" value={o.collected} hint={o.collection_rate === null ? undefined : `${o.collection_rate}% settled${o.settled_otherwise > 0 ? `, with ${formatKes(o.settled_otherwise)} more from deposits used and balances brought forward` : ''}`} strong />
          <Figure label="Families still owe" value={o.outstanding} hint="Deposits included" to={`/finance/arrears?${arrearsQuery}`} strong />
          <Figure label="Overdue, of that" value={o.overdue} to={`/finance/arrears?${arrearsQuery}`} strong />
        </FigureGrid>
        <p className="text-xs text-muted-foreground">Refundable deposits are not in billed or collected: they are held, not earned.</p>
      </section>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Collected, by fee type</CardTitle>
            <CardDescription>The dark part of each bar is collected; the full bar is billed.</CardDescription>
          </CardHeader>
          <CardContent>{o.by_category.length === 0 ? <p className="text-sm text-muted-foreground">Nothing billed yet.</p> : <CollectionBars rows={o.by_category} />}</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">How long it has been owed</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="divide-y text-sm">
              {ageBuckets.map((bucket) => (
                <div key={bucket} className="flex justify-between gap-3 py-1.5">
                  <dt>{ageLabel[bucket]}</dt>
                  <dd className="tabular-nums">{formatKes(o.ageing[bucket])}</dd>
                </div>
              ))}
              <div className="flex justify-between gap-3 py-1.5 font-medium">
                <dt>In all</dt>
                <dd className="tabular-nums">{formatKes(o.outstanding)}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      </div>

      <section className="grid gap-2">
        <h2 className="text-sm font-medium">Also held and owed</h2>
        <FigureGrid>
          <Figure label={`Sponsors owe, for ${period}`} value={o.sponsors_owe} to="/finance/scholarships/sponsors" />
          <Figure label="Paid in advance" value={o.prepaid} />
          <Figure label="Unidentified" value={o.unidentified} to="/finance/payments?view=unidentified" />
          <Figure label="Deposits held" value={o.deposits_held} />
        </FigureGrid>
      </section>

      <section className="grid gap-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium">Latest payments</h2>
          <Link to="/finance/payments" className="text-xs font-medium underline underline-offset-2">
            All payments
          </Link>
        </div>
        {o.recent_payments.length === 0 ? <p className="text-sm text-muted-foreground">No payments yet.</p> : <PaymentsTable payments={o.recent_payments} />}
      </section>
    </div>
  )
}
