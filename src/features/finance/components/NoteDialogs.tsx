import { useState } from 'react'
import { PlusIcon, XIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Field } from '@/components/data/Field'
import { FormDialog } from '@/components/data/FormDialog'
import { QueryState } from '@/components/data/QueryState'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ApiError } from '@/lib/api/errors'
import { useFeeCategories } from '../api'
import { schoolToday } from '../dates'
import { moneyError, placeErrors } from '../formErrors'
import { useRequestNote, useStudentAccount } from '../ledgerApi'
import { formatCents, fromCents, parseCents, sum } from '../money'
import { apiPickErrors, centsOfPicks, lineCharge, linesInput, pickErrors, type Charge, type Picks } from '../shares'
import type { FinanceStudent } from '../types'
import { ChargePicker, Problem } from './ChargePicker'
import { FilterSelect } from './FilterSelect'
import { PupilPicker } from './PupilPicker'
import { TermFilter } from './TermFilter'

const NOTHING_YET = 'It has no effect until it is approved.'
const WHERE = 'the invoices list'

interface DebitLine {
  key: number
  categoryId: number | null
  description: string
  amount: string
  dueOn: string
}

let nextKey = 0
const emptyLine = (): DebitLine => ({ key: ++nextKey, categoryId: null, description: '', amount: '', dueOn: schoolToday() })

function debitErrors(lines: DebitLine[]): Record<string, string> {
  const errors: Record<string, string> = {}
  lines.forEach((line, i) => {
    if (line.categoryId === null) errors[`lines.${i}.fee_category_id`] = 'Choose the fee type.'
    if (line.description.trim() === '') errors[`lines.${i}.description`] = 'Say what it is for.'
    if (parseCents(line.amount) === null) errors[`lines.${i}.amount`] = 'Enter an amount, for example 1500.'
    if (!/^\d{4}-\d{2}-\d{2}$/.test(line.dueOn)) errors[`lines.${i}.due_on`] = 'Enter the due date.'
  })
  return errors
}

/** Adds to what a pupil owes. */
export function DebitNoteDialog({ student, termId: initialTerm = null, onClose }: { student?: FinanceStudent; termId?: number | null; onClose: () => void }) {
  const request = useRequestNote()
  const categories = useFeeCategories()
  const [pupil, setPupil] = useState<FinanceStudent | null>(student ?? null)
  const [termId, setTermId] = useState(initialTerm)
  const [lines, setLines] = useState([emptyLine()])
  const [reason, setReason] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const total = sum(lines.map((l) => parseCents(l.amount) ?? 0))
  const patch = (key: number, change: Partial<DebitLine>) => setLines((all) => all.map((l) => (l.key === key ? { ...l, ...change } : l)))

  async function submit() {
    const found = { ...debitErrors(lines), ...(!pupil && { student_id: 'Choose the pupil.' }), ...(reason.trim() === '' && { reason: 'Say why.' }) }
    setErrors(found)
    if (!pupil || Object.keys(found).length > 0) return
    try {
      await request.mutateAsync({
        type: 'debit_note',
        student_id: pupil.id,
        term_id: termId,
        reason: reason.trim(),
        lines: lines.map((l) => ({ fee_category_id: l.categoryId!, description: l.description.trim(), amount: fromCents(parseCents(l.amount)!), due_on: l.dueOn })),
      })
      toast.success('Debit note sent for approval.')
      onClose()
    } catch (error) {
      const fields = ['student_id', 'term_id', 'reason', ...lines.flatMap((_, i) => ['fee_category_id', 'description', 'amount', 'due_on'].map((f) => `lines.${i}.${f}`))]
      if (error instanceof ApiError && error.isValidation) setErrors(placeErrors(error, fields))
      else toast.error(moneyError(error, WHERE))
    }
  }

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={student ? `Debit note for ${student.full_name}` : 'New debit note'}
      description={`Adds a charge that was not on the invoice, such as damage or a late trip. ${NOTHING_YET}`}
      submitLabel="Send for approval"
      busy={request.isPending}
      onSubmit={() => void submit()}
    >
      {!student && <PupilPicker value={pupil?.id ?? null} onPick={setPupil} error={errors.student_id} />}
      <Field label="Term" htmlFor="debit-term" error={errors.term_id}>
        <TermFilter id="debit-term" className="w-full" all="No term: this year" value={termId} onChange={setTermId} />
      </Field>
      {lines.map((line, i) => (
        <fieldset key={line.key} className="grid gap-3 rounded-lg border p-3">
          <legend className="sr-only">Charge {i + 1}</legend>
          <div className="flex items-start gap-2">
            <Field label="Fee type" htmlFor={`debit-type-${line.key}`} error={errors[`lines.${i}.fee_category_id`]} className="grid flex-1 gap-1.5">
              <FilterSelect
                id={`debit-type-${line.key}`}
                label="Fee type"
                all="Choose a fee type"
                className="w-full"
                options={(categories.data ?? []).filter((c) => c.is_active).map((c) => ({ value: c.id, label: c.name }))}
                value={line.categoryId}
                onChange={(v) => {
                  const chosen = categories.data?.find((c) => c.id === Number(v))
                  patch(line.key, { categoryId: chosen?.id ?? null, ...(line.description === '' && chosen && { description: chosen.name }) })
                }}
              />
            </Field>
            {lines.length > 1 && (
              <Button type="button" variant="ghost" size="icon-sm" className="mt-6" aria-label={`Remove charge ${i + 1}`} onClick={() => setLines((all) => all.filter((l) => l.key !== line.key))}>
                <XIcon />
              </Button>
            )}
          </div>
          <Field label="Description" htmlFor={`debit-description-${line.key}`} error={errors[`lines.${i}.description`]}>
            <Input id={`debit-description-${line.key}`} maxLength={255} value={line.description} onChange={(e) => patch(line.key, { description: e.target.value })} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Amount (KES)" htmlFor={`debit-amount-${line.key}`} error={errors[`lines.${i}.amount`]}>
              <Input id={`debit-amount-${line.key}`} inputMode="decimal" value={line.amount} onChange={(e) => patch(line.key, { amount: e.target.value })} />
            </Field>
            <Field label="Due date" htmlFor={`debit-due-${line.key}`} error={errors[`lines.${i}.due_on`]}>
              <Input id={`debit-due-${line.key}`} type="date" value={line.dueOn} onChange={(e) => patch(line.key, { dueOn: e.target.value })} />
            </Field>
          </div>
        </fieldset>
      ))}
      <div className="flex items-center justify-between gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => setLines((all) => [...all, emptyLine()])} disabled={lines.length >= 50}>
          <PlusIcon /> Another charge
        </Button>
        <span className="text-sm font-medium tabular-nums">Total {formatCents(total)}</span>
      </div>
      <Field label="Reason" htmlFor="debit-reason" error={errors.reason}>
        <Textarea id="debit-reason" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
    </FormDialog>
  )
}

