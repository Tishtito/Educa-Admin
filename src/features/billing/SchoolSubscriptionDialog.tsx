import { useState } from 'react'
import { toast } from 'sonner'
import { Field } from '@/components/data/Field'
import { FormDialog } from '@/components/data/FormDialog'
import { QueryState } from '@/components/data/QueryState'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ApiError, errorMessage } from '@/lib/api/errors'
import type { SubscriptionState } from '@/lib/api/types'
import { formatDate, formatDateTime } from '@/lib/format'
import { describeModuleChange, moduleSetting, priceError, priceWith, settingChanged, settingError, settingPrice, typedPrice, wholeShillings } from './addOns'
import { ModuleFields, PriceBreakdown, RemoveModuleDialog } from './ModuleFields'
import { formatKes, usePlatformBillingMutations, useSchoolSubscription, type SubscriptionHistoryEntry } from './api'

/**
 * Superadmin only: a school's price, cycle, paid-until date and add-ons, recording a
 * cash or bank payment, and the history of every change with its reason.
 */
export function SchoolSubscriptionDialog({ school, onClose }: { school: { uuid: string; name: string }; onClose: () => void }) {
  const query = useSchoolSubscription(school.uuid)

  return (
    <QueryState query={query} loading={null}>
      {(data) => <Editor key={JSON.stringify(data.subscription)} school={school} subscription={data.subscription} history={data.history} onClose={onClose} />}
    </QueryState>
  )
}

