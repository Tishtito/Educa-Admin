import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { toast } from 'sonner'
import { useAuth } from '@/auth/useAuth'
import { PageHeader } from '@/components/data/PageHeader'
import { QueryState } from '@/components/data/QueryState'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { formatDate, formatKes } from '@/lib/format'
import { AllocationDialog } from '../components/AllocationDialog'
import { BackLink } from '../components/BackLink'
import { IdentifyDialog } from '../components/IdentifyDialog'
import { PdfButton } from '../components/PdfButton'
import { PupilLink } from '../components/PupilLink'
import { ReasonDialog } from '../components/ReasonDialog'
import { RefundDialog } from '../components/RefundDialog'
import { paymentMethodLabel } from '../labels'
import { usePayment, usePaymentMutations } from '../ledgerApi'
import type { PaymentDetail, PaymentSplit } from '../types'

export function PaymentPage() {
  const id = Number(useParams().paymentId)
  const payment = usePayment(id)
  return (
    <>
      <BackLink to="/finance/payments">Payments</BackLink>
      <QueryState query={payment}>{(data) => <PaymentView key={data.id} payment={data} />}</QueryState>
    </>
  )
}

function PaymentView({ payment }: { payment: PaymentDetail }) {
  const { can } = useAuth()
  const { requestReversal } = usePaymentMutations()
  const [open, setOpen] = useState<'identify' | 'refund' | 'reverse' | PaymentSplit | null>(null)
  const close = () => setOpen(null)
  const standing = payment.status === 'recorded'
  // A deposit used for fees was never money received, so it can be neither reversed nor moved.
  const manage = can('record_fee_payments') && standing && payment.method !== 'deposit_transfer'

  const details: [string, ReactNode][] = [
    ['From', payment.payer_name],
    ['Phone', payment.payer_phone],
    ['Received on', formatDate(payment.received_on)],
    ['Paid by', paymentMethodLabel[payment.method]],
    ['Reference', payment.reference],
    ['Recorded by', payment.recorded_by],
    ['Notes', payment.notes],
  ]

  return (
    <>
      <PageHeader
        title={`${payment.number}: ${formatKes(payment.amount)}`}
        eyebrow={!standing ? <Badge variant="destructive">Reversed</Badge> : payment.reversal_pending ? <Badge>Reversal waiting for approval</Badge> : undefined}
        actions={
          <>
            <PdfButton path={`/finance/payments/${payment.id}/pdf`} filename={`${payment.number}.pdf`}>
              Receipt
            </PdfButton>
            {manage && !payment.reversal_pending && (
              <Button variant="outline" onClick={() => setOpen('reverse')}>
                Reverse
              </Button>
            )}
          </>
        }
      />
      {!standing && (
        <Alert className="mb-4">
          <AlertTitle>Reversed on {formatDate(payment.reversed_on)}</AlertTitle>
          <AlertDescription>{payment.reversal_reason ? `${payment.reversal_reason}. ` : ''}What it had paid is owed again.</AlertDescription>
        </Alert>
      )}
      {payment.reversal_pending && (
        <Alert className="mb-4">
          <AlertTitle>Somebody asked to reverse this</AlertTitle>
          <AlertDescription>
            It still counts until the reversal is approved.{' '}
            <Link to="/finance/approvals?type=reversal" className="font-medium underline underline-offset-2">
              See approvals
            </Link>
          </AlertDescription>
        </Alert>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_20rem]">
        <div className="grid min-w-0 gap-4">
          {payment.unidentified > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{formatKes(payment.unidentified)} is unidentified</CardTitle>
                <CardDescription>Nobody has been named for it, so it pays nothing yet.</CardDescription>
              </CardHeader>
              {manage && (
                <CardContent className="flex flex-wrap gap-2">
                  <Button onClick={() => setOpen('identify')}>Say whose it is</Button>
                  <Button variant="outline" onClick={() => setOpen('refund')}>
                    Refund it
                  </Button>
                </CardContent>
              )}
            </Card>
          )}
          {payment.splits.map((split) => (
            <SplitCard key={split.id} split={split} standing={standing} onChange={manage && (split.student || split.sponsor) ? () => setOpen(split) : undefined} />
          ))}
        </div>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Details</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-2 text-sm">
              {details.map(([label, value]) => (
                <div key={label} className="grid grid-cols-[7.5rem_1fr] gap-2">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="min-w-0 break-words">{value || '—'}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      </div>

      {open === 'identify' && <IdentifyDialog payment={payment} onClose={close} />}
      {open === 'refund' && <RefundDialog of={{ payment }} onClose={close} />}
      {open === 'reverse' && (
        <ReasonDialog
          title={`Reverse ${payment.number}?`}
          description={`For a payment recorded by mistake, or a cheque that bounced. Once approved, everything its ${formatKes(payment.amount)} paid is owed again, and this cannot be undone.`}
          submitLabel="Ask for approval"
          maxLength={500}
          onSubmit={async (reason) => {
            await requestReversal.mutateAsync({ id: payment.id, reason })
            toast.success('Sent for approval.')
          }}
          onClose={close}
        />
      )}
      {open !== null && typeof open === 'object' && <AllocationDialog split={open} onClose={close} />}
    </>
  )
}

function SplitCard({ split, standing, onChange }: { split: PaymentSplit; standing: boolean; onChange?: () => void }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{split.student ? <PupilLink student={split.student} /> : (split.sponsor?.name ?? 'Refunded without being identified')}</CardTitle>
        <CardAction className="text-right font-medium tabular-nums">{formatKes(split.amount)}</CardAction>
      </CardHeader>
      <CardContent className="grid gap-3">
        <ul className="divide-y text-sm">
          {split.allocations.map((a) => (
            <li key={a.id} className="flex justify-between gap-3 py-1.5">
              <span className="min-w-0">
                {a.description}
                <span className="block text-xs text-muted-foreground">{[a.document_number, formatDate(a.allocated_on)].filter(Boolean).join(' · ')}</span>
              </span>
              <span className="whitespace-nowrap tabular-nums">{formatKes(a.amount)}</span>
            </li>
          ))}
          {split.prepaid > 0 && (
            <li className="flex justify-between gap-3 py-1.5 text-muted-foreground">
              <span>{split.sponsor ? 'Held for the sponsor' : 'Held in advance'}</span>
              <span className="whitespace-nowrap tabular-nums">{formatKes(split.prepaid)}</span>
            </li>
          )}
          {split.allocations.length === 0 && !standing && <li className="py-1.5 text-muted-foreground">Pays nothing: the payment was reversed.</li>}
        </ul>
        {onChange && (
          <Button variant="outline" size="sm" className="justify-self-start" onClick={onChange}>
            Change what it pays
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
