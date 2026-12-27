import { useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/data/ConfirmDialog'
import { Field } from '@/components/data/Field'
import { QueryState } from '@/components/data/QueryState'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useUnsavedChangesGuard } from '@/hooks/useUnsavedChangesGuard'
import { ApiError, errorMessage } from '@/lib/api/errors'
import { formatDate } from '@/lib/format'
import { newUuid } from '@/lib/uuid'
import { schoolToday } from '../dates'
import { placeErrors } from '../formErrors'
import { receiptMethodLabel } from '../labels'
import { usePaymentMutations, useSponsor, useSponsors } from '../ledgerApi'
import { formatCents, parseCents } from '../money'
import { fieldsOf, isWhatWasSent, needsReference, paymentErrors, paymentInput, paymentParts, type PaymentDraft } from '../payment'
import { apiPickErrors, apiShareErrors, centsOfPicks, fillInOrder, picksOf, sponsorCharges, type Picks, type ShareDraft, type ShareErrors } from '../shares'
import type { Guardian, PayerType } from '../types'
import { useShares } from '../useShares'
import { ChargePicker } from './ChargePicker'
import { ChoiceSelect, FilterSelect } from './FilterSelect'
import { GuardianPicker } from './GuardianPicker'
import { PupilShares } from './PupilShares'

const payerTypes: Record<PayerType, string> = { guardian: 'A guardian', sponsor: 'A sponsor', other: 'Someone else' }

const FIELDS = ['amount', 'received_on', 'reference', 'method', 'payer_name', 'payer_phone', 'guardian_id', 'fee_sponsor_id', 'notes']

