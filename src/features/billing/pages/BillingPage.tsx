import { useEffect, useState } from 'react'
import { CheckCircle2Icon, Loader2Icon, SmartphoneIcon, XCircleIcon } from 'lucide-react'
import { useAuth } from '@/auth/useAuth'
import { Field } from '@/components/data/Field'
import { QueryState } from '@/components/data/QueryState'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ApiError, errorMessage } from '@/lib/api/errors'
import type { SubscriptionPayment, SubscriptionState } from '@/lib/api/types'
import { hasModule } from '@/lib/modules'
import { formatDate, formatDateTime } from '@/lib/format'
import { addOnPrice, priceSummary } from '../addOns'
import { formatKes, useBilling, usePaymentStatus, useStartMpesaPayment, type BillingOverview } from '../api'

/** Settings → Subscription: what the school owes, paying with M-Pesa, and its payments. */
export function BillingPage() {
  const billing = useBilling()

  return (
    <QueryState query={billing}>
      {(data) => (
        <div className="grid max-w-5xl items-start gap-6 lg:grid-cols-[1fr_1fr]">
          <StatusCard data={data} />
          <PaybillCard data={data} />
          <div className="lg:col-span-2">
            <PaymentsCard payments={data.payments} />
          </div>
        </div>
      )}
    </QueryState>
  )
}

const statusBadge: Record<SubscriptionState['status'], { label: string; variant: 'secondary' | 'destructive' | 'outline' }> = {
  trial: { label: 'Free trial', variant: 'outline' },
  active: { label: 'Active', variant: 'secondary' },
  overdue: { label: 'Ended', variant: 'destructive' },
}

function StatusCard({ data }: { data: BillingOverview }) {
  const { subscription } = data
  const [paying, setPaying] = useState(false)
  const priced = subscription.amount_due_kes !== null
  const badge = statusBadge[subscription.status]
  const price = priceSummary(subscription)
  const locked = hasModule({ modules: price.addOns.map((a) => a.module) }, 'finance') ? 'exams, marking, report cards and finance' : 'exams, marking and report cards'

  const rows: [string, string][] = [
    ['Paid until', formatDate(subscription.paid_until)],
    ['Days left', subscription.status === 'overdue' ? `None: ${locked} are locked` : String(subscription.days_left)],
    ['Renews for', subscription.cycle_months ? `${subscription.cycle_months} ${subscription.cycle_months === 1 ? 'month' : 'months'}` : '—'],
    [price.addOns.length > 0 ? 'Base price' : 'Price', priced ? formatKes(price.base) : 'Not set yet'],
  ]
  if (price.addOns.length > 0) {
    rows.push(...price.addOns.map((addOn): [string, string] => [addOn.name, addOnPrice(addOn.price)]))
    if (priced) rows.push(['Total', `${formatKes(price.total)} per cycle`])
  }
  if (subscription.credit_kes > 0) rows.push(['Credit', formatKes(subscription.credit_kes)])

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Elimu Pass subscription <Badge variant={badge.variant}>{badge.label}</Badge>
        </CardTitle>
        <CardDescription>
          Exams, marking, mark lists, report cards, timetables, teaching materials and add-ons need an active subscription. Pupils, staff and set-up are always available.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <dl className="grid gap-2 text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="grid grid-cols-1 gap-0.5 sm:grid-cols-[7rem_1fr] sm:gap-2">
              <dt className="text-muted-foreground">{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {!priced ? (
          <Alert>
            <AlertDescription>Elimu Pass has not set your school’s price yet. Contact Elimu Pass to set up your subscription.</AlertDescription>
          </Alert>
        ) : !data.mpesa_available ? (
          <Alert>
            <AlertDescription>M-Pesa payments are not switched on yet. Contact Elimu Pass to renew.</AlertDescription>
          </Alert>
        ) : subscription.amount_due_kes === 0 ? (
          <p className="text-sm text-muted-foreground">Your credit already covers the next renewal.</p>
        ) : (
          <Button size="lg" onClick={() => setPaying(true)}>
            <SmartphoneIcon /> Pay {formatKes(subscription.amount_due_kes)} with M-Pesa
          </Button>
        )}
      </CardContent>
      {paying && <PayDialog amount={subscription.amount_due_kes ?? 0} onClose={() => setPaying(false)} />}
    </Card>
  )
}

