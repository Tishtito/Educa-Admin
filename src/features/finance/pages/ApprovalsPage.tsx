import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { CircleCheckIcon } from 'lucide-react'
import { PageHeader } from '@/components/data/PageHeader'
import { EmptyState, QueryState } from '@/components/data/QueryState'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatDateTime, formatKes } from '@/lib/format'
import { useApprovals } from '../api'
import { ApprovalActions } from '../components/ApprovalActions'
import { Pager } from '../components/Pager'
import { approvalStatus, approvalTypeLabel } from '../labels'
import type { ApprovalStatus, ApprovalType, FinanceApproval } from '../types'

const ALL = 'all'

/** Where the full record is. Types whose pages do not exist yet have none. */
const subjectPath: Partial<Record<ApprovalType, (id: number) => string>> = {
  structure: (id) => `/finance/structures/${id}`,
}

const empty: Record<ApprovalStatus, string> = {
  pending: 'Nothing is waiting for approval',
  approved: 'Nothing approved yet',
  rejected: 'Nothing rejected',
}

export function ApprovalsPage() {
  const [params, setParams] = useSearchParams()
  const status = (Object.keys(approvalStatus) as ApprovalStatus[]).find((s) => s === params.get('status')) ?? 'pending'
  const type = (Object.keys(approvalTypeLabel) as ApprovalType[]).find((t) => t === params.get('type'))
  const approvals = useApprovals({ status, type, page: Number(params.get('page')) || 1 })

  const set = (values: Record<string, string | null>) =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p)
        if (!('page' in values)) next.delete('page')
        for (const [key, value] of Object.entries(values)) {
          if (value === null) next.delete(key)
          else next.set(key, value)
        }
        return next
      },
      { replace: true },
    )

  return (
    <>
      <PageHeader title="Approvals" description="Fee structures, awards, notes, refunds and reversals take effect only once approved here." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Tabs value={status} onValueChange={(v) => set({ status: v === 'pending' ? null : v })}>
          <TabsList>
            {(Object.keys(approvalStatus) as ApprovalStatus[]).map((s) => (
              <TabsTrigger key={s} value={s}>
                {approvalStatus[s].label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <Select value={type ?? ALL} onValueChange={(v) => set({ type: v === ALL ? null : v })}>
          <SelectTrigger className="w-52" aria-label="Type">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Every type</SelectItem>
            {(Object.keys(approvalTypeLabel) as ApprovalType[]).map((t) => (
              <SelectItem key={t} value={t}>
                {approvalTypeLabel[t]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <QueryState query={approvals}>
        {(result) =>
          result.data.length === 0 ? (
            <EmptyState icon={<CircleCheckIcon />} title={empty[status]} />
          ) : (
            <>
              <ul className="grid gap-3">
                {result.data.map((approval) => (
                  <li key={approval.id}>
                    <ApprovalCard approval={approval} />
                  </li>
                ))}
              </ul>
              <Pager meta={result.meta} onPage={(page) => set({ page: String(page) })} />
            </>
          )
        }
      </QueryState>
    </>
  )
}

function ApprovalCard({ approval }: { approval: FinanceApproval }) {
  const path = subjectPath[approval.type]?.(approval.subject_id)
  const badge = approvalStatus[approval.status]
  const pupil = approval.student && [approval.student.full_name, approval.student.class_name].filter(Boolean).join(', ')

  return (
    <Card className="gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="grid min-w-0 gap-1 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">{approvalTypeLabel[approval.type]}</Badge>
          {approval.status !== 'pending' && <Badge variant={badge.variant}>{badge.label}</Badge>}
        </div>
        <div className="font-medium">
          {path ? (
            <Link to={path} className="underline-offset-2 hover:underline">
              {approval.title}
            </Link>
          ) : (
            approval.title
          )}
          {approval.amount !== null && <span className="font-normal tabular-nums"> · {formatKes(approval.amount)}</span>}
        </div>
        {pupil && <div>{pupil}</div>}
        {approval.reason && <div className="text-muted-foreground">{approval.reason}</div>}
        <Small>
          Requested{approval.requested_by && ` by ${approval.requested_by}`}, {formatDateTime(approval.requested_at)}
        </Small>
        {approval.decided_at && (
          <Small>
            {badge.label}
            {approval.decided_by && ` by ${approval.decided_by}`}, {formatDateTime(approval.decided_at)}
            {approval.decision_note && `: ${approval.decision_note}`}
          </Small>
        )}
      </div>
      {approval.status === 'pending' && (
        <div className="flex shrink-0 gap-2">
          <ApprovalActions approvalId={approval.id} title={approval.title} />
        </div>
      )}
    </Card>
  )
}

const Small = ({ children }: { children: ReactNode }) => <div className="text-xs text-muted-foreground">{children}</div>