function Editor({
  school,
  subscription,
  history,
  onClose,
}: {
  school: { uuid: string; name: string }
  subscription: SubscriptionState
  history: SubscriptionHistoryEntry[]
  onClose: () => void
}) {
  const { updateSubscription, recordPayment, setModule } = usePlatformBillingMutations()
  const [tab, setTab] = useState<'terms' | 'modules' | 'payment' | 'history'>('terms')
  const [errors, setErrors] = useState<Record<string, string>>({})

  const [price, setPrice] = useState(subscription.price_kes?.toString() ?? '')
  const [cycle, setCycle] = useState(subscription.cycle_months?.toString() ?? '4')
  const [paidUntil, setPaidUntil] = useState(subscription.paid_until ?? '')
  const [isTrial, setIsTrial] = useState(subscription.is_trial)
  const [amount, setAmount] = useState(subscription.amount_due_kes?.toString() ?? '')
  const [reference, setReference] = useState('')
  const [paidAt, setPaidAt] = useState('')
  const [reason, setReason] = useState('')
  const currentFinance = moduleSetting(subscription, 'finance')
  const [finance, setFinance] = useState(currentFinance)
  const [removing, setRemoving] = useState(false)

  const busy = updateSubscription.isPending || recordPayment.isPending || setModule.isPending

  function fail(error: unknown) {
    if (error instanceof ApiError && error.isValidation) {
      const fields = ['price_kes', 'cycle_months', 'paid_until', 'reason', 'amount_kes', 'reference', 'paid_at']
      setErrors(Object.fromEntries(fields.map((f) => [f, error.field(f)]).filter(([, v]) => v)) as Record<string, string>)
    } else {
      toast.error(errorMessage(error))
    }
  }

  function submitModules() {
    setErrors({})
    if (!settingChanged(currentFinance, finance)) return void toast.info('Nothing has changed.')
    if (finance.enabled) return void submit()
    // Asked here, before the confirmation, so confirming never fails on it.
    if (reason.trim().length < 3) return setErrors({ reason: 'Say why, for the record.' })
    setRemoving(true)
  }

  async function submit() {
    // Said beside the fields already; sending would store another amount, or none.
    if (tab === 'terms' && priceError(price, 'zero')) return
    if (tab === 'modules' && settingError(finance)) return
    if (tab === 'terms' && wholeShillings(cycle) === null) return setErrors({ cycle_months: 'Enter whole months.' })
    if (tab === 'payment' && (amount === '' || priceError(amount, 'zero'))) return setErrors({ amount_kes: 'Enter the amount paid.' })
    setErrors({})
    try {
      if (tab === 'payment') {
        await recordPayment.mutateAsync({ uuid: school.uuid, amount_kes: (wholeShillings(amount) ?? 0), reference, paid_at: paidAt || undefined, reason })
        toast.success(`Payment of ${formatKes((wholeShillings(amount) ?? 0))} recorded for ${school.name}.`)
      } else if (tab === 'modules') {
        await setModule.mutateAsync({ uuid: school.uuid, module: 'finance', enabled: finance.enabled, price_kes: settingPrice(finance), reason })
        toast.success(finance.enabled ? `Finance saved for ${school.name}.` : `Finance removed from ${school.name}.`)
      } else {
        await updateSubscription.mutateAsync({
          uuid: school.uuid,
          price_kes: wholeShillings(price),
          cycle_months: wholeShillings(cycle) ?? 0,
          paid_until: paidUntil,
          is_trial: isTrial,
          reason,
        })
        toast.success(`${school.name}'s subscription updated.`)
      }
      onClose()
    } catch (error) {
      fail(error)
    }
  }

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`${school.name}: subscription`}
      description={
        <span className="flex flex-wrap items-center gap-2">
          <Badge variant={subscription.status === 'overdue' ? 'destructive' : subscription.status === 'trial' ? 'outline' : 'secondary'}>{subscription.status}</Badge>
          Paid until {formatDate(subscription.paid_until)}
          {subscription.credit_kes > 0 && ` · credit ${formatKes(subscription.credit_kes)}`}
        </span>
      }
      submitLabel={tab === 'payment' ? 'Record payment' : 'Save'}
      busy={busy}
      onSubmit={() => (tab === 'history' ? onClose() : tab === 'modules' ? submitModules() : void submit())}
      wide
    >
      <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
        <TabsList className="max-w-full flex-wrap justify-start group-data-horizontal/tabs:h-auto">
          <TabsTrigger value="terms" className="h-7 flex-none">Price and dates</TabsTrigger>
          <TabsTrigger value="modules" className="h-7 flex-none">Modules</TabsTrigger>
          <TabsTrigger value="payment" className="h-7 flex-none">Record a payment</TabsTrigger>
          <TabsTrigger value="history" className="h-7 flex-none">History</TabsTrigger>
        </TabsList>

        <TabsContent value="terms" className="grid gap-4 pt-2 sm:grid-cols-2">
          <Field label="Base price per cycle (KES)" htmlFor="sub-price" error={priceError(price, 'Leave empty until a price is agreed.') ?? errors.price_kes} hint="Leave empty until agreed: the school cannot pay until it is set.">
            <Input id="sub-price" inputMode="numeric" value={price} onChange={(e) => setPrice(typedPrice(e.target.value))} />
          </Field>
          <Field label="Cycle length (months)" htmlFor="sub-cycle" error={errors.cycle_months} hint="4 is about a term; 12 a year.">
            <Input id="sub-cycle" inputMode="numeric" value={cycle} onChange={(e) => setCycle(typedPrice(e.target.value))} />
          </Field>
          <Field label="Paid until" htmlFor="sub-until" error={errors.paid_until} hint="The last day the school may use exams. Change it to extend a trial or give time.">
            <Input id="sub-until" type="date" value={paidUntil} onChange={(e) => setPaidUntil(e.target.value)} />
          </Field>
          <Field label="Free trial" htmlFor="sub-trial" hint="Shown to the school as a trial until its first payment.">
            <Switch id="sub-trial" checked={isTrial} onCheckedChange={setIsTrial} />
          </Field>
          <div className="sm:col-span-2">
            <PriceBreakdown subscription={subscription} />
          </div>
        </TabsContent>

        <TabsContent value="modules" className="grid gap-4 pt-2">
          <ModuleFields module="finance" value={finance} onChange={setFinance} error={errors.price_kes} idPrefix="sub" />
          <PriceBreakdown subscription={subscription} />
          {settingChanged(currentFinance, finance) && !settingError(finance) && (
            <p className="text-sm text-muted-foreground">
              Access changes at once.{' '}
              {subscription.price_kes ? `From the next renewal a cycle costs ${formatKes(priceWith(subscription, 'finance', finance))}.` : 'The school cannot pay until its base price is set.'}
            </p>
          )}
        </TabsContent>

        <TabsContent value="payment" className="grid gap-4 pt-2 sm:grid-cols-2">
          <Field label="Amount (KES)" htmlFor="pay-amount" error={priceError(amount, 'Enter the amount paid.') ?? errors.amount_kes} hint="Credited like an M-Pesa payment: each full price adds a cycle.">
            <Input id="pay-amount" inputMode="numeric" value={amount} onChange={(e) => setAmount(typedPrice(e.target.value))} />
          </Field>
          <Field label="Reference" htmlFor="pay-ref" error={errors.reference} hint="Bank reference, cheque number or receipt.">
            <Input id="pay-ref" value={reference} onChange={(e) => setReference(e.target.value)} />
          </Field>
          <Field label="Paid on" htmlFor="pay-date" error={errors.paid_at}>
            <Input id="pay-date" type="date" value={paidAt} onChange={(e) => setPaidAt(e.target.value)} />
          </Field>
        </TabsContent>

        <TabsContent value="history" className="pt-2">
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">No changes yet.</p>
          ) : (
            <ul className="grid max-h-80 gap-3 overflow-y-auto text-sm">
              {history.map((entry) => (
                <li key={entry.id} className="rounded-lg border p-3">
                  <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
                    <span>{actionLabel[entry.action]}{entry.by && ` by ${entry.by}`}</span>
                    <span>{formatDateTime(entry.created_at)}</span>
                  </div>
                  <div className="mt-1">{entry.reason}</div>
                  <div className="mt-1 text-xs text-muted-foreground">{describeChange(entry)}</div>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>
      </Tabs>

      {tab !== 'history' && (
        <Field label="Reason" htmlFor="sub-reason" error={errors.reason} hint="Kept in the history, for example “Signed the annual plan” or “Cash at the office”.">
          <Input id="sub-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      )}
      <RemoveModuleDialog module="finance" schoolName={school.name} open={removing} onOpenChange={setRemoving} onConfirm={submit} />
    </FormDialog>
  )
}

const actionLabel: Record<SubscriptionHistoryEntry['action'], string> = {
  terms: 'Price or cycle changed',
  paid_until: 'Dates changed',
  manual_payment: 'Payment recorded',
  assign_payment: 'Paybill payment assigned',
  modules: 'Add-ons changed',
}

function describeChange({ action, before, after }: SubscriptionHistoryEntry): string {
  if (action === 'modules') return describeModuleChange(before, after)
  if (!before || !after) return ''
  return (['price_kes', 'cycle_months', 'paid_until', 'is_trial', 'credit_kes'] as const)
    .filter((key) => before[key] !== after[key])
    .map((key) => `${key.replace('_kes', '').replace('_', ' ')}: ${String(before[key] ?? '—')} → ${String(after[key] ?? '—')}`)
    .join(' · ')
}