/** Records one payment. It cannot be edited afterwards, so what will be saved is read back first. */
export function PaymentForm({ guardian: known, pupilIds, sponsorId }: { guardian?: Guardian | null; pupilIds?: number[]; sponsorId?: number | null }) {
  const navigate = useNavigate()
  const { record } = usePaymentMutations()
  const [form, setForm] = useState<PaymentDraft>(() => ({
    payerType: sponsorId ? 'sponsor' : known || !pupilIds ? 'guardian' : 'other',
    guardian: known ?? null,
    sponsorId: sponsorId ?? null,
    payerName: '',
    payerPhone: '',
    method: null,
    reference: '',
    amount: '',
    receivedOn: schoolToday(),
    notes: '',
    clientKey: newUuid(),
  }))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [shareProblems, setShareProblems] = useState<{ of: ShareDraft; amount: string; errors: ShareErrors } | null>(null)
  const [picks, setPicks] = useState<Picks | null>(null)
  const [pickProblems, setPickProblems] = useState<Record<string, string>>({})
  const [confirming, setConfirming] = useState(false)
  const [saved, setSaved] = useState(false)
  const shares = useShares(pupilIds ?? known?.students.map((s) => s.id) ?? [])
  const sponsors = useSponsors(form.payerType === 'sponsor')
  const sponsor = useSponsor(form.payerType === 'sponsor' ? form.sponsorId : null)
  const charges = sponsorCharges(sponsor.data?.applications ?? [])
  const cents = parseCents(form.amount) ?? 0
  // Gone once the shares or the amount they come from change.
  const shareErrors = shareProblems?.of === shares.draft && shareProblems.amount === form.amount ? shareProblems.errors : {}
  const guard = useUnsavedChangesGuard(!saved && (form.amount !== '' || form.reference !== ''), 'This payment has not been recorded.')

  const parts = { form, pupils: shares.pupils, shares: shares.draft, charges, picks }
  const summary = paymentParts(parts)
  function set(change: Partial<PaymentDraft>) {
    setForm((current) => ({ ...current, ...change }))
    // What was wrong with a field says nothing about its new value.
    const fixed = (Object.keys(change) as (keyof PaymentDraft)[]).flatMap((key) => fieldsOf[key])
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !fixed.includes(key))))
  }

  function setPayerType(payerType: PayerType) {
    set({ payerType, guardian: null, sponsorId: null })
    shares.restart([])
    setPicks(null)
    setErrors({})
  }

  function check() {
    const found = paymentErrors(parts)
    setErrors(found.fields)
    setShareProblems({ of: shares.draft, amount: form.amount, errors: found.shares })
    setPickProblems(found.picks)
    if (Object.keys({ ...found.fields, ...found.shares, ...found.picks }).length === 0) setConfirming(true)
    else toast.error('Fix what is marked in red first.')
  }

  async function save() {
    const input = paymentInput(parts)
    try {
      const payment = await record.mutateAsync(input)
      setSaved(true)
      if (isWhatWasSent(input, payment)) toast.success(`Receipt ${payment.number} recorded.`)
      else toast.warning(`An earlier try had already been saved as receipt ${payment.number}. What you changed after that was not. Check the receipt.`, { duration: 15_000 })
      // After React has dropped the unsaved-changes guard.
      setTimeout(() => navigate(`/finance/payments/${payment.id}`, { replace: true }))
    } catch (error) {
      if (error instanceof ApiError && error.isValidation) {
        const entries = Object.entries(error.fieldErrors)
        const isShare = (key: string) => key.startsWith('splits') || key.startsWith('sponsor_allocations')
        setShareProblems({ of: shares.draft, amount: form.amount, errors: apiShareErrors(error.fieldErrors, input.splits ?? []) })
        setPickProblems(apiPickErrors('sponsor_allocations', error.fieldErrors, (input.sponsor_allocations ?? []).map((a) => a.application_id)))
        const others = entries.filter(([key]) => !isShare(key))
        setErrors(others.length > 0 || entries.length === 0 ? placeErrors(new ApiError(422, error.message, Object.fromEntries(others)), FIELDS) : {})
      } else if (error instanceof ApiError && !error.isConflict && (error.isNetwork || error.status >= 500)) {
        // The client key makes a second try safe, whether or not the first was saved.
        toast.error('No answer from the server, so the payment may or may not be saved. Press Record payment again when you are connected: it will not be recorded twice.', { duration: 15_000 })
      } else toast.error(errorMessage(error))
    }
  }

  return (
    <>
      {guard}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="grid min-w-0 gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Who paid</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
              <Tabs value={form.payerType} onValueChange={(v) => setPayerType(v as PayerType)}>
                <TabsList aria-label="Who paid">
                  {(Object.keys(payerTypes) as PayerType[]).map((type) => (
                    <TabsTrigger key={type} value={type}>
                      {payerTypes[type]}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
              {form.payerType === 'guardian' &&
                (form.guardian ? (
                  <div className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm">
                    <span>
                      <span className="font-medium">{form.guardian.name}</span>
                      <span className="block text-xs text-muted-foreground">{form.guardian.phone ?? 'No phone'}</span>
                    </span>
                    <Button type="button" variant="ghost" size="sm" onClick={() => (set({ guardian: null }), shares.restart([]))}>
                      Change
                    </Button>
                  </div>
                ) : (
                  <GuardianPicker
                    label="Find the guardian"
                    value={null}
                    error={errors.guardian_id}
                    onPick={(g) => {
                      if (!g) return
                      set({ guardian: g })
                      setErrors({})
                      shares.restart(g.students.map((s) => s.id))
                    }}
                  />
                ))}
              {form.payerType === 'sponsor' && (
                <QueryState query={sponsors}>
                  {(list) => (
                    <Field
                      label="Sponsor"
                      htmlFor="pay-sponsor"
                      error={errors.fee_sponsor_id}
                      hint={sponsor.data ? `Owes ${formatCents(charges.reduce((total, c) => total + c.max, 0))}.` : list.length === 0 ? 'Add sponsors under Scholarships first.' : undefined}
                    >
                      <FilterSelect
                        id="pay-sponsor"
                        label="Sponsor"
                        all="Choose a sponsor"
                        className="w-full"
                        options={list.map((s) => ({ value: s.id, label: s.name }))}
                        value={form.sponsorId}
                        onChange={(v) => (set({ sponsorId: v ? Number(v) : null }), setPicks(null))}
                      />
                    </Field>
                  )}
                </QueryState>
              )}
              {form.payerType === 'other' && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Name (optional)" htmlFor="pay-name" error={errors.payer_name}>
                    <Input id="pay-name" maxLength={160} value={form.payerName} onChange={(e) => set({ payerName: e.target.value })} />
                  </Field>
                  <Field label="Phone (optional)" htmlFor="pay-phone" error={errors.payer_phone}>
                    <Input id="pay-phone" inputMode="tel" maxLength={40} value={form.payerPhone} onChange={(e) => set({ payerPhone: e.target.value })} />
                  </Field>
                </div>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">The money</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field label="Amount (KES)" htmlFor="pay-amount" error={errors.amount}>
                <Input id="pay-amount" inputMode="decimal" autoComplete="off" value={form.amount} onChange={(e) => set({ amount: e.target.value })} />
              </Field>
              <Field label="Received on" htmlFor="pay-date" error={errors.received_on}>
                <Input id="pay-date" type="date" max={schoolToday()} value={form.receivedOn} onChange={(e) => set({ receivedOn: e.target.value })} />
              </Field>
              <Field label="How it was paid" htmlFor="pay-method" error={errors.method}>
                <ChoiceSelect id="pay-method" options={receiptMethodLabel} value={form.method} onChange={(method) => set({ method })} placeholder="Choose" />
              </Field>
              <Field label={form.method === null || needsReference(form.method) ? 'Reference' : 'Reference (optional)'} htmlFor="pay-reference" error={errors.reference} hint={needsReference(form.method) || form.method === null ? 'M-Pesa code, slip or cheque number. It stops the same payment being recorded twice.' : undefined}>
                <Input id="pay-reference" autoComplete="off" maxLength={120} value={form.reference} onChange={(e) => set({ reference: e.target.value })} />
              </Field>
              <Field label="Notes (optional)" htmlFor="pay-notes" error={errors.notes} className="grid gap-1.5 sm:col-span-2">
                <Input id="pay-notes" maxLength={500} value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
              </Field>
            </CardContent>
          </Card>
        </div>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="text-base">What it is for</CardTitle>
            <CardDescription>
              {form.payerType === 'sponsor'
                ? 'The oldest amounts the sponsor owes are paid first, unless you choose them.'
                : 'The oldest charges of all these pupils are paid first. Change any amount.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {form.payerType !== 'sponsor' ? (
              <PupilShares shares={shares} cents={cents} errors={shareErrors} suggestions={form.guardian?.students} />
            ) : form.sponsorId === null ? (
              <p className="text-sm text-muted-foreground">Choose the sponsor first.</p>
            ) : (
              <QueryState query={sponsor}>
                {() =>
                  charges.length === 0 ? (
                    <p className="text-sm text-muted-foreground">This sponsor owes nothing now. The payment is held for them.</p>
                  ) : picks === null ? (
                    <Button type="button" variant="outline" size="sm" className="justify-self-start" onClick={() => setPicks(picksOf(fillInOrder(cents, charges)))}>
                      Choose what it pays
                    </Button>
                  ) : (
                    <>
                      <ChargePicker charges={charges} picks={picks} errors={pickProblems} dateLabel="awarded" onPick={(id, text) => (setPicks({ ...picks, [id]: text }), setPickProblems({}))} />
                      <Button type="button" variant="ghost" size="sm" className="justify-self-start" onClick={() => (setPicks(null), setPickProblems({}))}>
                        Pay the oldest first instead
                      </Button>
                    </>
                  )
                }
              </QueryState>
            )}
            {cents > 0 && (
              <dl className="grid gap-1 border-t pt-3 text-sm" aria-live="polite">
                <Part label="Pays fees" cents={summary.pays} />
                <Part label={form.payerType === 'sponsor' ? 'Held for the sponsor' : 'Held in advance'} cents={summary.advance} />
                <Part label="Unidentified: nobody named for it" cents={summary.unidentified} />
              </dl>
            )}
          </CardContent>
          <CardFooter className="justify-end">
            <Button type="button" onClick={check} disabled={record.isPending || saved || (form.payerType !== 'sponsor' && !shares.ready) || (form.payerType === 'sponsor' && form.sponsorId !== null && !sponsor.data)}>
              Record payment
            </Button>
          </CardFooter>
        </Card>
      </div>

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Record ${formatCents(cents)}?`}
        confirmLabel="Record"
        onConfirm={save}
        description={
          <>
            <p>
              {form.method && receiptMethodLabel[form.method]}
              {form.reference.trim() && ` ${form.reference.trim()}`}, received on {formatDate(form.receivedOn)}
              {summary.payerName && ` from ${summary.payerName}`}.
            </p>
            {form.payerType !== 'sponsor' && (
              <ul className="list-disc pl-5">
                {summary.pupils.map((p) => (
                  <li key={p.id}>
                    {p.name}: {formatCents(p.share)}
                    {p.advance > 0 && `, of which ${formatCents(p.advance)} in advance`}
                  </li>
                ))}
              </ul>
            )}
            {form.payerType === 'sponsor' && picks && centsOfPicks(picks) > 0 && <p>{formatCents(centsOfPicks(picks))} is placed on the amounts you chose.</p>}
            {summary.unidentified > 0 && <p className="font-medium text-foreground">{formatCents(summary.unidentified)} will be recorded as unidentified.</p>}
            <p>A payment cannot be edited afterwards, only reversed with approval.</p>
          </>
        }
      />
    </>
  )
}

function Part({ label, cents }: { label: string; cents: number }) {
  if (cents <= 0) return null
  return (
    <div className="flex justify-between gap-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="tabular-nums">{formatCents(cents)}</dd>
    </div>
  )
}
