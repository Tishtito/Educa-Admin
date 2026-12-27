import { useState } from 'react'
import { Link } from 'react-router'
import { Field } from '@/components/data/Field'
import { FormDialog } from '@/components/data/FormDialog'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import type { Term } from '@/lib/api/types'
import { itemErrors, newItemKey, type DraftErrors, type ItemDraft } from '../structure'
import type { FeeCategory, Residence, StudentCategory } from '../types'

const ALL = 'all'

interface TermRow {
  term: Term
  chosen: boolean
  amount: string
  due_on: string
}

/**
 * One charge, in the terms it is made: most fees repeat every term, so ticking
 * a second term copies the amount instead of asking for the whole item again.
 * Each ticked term becomes an item of its own.
 */
export function ItemDialog({
  item,
  terms,
  feeCategories,
  studentCategories,
  onSave,
  onClose,
}: {
  item: ItemDraft | null
  terms: Term[]
  feeCategories: FeeCategory[]
  studentCategories: StudentCategory[]
  onSave: (items: ItemDraft[]) => void
  onClose: () => void
}) {
  const [categoryId, setCategoryId] = useState(item?.fee_category_id ?? null)
  const [description, setDescription] = useState(item?.description ?? '')
  const [residence, setResidence] = useState<Residence | null>(item?.residence ?? null)
  const [studentCategoryId, setStudentCategoryId] = useState(item?.fee_student_category_id ?? null)
  const [optional, setOptional] = useState(item?.is_optional ?? false)
  const [rows, setRows] = useState<TermRow[]>(() =>
    terms.map((term) =>
      item?.term_id === term.id
        ? { term, chosen: true, amount: item.amount, due_on: item.due_on }
        : { term, chosen: false, amount: '', due_on: term.starts_on ?? '' },
    ),
  )
  const [errors, setErrors] = useState<{ terms?: string; category?: string; rows: Record<number, DraftErrors> }>({ rows: {} })

  // One no longer in use stays selectable on the item that already has it.
  const types = feeCategories.filter((c) => c.is_active || c.id === item?.fee_category_id)
  const groups = studentCategories.filter((c) => c.is_active || c.id === item?.fee_student_category_id)

  const patch = (termId: number, change: Partial<TermRow>) => setRows((all) => all.map((row) => (row.term.id === termId ? { ...row, ...change } : row)))

  function toggle(row: TermRow) {
    const amount = row.amount || rows.find((r) => r.chosen && r.amount)?.amount || ''
    patch(row.term.id, { chosen: !row.chosen, amount })
  }

  function submit() {
    const chosen = rows.filter((row) => row.chosen)
    // The item being edited stays the same one, in its own term if that is still ticked.
    const kept = chosen.find((row) => row.term.id === item?.term_id) ?? chosen[0]
    const items = chosen.map((row): ItemDraft => ({
      key: item && row === kept ? item.key : newItemKey(),
      item_key: item && row === kept ? item.item_key : null,
      fee_category_id: categoryId,
      term_id: row.term.id,
      description,
      amount: row.amount.trim(),
      due_on: row.due_on,
      residence,
      fee_student_category_id: studentCategoryId,
      is_optional: optional,
    }))

    const found = Object.fromEntries(items.map((draft) => [draft.term_id!, itemErrors(draft)]).filter(([, e]) => Object.keys(e).length > 0)) as Record<number, DraftErrors>
    const missingType = categoryId === null ? 'Choose the fee type.' : undefined
    const noTerm = chosen.length === 0 ? 'Tick at least one term.' : undefined
    setErrors({ category: missingType, terms: noTerm, rows: found })
    if (missingType || noTerm || Object.keys(found).length > 0) return

    onSave(items)
    onClose()
  }

  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()} title={item ? 'Edit item' : 'Add item'} submitLabel={item ? 'Done' : 'Add'} onSubmit={submit}>
      <Field
        label="Fee type"
        htmlFor="item-type"
        error={errors.category}
        hint={
          types.length === 0 ? (
            <>
              There are no fee types yet.{' '}
              <Link to="/finance/setup/fee-types" className="font-medium underline underline-offset-2">
                Add them first
              </Link>
              .
            </>
          ) : undefined
        }
      >
        <Select value={categoryId ? String(categoryId) : undefined} onValueChange={(v) => setCategoryId(Number(v))}>
          <SelectTrigger id="item-type" className="w-full">
            <SelectValue placeholder="Choose a fee type" />
          </SelectTrigger>
          <SelectContent>
            {types.map((c) => (
              <SelectItem key={c.id} value={String(c.id)}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field label="Description (optional)" htmlFor="item-description" hint="Printed on the invoice under the fee type.">
        <Input id="item-description" value={description} maxLength={255} onChange={(e) => setDescription(e.target.value)} />
      </Field>

      <fieldset className="grid gap-2">
        <legend className="mb-1.5 text-sm font-medium">Charged in</legend>
        {rows.map((row) => (
          <div key={row.term.id} className="grid gap-2 rounded-lg border p-3">
            <label className="flex items-center gap-2 text-sm font-medium">
              <Checkbox checked={row.chosen} onCheckedChange={() => toggle(row)} />
              {row.term.name}
            </label>
            {row.chosen && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Amount (KES)" htmlFor={`item-amount-${row.term.id}`} error={errors.rows[row.term.id]?.amount}>
                  <Input id={`item-amount-${row.term.id}`} inputMode="decimal" value={row.amount} onChange={(e) => patch(row.term.id, { amount: e.target.value })} />
                </Field>
                <Field label="Due date" htmlFor={`item-due-${row.term.id}`} error={errors.rows[row.term.id]?.due_on}>
                  <Input id={`item-due-${row.term.id}`} type="date" value={row.due_on} onChange={(e) => patch(row.term.id, { due_on: e.target.value })} />
                </Field>
              </div>
            )}
          </div>
        ))}
        {errors.terms && (
          <p className="text-xs text-destructive" role="alert">
            {errors.terms}
          </p>
        )}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Day or boarding" htmlFor="item-residence">
          <Select value={residence ?? ALL} onValueChange={(v) => setResidence(v === ALL ? null : (v as Residence))}>
            <SelectTrigger id="item-residence" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Both</SelectItem>
              <SelectItem value="day">Day pupils only</SelectItem>
              <SelectItem value="boarding">Boarders only</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field
          label="Pupil category"
          htmlFor="item-category"
          hint={studentCategoryId === null ? undefined : optional ? 'Added to what these pupils pay.' : 'These pupils pay this instead of the “every pupil” charge of the same fee type and term.'}
        >
          <Select value={studentCategoryId ? String(studentCategoryId) : ALL} onValueChange={(v) => setStudentCategoryId(v === ALL ? null : Number(v))}>
            <SelectTrigger id="item-category" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Every category</SelectItem>
              {groups.map((c) => (
                <SelectItem key={c.id} value={String(c.id)}>
                  {c.name} only
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>
      <label htmlFor="item-optional" className="flex items-start justify-between gap-3 text-sm">
        <span>
          <span className="font-medium">Optional</span>
          <span className="block text-xs text-muted-foreground">Charged only to pupils who take it, such as transport or lunch. Tick them under Finance set-up once this is approved.</span>
        </span>
        <Switch id="item-optional" checked={optional} onCheckedChange={setOptional} />
      </label>
    </FormDialog>
  )
}
