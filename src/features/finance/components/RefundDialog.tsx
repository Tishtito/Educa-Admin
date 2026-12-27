import { useState } from 'react'
import { toast } from 'sonner'
import { Field } from '@/components/data/Field'
import { FormDialog } from '@/components/data/FormDialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ApiError } from '@/lib/api/errors'
import { moneyError, placeErrors } from '../formErrors'
import { receiptMethodLabel, refundDestinationLabel } from '../labels'
import { useRequestRefund } from '../ledgerApi'
import { centsText, formatCents, fromCents, parseCents } from '../money'
import type { ReceiptMethod, RefundDestination } from '../types'
import { refundOptions, type RefundOf } from '../refunds'
import { ChoiceSelect } from './FilterSelect'

export function RefundDialog({ of, onClose }: { of: RefundOf; onClose: () => void }) {
  const options = refundOptions(of)
  const request = useRequestRefund()
  const [key, setKey] = useState(options[0]?.key ?? null)
  const [destination, setDestination] = useState<RefundDestination>('paid_out')
  const [amount, setAmount] = useState(centsText(options[0]?.cents ?? 0))
  const [method, setMethod] = useState<ReceiptMethod | null>(null)
  const [reference, setReference] = useState('')
  const [paidTo, setPaidTo] = useState('account' in of ? (of.account.guardian?.name ?? '') : (of.payment.payer_name ?? ''))
  const [reason, setReason] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const option = options.find((o) => o.key === key)
  const toFees = option?.body.source === 'deposit' && destination === 'fees'

  async function submit() {
    if (!option) return
    const cents = parseCents(amount)
    const found: Record<string, string> = {}
    if (cents === null) found.amount = 'Enter an amount, for example 12500 or 12500.50.'
    else if (cents > option.cents) found.amount = `Only ${formatCents(option.cents)} is held.`
    if (reason.trim() === '') found.reason = 'Say why.'
    setErrors(found)
    if (cents === null || Object.keys(found).length > 0) return

    try {
      await request.mutateAsync({
        ...option.body,
        destination: toFees ? 'fees' : 'paid_out',
        amount: fromCents(cents),
        ...(!toFees && { method: method ?? undefined, reference: reference.trim() || undefined, paid_to: paidTo.trim() || undefined }),
        reason: reason.trim(),
      })
      toast.success('Sent for approval.')
      onClose()
    } catch (error) {
      if (error instanceof ApiError && error.isValidation) setErrors(placeErrors(error, ['amount', 'reason', 'method', 'reference', 'paid_to', 'destination']))
      else toast.error(moneyError(error, 'the refunds list'))
    }
  }

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={'account' in of ? `Refund for ${of.account.student.full_name}` : `Refund from ${of.payment.number}`}
      description="Nothing is paid out or moved until this is approved."
      submitLabel="Send for approval"
      busy={request.isPending}
      onSubmit={() => void submit()}
    >
      {options.length > 1 && (
        <Field label="What to refund" htmlFor="refund-what">
          <ChoiceSelect
            id="refund-what"
            options={Object.fromEntries(options.map((o) => [o.key, `${o.label}: ${formatCents(o.cents)}`]))}
            value={key}
            onChange={(next) => {
              setKey(next)
              setAmount(centsText(options.find((o) => o.key === next)?.cents ?? 0))
            }}
          />
        </Field>
      )}
      {option?.body.source === 'deposit' && (
        <Field label="What happens to it" htmlFor="refund-destination" error={errors.destination}>
          <ChoiceSelect id="refund-destination" options={{ paid_out: refundDestinationLabel.paid_out, fees: 'Used for the pupil’s fees' }} value={destination} onChange={setDestination} />
        </Field>
      )}
      <Field label="Amount (KES)" htmlFor="refund-amount" error={errors.amount} hint={option && `${option.label}: ${formatCents(option.cents)} held.`}>
        <Input id="refund-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </Field>
      {!toFees && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Paid to (optional)" htmlFor="refund-to" error={errors.paid_to} className="grid gap-1.5 sm:col-span-2">
            <Input id="refund-to" maxLength={160} value={paidTo} onChange={(e) => setPaidTo(e.target.value)} />
          </Field>
          <Field label="How (optional)" htmlFor="refund-method" error={errors.method}>
            <ChoiceSelect id="refund-method" options={receiptMethodLabel} value={method} onChange={setMethod} placeholder="Choose" />
          </Field>
          <Field label="Reference (optional)" htmlFor="refund-reference" error={errors.reference}>
            <Input id="refund-reference" maxLength={120} value={reference} onChange={(e) => setReference(e.target.value)} />
          </Field>
        </div>
      )}
      <Field label="Reason" htmlFor="refund-reason" error={errors.reason}>
        <Textarea id="refund-reason" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
    </FormDialog>
  )
}
