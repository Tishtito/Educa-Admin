import { useState } from 'react'
import { Link } from 'react-router'
import { PlusIcon, Undo2Icon } from 'lucide-react'
import { useAuth } from '@/auth/useAuth'
import { Field } from '@/components/data/Field'
import { FormDialog } from '@/components/data/FormDialog'
import { PageHeader } from '@/components/data/PageHeader'
import { EmptyState, QueryState } from '@/components/data/QueryState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDate, formatKes } from '@/lib/format'
import { cn } from '@/lib/utils'
import { FilterSelect } from '../components/FilterSelect'
import { Pager } from '../components/Pager'
import { PupilFilterNote } from '../components/PupilFilterNote'
import { PupilLink } from '../components/PupilLink'
import { PupilPicker } from '../components/PupilPicker'
import { RefundDialog } from '../components/RefundDialog'
import { approvalStatus, receiptMethodLabel, refundDestinationLabel, refundSourceLabel } from '../labels'
import { useRefunds, useStudentAccount } from '../ledgerApi'
import { canRefund, waitingRefunds } from '../refunds'
import type { ApprovalStatus, Refund } from '../types'
import { useUrlFilters } from '../useUrlFilters'

const statuses = Object.keys(approvalStatus) as ApprovalStatus[]

export function RefundsPage() {
  const { can } = useAuth()
  const { number, oneOf, page, set } = useUrlFilters()
  const status = oneOf('status', statuses)
  const studentId = number('student')
  const refunds = useRefunds({ status, student_id: studentId, page })
  const [asking, setAsking] = useState(false)

  return (
    <>
      <PageHeader
        title="Refunds"
        description="Money given back: paid in advance, unidentified, a deposit, or held for a sponsor. A deposit can also be used for the pupil’s fees."
        actions={
          can('record_fee_payments') && (
            <Button onClick={() => setAsking(true)}>
              <PlusIcon /> Request a refund
            </Button>
          )
        }
      />
      <div className="mb-4">
        <FilterSelect label="Status" all="Any status" options={statuses.map((s) => ({ value: s, label: approvalStatus[s].label }))} value={status} onChange={(value) => set({ status: value })} />
      </div>
      {studentId && <PupilFilterNote studentId={studentId} what="refunds" onClear={() => set({ student: null })} />}
      <QueryState query={refunds}>
        {(result) =>
          result.data.length === 0 ? (
            <EmptyState icon={<Undo2Icon />} title={status || studentId ? 'No refunds match' : 'No refunds yet'} />
          ) : (
            <>
              <RefundsTable refunds={result.data} highlight={number('show')} />
              <Pager meta={result.meta} onPage={(p) => set({ page: p })} />
            </>
          )
        }
      </QueryState>
      {asking && <PickPupilThenRefund onClose={() => setAsking(false)} />}
    </>
  )
}

function RefundsTable({ refunds, highlight }: { refunds: Refund[]; highlight?: number }) {
  return (
    <Card className="overflow-x-auto p-0">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Refund</TableHead>
            <TableHead className="hidden sm:table-cell">Whose</TableHead>
            <TableHead className="hidden md:table-cell">Paid to</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Amount</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {refunds.map((r) => {
            const whose = r.student ? <PupilLink student={r.student} /> : r.sponsor ? (
              <Link to={`/finance/scholarships/sponsors/${r.sponsor.id}`} className="font-medium hover:underline">
                {r.sponsor.name}
              </Link>
            ) : (
              r.payment_number && <span>Receipt {r.payment_number}</span>
            )
            return (
              <TableRow key={r.id} className={cn(r.id === highlight && 'bg-primary/5')}>
                <TableCell className="whitespace-normal">
                  <div className="font-medium">
                    {r.category_name ?? refundSourceLabel[r.source]}
                    {r.destination === 'fees' && ` (${refundDestinationLabel.fees.toLowerCase()})`}
                  </div>
                  <div className="text-xs text-muted-foreground">{[r.number, r.refunded_on && formatDate(r.refunded_on), r.reason].filter(Boolean).join(' · ')}</div>
                  <div className="mt-1 sm:hidden">{whose}</div>
                </TableCell>
                <TableCell className="hidden whitespace-normal sm:table-cell">{whose}</TableCell>
                <TableCell className="hidden whitespace-normal md:table-cell">
                  {r.paid_to ?? '—'}
                  <div className="text-xs text-muted-foreground">{[r.method && receiptMethodLabel[r.method], r.reference].filter(Boolean).join(' ')}</div>
                </TableCell>
                <TableCell>
                  <Badge variant={approvalStatus[r.status].variant}>{approvalStatus[r.status].label}</Badge>
                </TableCell>
                <TableCell className="text-right whitespace-nowrap tabular-nums">{formatKes(r.amount)}</TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </Card>
  )
}

function PickPupilThenRefund({ onClose }: { onClose: () => void }) {
  const [pupilId, setPupilId] = useState<number | null>(null)
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState<string>()
  const account = useStudentAccount(pupilId)

  if (confirmed && account.data) return <RefundDialog of={{ account: account.data }} onClose={onClose} />

  function next() {
    if (!pupilId) return setError('Choose the pupil.')
    if (!account.data) return
    if (canRefund({ account: account.data })) setConfirmed(true)
    else setError(
        waitingRefunds(account.data) > 0
          ? `Everything held for ${account.data.student.full_name} is already in a request waiting for approval.`
          : `Nothing is held for ${account.data.student.full_name}: no deposit and nothing paid in advance.`,
      )
  }

  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()} title="Request a refund" submitLabel="Next" busy={pupilId !== null && account.isPending} onSubmit={next}>
      <PupilPicker value={pupilId} onPick={(s) => (setPupilId(s?.id ?? null), setError(undefined))} error={error ?? (account.isError ? account.error.message : undefined)} />
      <Field label="Other money">
        <p className="text-sm text-muted-foreground">
          Open the payment under{' '}
          <Link to="/finance/payments?view=unidentified" className="font-medium underline underline-offset-2">
            Payments → Unidentified
          </Link>{' '}
          to refund unidentified money, or the sponsor under{' '}
          <Link to="/finance/scholarships/sponsors" className="font-medium underline underline-offset-2">
            Scholarships → Sponsors
          </Link>
          .
        </p>
      </Field>
    </FormDialog>
  )
}