/** Takes off charges already issued. Without the charges of one document, any the pupil still owes. */
export function CreditNoteDialog({ student, charges, onClose }: { student?: FinanceStudent; charges?: Charge[]; onClose: () => void }) {
  const request = useRequestNote()
  const [pupil, setPupil] = useState<FinanceStudent | null>(student ?? null)
  const account = useStudentAccount(charges ? null : (pupil?.id ?? null))
  const [picks, setPicks] = useState<Picks>({})
  const [reason, setReason] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const choices = charges ?? (account.data?.open_lines ?? []).map(lineCharge)
  const total = centsOfPicks(picks)

  async function submit() {
    const found: Record<string, string> = pickErrors(picks, choices, Infinity, '')
    if (!pupil) found.student_id = 'Choose the pupil.'
    else if (total === 0 && Object.keys(found).length === 0) found.charges = 'Enter an amount for at least one charge.'
    if (reason.trim() === '') found.reason = 'Say why.'
    setErrors(found)
    if (!pupil || Object.keys(found).length > 0) return
    const sent = linesInput(picks, choices)
    try {
      await request.mutateAsync({ type: 'credit_note', student_id: pupil.id, reason: reason.trim(), lines: sent.map((l) => ({ against_line_id: l.line_id, amount: l.amount })) })
      toast.success('Credit note sent for approval.')
      onClose()
    } catch (error) {
      if (error instanceof ApiError && error.isValidation) {
        const onLines = apiPickErrors('lines', error.fieldErrors, sent.map((l) => l.line_id))
        const rest = Object.fromEntries(Object.entries(error.fieldErrors).filter(([key]) => !key.startsWith('lines')))
        setErrors({ ...onLines, ...(Object.keys(rest).length > 0 && placeErrors(new ApiError(422, error.message, rest), ['student_id', 'reason'])) })
      } else toast.error(moneyError(error, WHERE))
    }
  }

  const list =
    choices.length === 0 ? (
      <p className="text-sm text-muted-foreground">There is no charge to reduce.</p>
    ) : (
      <ChargePicker charges={choices} picks={picks} errors={errors} onPick={(id, text) => setPicks((all) => ({ ...all, [id]: text }))} />
    )

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={student ? `Credit note for ${student.full_name}` : 'New credit note'}
      description={`Takes something off charges already issued. ${NOTHING_YET}`}
      submitLabel="Send for approval"
      busy={request.isPending}
      onSubmit={() => void submit()}
    >
      {!student && <PupilPicker value={pupil?.id ?? null} onPick={(s) => (setPupil(s), setPicks({}), setErrors({}))} error={errors.student_id} />}
      {charges ? list : pupil && <QueryState query={account}>{() => list}</QueryState>}
      {choices.length === 0 && <Problem>{errors.charges}</Problem>}
      {total > 0 && <p className="text-right text-sm font-medium tabular-nums">Total {formatCents(total)}</p>}
      <Field label="Reason" htmlFor="credit-reason" error={errors.reason}>
        <Textarea id="credit-reason" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
    </FormDialog>
  )
}
