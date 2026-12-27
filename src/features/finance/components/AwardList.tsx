import { useState } from 'react'
import { toast } from 'sonner'
import { useAuth } from '@/auth/useAuth'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatKes } from '@/lib/format'
import { cn } from '@/lib/utils'
import { awardValue } from '../awards'
import { awardStatus } from '../labels'
import { useAwardMutations } from '../ledgerApi'
import type { Award } from '../types'
import { PupilLink } from './PupilLink'
import { ReasonDialog } from './ReasonDialog'

export function AwardList({ awards, showPupil, highlight }: { awards: Award[]; showPupil?: boolean; highlight?: number }) {
  const { can } = useAuth()
  const { end } = useAwardMutations()
  const [ending, setEnding] = useState<Award | null>(null)

  return (
    <>
      <ul className="divide-y text-sm">
        {awards.map((a) => (
          <li key={a.id} className={cn('flex flex-wrap items-start gap-x-4 gap-y-1 py-3', showPupil && 'px-4', a.id === highlight && 'bg-primary/5')}>
            {showPupil && (
              <div className="w-full sm:w-56">
                <PupilLink student={a.student} />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <span className="font-medium">{a.scheme.name}</span> <Badge variant={awardStatus[a.status].variant}>{awardStatus[a.status].label}</Badge>
              <div>{awardValue(a)}</div>
              <div className="text-xs whitespace-pre-line text-muted-foreground">{[a.term_name ?? 'Every term of the year', a.sponsor && `paid by ${a.sponsor.name}`, a.reason].filter(Boolean).join(' · ')}</div>
            </div>
            <div className="text-right tabular-nums">
              {formatKes(a.applied_total)}
              <div className="text-xs text-muted-foreground">covered so far</div>
              {a.status === 'approved' && can('manage_fee_awards') && (
                <Button variant="ghost" size="sm" onClick={() => setEnding(a)}>
                  End
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {ending && (
        <ReasonDialog
          title={`End ${ending.scheme.name} for ${ending.student.full_name}?`}
          description="It no longer comes off new invoices. What it has already covered stays covered. An ended award cannot be started again."
          submitLabel="End award"
          maxLength={190}
          onSubmit={async (reason) => {
            await end.mutateAsync({ id: ending.id, reason })
            toast.success('Award ended.')
          }}
          onClose={() => setEnding(null)}
        />
      )}
    </>
  )
}
