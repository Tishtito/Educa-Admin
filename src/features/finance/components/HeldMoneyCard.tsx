import { useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '@/auth/useAuth'
import { ErrorPanel } from '@/components/data/QueryState'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDate, formatKes } from '@/lib/format'
import { useHeldPayments } from '../ledgerApi'
import { formatCents, toCents } from '../money'
import { canRefund } from '../refunds'
import type { PaymentSplit, SponsorDetail } from '../types'
import { AllocationDialog } from './AllocationDialog'
import { RefundDialog } from './RefundDialog'

/** Money a sponsor has paid ahead: put it on what they owe, or give it back. */
export function HeldMoneyCard({ sponsor }: { sponsor: SponsorDetail }) {
  const { can } = useAuth()
  const manage = can('record_fee_payments')
  const { pending, error, held } = useHeldPayments(sponsor.id, sponsor.held > 0)
  const [open, setOpen] = useState<PaymentSplit | 'refund' | null>(null)
  if (sponsor.held <= 0 && open === null) return null
  const waiting = toCents(sponsor.refunds_waiting)

  return (
    <Card className="mb-4">
      <CardHeader>
        <CardTitle className="text-base">{formatKes(sponsor.held)} held</CardTitle>
        <CardDescription>Paid ahead by the sponsor. Awards made later do not use it by themselves: place it on them here.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        {error ? (
          <ErrorPanel error={error} />
        ) : pending ? (
          <Skeleton className="h-10 w-full" />
        ) : (
          <ul className="divide-y text-sm">
            {held.map(({ payment, split }) => (
              <li key={split.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  <Link to={`/finance/payments/${payment.id}`} className="font-medium hover:underline">
                    {payment.number}
                  </Link>
                  <span className="block text-xs text-muted-foreground">
                    {formatDate(payment.received_on)} · {formatKes(split.prepaid)} of {formatKes(split.amount)} held
                  </span>
                </span>
                {manage && sponsor.balance > 0 && (
                  <Button variant="outline" size="sm" onClick={() => setOpen(split)}>
                    Place it on awards
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
        {waiting > 0 && <p className="text-xs text-muted-foreground">{formatCents(waiting)} of it is waiting for approval to be refunded.</p>}
        {manage && canRefund({ sponsor }) && (
          <Button variant="outline" size="sm" className="justify-self-start" onClick={() => setOpen('refund')}>
            Refund
          </Button>
        )}
      </CardContent>
      {open === 'refund' && <RefundDialog of={{ sponsor }} onClose={() => setOpen(null)} />}
      {open !== null && typeof open === 'object' && <AllocationDialog split={open} onClose={() => setOpen(null)} />}
    </Card>
  )
}
