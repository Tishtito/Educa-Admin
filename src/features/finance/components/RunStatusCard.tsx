import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { AlertCircleIcon, CheckCircle2Icon, Loader2Icon } from 'lucide-react'
import { ErrorPanel } from '@/components/data/QueryState'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDate, formatKes } from '@/lib/format'
import { financeKeys } from '../api'
import { useInvoiceRun } from '../ledgerApi'
import { runProgress } from '../runs'
import { RunEmails } from './RunEmails'
import { ProblemsCard } from './RunPreview'

/** A run as it goes. expected comes from the preview, and is unknown for one opened later. */
export function RunStatusCard({ runId, expected, termId }: { runId: number; expected: number | null; termId: number | null }) {
  const query = useInvoiceRun(runId)
  const run = query.data
  const queryClient = useQueryClient()
  const status = run?.status
  const working = useRef(false)

  // Balances and lists read while it worked are out of date once it ends.
  useEffect(() => {
    const busy = status === 'queued' || status === 'running'
    if (working.current && !busy) void queryClient.invalidateQueries({ queryKey: financeKeys.all })
    working.current = busy
  }, [status, queryClient])

  if (!run) return query.isError ? <ErrorPanel error={query.error} onRetry={() => void query.refetch()} /> : <Skeleton className="h-32 w-full" />

  const busy = run.status === 'queued' || run.status === 'running'
  const progress = runProgress(run, expected)

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            {busy ? <Loader2Icon className="size-4 animate-spin" /> : run.status === 'completed' ? <CheckCircle2Icon className="size-4 text-emerald-600" /> : <AlertCircleIcon className="size-4 text-destructive" />}
            {run.status === 'queued' && `Invoices for ${run.term_name} are queued`}
            {run.status === 'running' && `Issuing invoices for ${run.term_name}`}
            {run.status === 'completed' && `Invoices for ${run.term_name} are issued`}
            {run.status === 'failed' && `Invoicing ${run.term_name} stopped`}
          </CardTitle>
          <CardDescription>{busy ? 'You can leave this page; it carries on.' : `Dated ${formatDate(run.issued_on)}${run.requested_by ? `, asked for by ${run.requested_by}` : ''}.`}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm" role="status">
          {busy && progress !== null && <Progress value={progress} aria-label="Invoices issued" />}
          <p>
            <span className="font-medium">
              {run.invoices_count} {run.invoices_count === 1 ? 'invoice' : 'invoices'}
            </span>
            {busy && expected ? ` of ${expected}` : ''}, {formatKes(run.total)} in all.
            {run.skipped_count > 0 && ` ${run.skipped_count} already had one or have nothing to pay.`}
          </p>
          {run.error && <p className="text-destructive">{run.error}</p>}
          {query.isError && <p className="text-muted-foreground">Could not ask how it is going. Trying again…</p>}
          {!busy && (
            <Button variant="outline" size="sm" className="justify-self-start" asChild>
              <Link to={`/finance/invoices?type=invoice${termId ? `&term=${termId}` : ''}`}>See the invoices</Link>
            </Button>
          )}
        </CardContent>
      </Card>
      {!busy && run.emails && <RunEmails runId={runId} emails={run.emails} />}
      {!busy && <ProblemsCard problems={run.problems} />}
    </>
  )
}