function PaybillCard({ data }: { data: BillingOverview }) {
  if (!data.paybill.business_number) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle>Or pay at the Paybill</CardTitle>
        <CardDescription>From any phone, for example by the bursar. Part payments are kept as credit.</CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="grid list-decimal gap-1.5 pl-5 text-sm">
          <li>M-Pesa → Lipa na M-Pesa → Pay Bill</li>
          <li>
            Business number: <span className="font-mono font-semibold">{data.paybill.business_number}</span>
          </li>
          <li>
            Account number: <span className="font-mono font-semibold">{data.paybill.account_number}</span>
          </li>
          <li>Amount: {formatKes(data.subscription.amount_due_kes)}</li>
        </ol>
        <p className="mt-3 text-xs text-muted-foreground">
          The account number is your school code. Payments show up here within a minute and a receipt is emailed.
        </p>
      </CardContent>
    </Card>
  )
}

/** Sends the prompt, then waits for M-Pesa's answer (callback, or the API's status query). */
function PayDialog({ amount, onClose }: { amount: number; onClose: () => void }) {
  const { user, refresh } = useAuth()
  const start = useStartMpesaPayment()
  const [phone, setPhone] = useState(user?.phone ?? '')
  const [error, setError] = useState<string | null>(null)
  const [paymentId, setPaymentId] = useState<number | null>(null)
  const [slow, setSlow] = useState(false)
  const status = usePaymentStatus(paymentId)
  const payment = status.data
  const waiting = paymentId !== null && (!payment || payment.status === 'pending')
  const timedOut = waiting && slow

  // M-Pesa gives the payer about a minute; after two and a half, stop promising.
  useEffect(() => {
    if (paymentId === null) return
    const timer = window.setTimeout(() => setSlow(true), 150_000)
    return () => window.clearTimeout(timer)
  }, [paymentId])

  async function send() {
    setError(null)
    try {
      const response = await start.mutateAsync(phone)
      setSlow(false)
      setPaymentId(response.data.id)
    } catch (e) {
      setError(e instanceof ApiError && e.isValidation ? (e.field('phone') ?? e.message) : errorMessage(e))
    }
  }

  async function close() {
    if (payment?.status === 'succeeded') await refresh()   // unlock the app straight away
    onClose()
  }

  return (
    <Dialog open onOpenChange={(open) => !open && void close()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Pay {formatKes(amount)} with M-Pesa</DialogTitle>
          <DialogDescription>We send a prompt to the phone. Enter your M-Pesa PIN there to pay.</DialogDescription>
        </DialogHeader>

        {paymentId === null ? (
          <form
            className="grid gap-4"
            noValidate
            onSubmit={(event) => {
              event.preventDefault()
              void send()
            }}
          >
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <Field label="Safaricom number" htmlFor="mpesa-phone">
              <Input id="mpesa-phone" inputMode="tel" autoComplete="tel" placeholder="0712 345 678" value={phone} onChange={(e) => setPhone(e.target.value)} autoFocus />
            </Field>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={start.isPending || phone.trim() === ''}>
                {start.isPending && <Loader2Icon className="animate-spin" />} Send prompt
              </Button>
            </DialogFooter>
          </form>
        ) : payment?.status === 'succeeded' ? (
          <Outcome icon={<CheckCircle2Icon className="size-10 text-emerald-600" />} title="Payment received">
            {payment.cycles_added > 0
              ? `Your subscription is paid until ${formatDate(payment.subscription.paid_until)}.`
              : 'The payment is held as credit towards your next renewal.'}{' '}
            {payment.mpesa_receipt && `M-Pesa receipt ${payment.mpesa_receipt}. `}A receipt is on its way by email.
            <DialogFooter className="mt-4">
              <Button onClick={() => void close()}>Done</Button>
            </DialogFooter>
          </Outcome>
        ) : payment?.status === 'failed' ? (
          <Outcome icon={<XCircleIcon className="size-10 text-destructive" />} title="The payment did not go through">
            {payment.result_desc ?? 'M-Pesa did not complete the payment.'} Nothing was charged.
            <DialogFooter className="mt-4">
              <Button variant="outline" onClick={onClose}>
                Close
              </Button>
              <Button
                onClick={() => {
                  setPaymentId(null)
                  setError(null)
                }}
              >
                Try again
              </Button>
            </DialogFooter>
          </Outcome>
        ) : (
          <Outcome icon={<Loader2Icon className="size-10 animate-spin text-primary" />} title="Check your phone">
            {timedOut
              ? 'Still waiting for M-Pesa. If you paid, it will show here shortly. You can close this window.'
              : `Enter your M-Pesa PIN on ${phone} to pay ${formatKes(amount)}. This updates as soon as M-Pesa confirms.`}
            <DialogFooter className="mt-4">
              <Button variant="outline" onClick={onClose}>
                Close
              </Button>
            </DialogFooter>
          </Outcome>
        )}
      </DialogContent>
    </Dialog>
  )
}

function Outcome({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="grid justify-items-center gap-2 text-center" role="status" aria-live="polite">
      {icon}
      <div className="font-medium">{title}</div>
      <div className="text-sm text-muted-foreground">{children}</div>
    </div>
  )
}

const methodLabel: Record<SubscriptionPayment['method'], string> = { stk: 'M-Pesa prompt', paybill: 'Paybill', manual: 'Recorded by Elimu Pass' }

function paymentBadge(p: SubscriptionPayment): { label: string; variant: 'secondary' | 'destructive' | 'outline' } {
  if (p.status === 'succeeded') return { label: 'Paid', variant: 'secondary' }
  if (p.status === 'failed') return { label: 'Failed', variant: 'destructive' }
  return { label: 'Waiting', variant: 'outline' }
}

/** What a payment bought — `short` for the table column, `phrase` for the phone card. */
function outcome(p: SubscriptionPayment): { short: string; phrase: string | null } {
  if (p.cycles_added > 0) {
    const date = formatDate(p.paid_until_after)
    return { short: date, phrase: `Paid until ${date}` }
  }
  if (p.status === 'succeeded') return { short: 'Credit', phrase: 'Kept as credit' }
  return { short: '—', phrase: null }
}

/**
 * Six columns do not fit a phone, and an amount you cannot see next to its status is
 * no use. Below `md` each payment is a card; from `md` up it is the table.
 */
function PaymentsCard({ payments }: { payments: SubscriptionPayment[] }) {
  if (payments.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Payments</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">No payments yet.</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <>
      {/* Phones: a list of cards. */}
      <section className="md:hidden" aria-labelledby="payments-heading">
        <h2 id="payments-heading" className="mb-2 font-heading text-base leading-snug font-medium">
          Payments
        </h2>
        <ul className="grid gap-2">
          {payments.map((p) => (
            <li key={p.id}>
              <PaymentCard payment={p} />
            </li>
          ))}
        </ul>
      </section>

      {/* Larger screens: a table. */}
      <div className="hidden md:block">
        <Card>
          <CardHeader>
            <CardTitle>Payments</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>How</TableHead>
                  <TableHead>Receipt</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Paid until</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.map((p) => {
                  const badge = paymentBadge(p)
                  return (
                    <TableRow key={p.id}>
                      <TableCell className="whitespace-nowrap">{formatDateTime(p.paid_at ?? p.created_at)}</TableCell>
                      <TableCell>
                        {methodLabel[p.method]}
                        {p.phone && <div className="text-xs text-muted-foreground">{p.phone}</div>}
                      </TableCell>
                      <TableCell className="font-mono text-xs">{p.mpesa_receipt ?? p.reference ?? '—'}</TableCell>
                      <TableCell className="text-right whitespace-nowrap">{formatKes(p.amount_kes)}</TableCell>
                      <TableCell>
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                        {p.status === 'failed' && p.result_desc && <div className="mt-1 max-w-48 text-xs text-muted-foreground">{p.result_desc}</div>}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{outcome(p).short}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </>
  )
}

function PaymentCard({ payment }: { payment: SubscriptionPayment }) {
  const badge = paymentBadge(payment)
  const receipt = payment.mpesa_receipt ?? payment.reference
  const { phrase } = outcome(payment)
  const meta = [formatDateTime(payment.paid_at ?? payment.created_at), methodLabel[payment.method], payment.phone].filter(Boolean)

  return (
    <Card className="gap-1 px-4 py-3">
      <div className="flex items-start justify-between gap-2">
        <span className="font-medium tabular-nums">{formatKes(payment.amount_kes)}</span>
        <Badge variant={badge.variant}>{badge.label}</Badge>
      </div>
      <div className="text-xs text-muted-foreground">{meta.join(' · ')}</div>
      {receipt && <div className="font-mono text-xs text-muted-foreground">Receipt {receipt}</div>}
      {phrase && <div className="text-xs text-muted-foreground">{phrase}</div>}
      {payment.status === 'failed' && payment.result_desc && <div className="text-xs text-muted-foreground">{payment.result_desc}</div>}
    </Card>
  )
}
