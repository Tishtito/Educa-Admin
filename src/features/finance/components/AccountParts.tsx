import { Link } from 'react-router'
import { PlusIcon } from 'lucide-react'
import { useAuth } from '@/auth/useAuth'
import { QueryState } from '@/components/data/QueryState'
import { Button } from '@/components/ui/button'
import { formatDate, formatKes } from '@/lib/format'
import { schoolToday } from '../dates'
import { useAwards } from '../ledgerApi'
import { formatCents } from '../money'
import { waitingRefunds } from '../refunds'
import type { StudentAccount } from '../types'
import { AwardList } from './AwardList'

/** "Owes KES 5,000", "KES 300 in advance" or "Nothing owed". */
export function BalanceLine({ account }: { account: StudentAccount }) {
  const { summary } = account
  const waiting = waitingRefunds(account)
  return (
    <div>
      <div className="text-lg font-semibold tabular-nums">{summary.balance > 0 ? `Owes ${formatKes(summary.balance)}` : summary.balance < 0 ? `${formatKes(-summary.balance)} in advance` : 'Nothing owed'}</div>
      <div className="text-xs text-muted-foreground">
        {[
          summary.overdue > 0 && `${formatKes(summary.overdue)} overdue`,
          summary.balance > 0 && summary.prepaid > 0 && `after ${formatKes(summary.prepaid)} in advance`,
          summary.deposits_held > 0 && `${formatKes(summary.deposits_held)} deposit held`,
        ]
          .filter(Boolean)
          .join(' · ')}
      </div>
      {waiting > 0 && <div className="mt-1 text-xs text-muted-foreground">{formatCents(waiting)} is waiting for approval to be refunded or used for fees.</div>}
    </div>
  )
}

export function OpenCharges({ account }: { account: StudentAccount }) {
  const today = schoolToday()
  if (account.open_lines.length === 0) return <p className="text-sm text-muted-foreground">No unpaid charges.</p>
  return (
    <ul className="divide-y text-sm">
      {account.open_lines.map((line) => (
        <li key={line.line_id} className="flex justify-between gap-3 py-1.5">
          <span className="min-w-0">
            {line.description}
            <span className="block text-xs text-muted-foreground">
              {[line.document_number, line.due_on && `${line.due_on < today ? 'overdue since' : 'due'} ${formatDate(line.due_on)}`, line.outstanding !== line.amount && `of ${formatKes(line.amount)}`].filter(Boolean).join(' · ')}
            </span>
          </span>
          <span className="whitespace-nowrap tabular-nums">{formatKes(line.outstanding)}</span>
        </li>
      ))}
    </ul>
  )
}

export function StudentAwards({ studentId, activeOnly }: { studentId: number; activeOnly?: boolean }) {
  const awards = useAwards({ student_id: studentId, status: activeOnly ? 'approved' : undefined })
  return <QueryState query={awards} loading={null}>{(result) => (result.data.length === 0 ? activeOnly ? null : <p className="text-sm text-muted-foreground">No awards.</p> : <AwardList awards={result.data} />)}</QueryState>
}

export function RecordPaymentLink({ studentId, size }: { studentId: number; size?: 'sm' }) {
  const { can } = useAuth()
  if (!can('record_fee_payments')) return null
  return (
    <Button size={size} asChild>
      <Link to={`/finance/payments/new?student=${studentId}`}>
        <PlusIcon /> Record a payment
      </Link>
    </Button>
  )
}
