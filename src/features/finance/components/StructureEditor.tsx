import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { Loader2Icon, PencilIcon, PlusIcon, SendIcon, Trash2Icon } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/data/ConfirmDialog'
import { Field } from '@/components/data/Field'
import { PageHeader } from '@/components/data/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useClasses, useLevels } from '@/features/reference/api'
import { useUnsavedChangesGuard } from '@/hooks/useUnsavedChangesGuard'
import { ApiError, errorMessage } from '@/lib/api/errors'
import type { AcademicYear } from '@/lib/api/types'
import { useFeeCategories, useStructureMutations, useStudentCategories } from '../api'
import { structureStatus } from '../labels'
import {
  draftAmounts,
  draftErrors,
  draftInput,
  draftOf,
  emptyDraft,
  errorsOfItem,
  parseAmount,
  sameDraft,
  targetError,
  toggleClass,
  toggleGrade,
  type DraftErrors,
  type ItemDraft,
  type StructureDraft,
} from '../structure'
import type { FeeStructure } from '../types'
import { BackToStructures } from './BackToStructures'
import { ItemDialog } from './ItemDialog'
import { ItemsTable, type ItemRow } from './ItemsTable'
import { TotalsCard } from './TotalsCard'
import { YearSelect } from './YearSelect'

/**
 * Preparing a structure: a new one, or a draft. It works on its own copy of the
 * draft, which a background refetch never overwrites; onSaved lets the page
 * reopen it on what the API stored (new items have their item_key then).
 */
export function StructureEditor({
  structure,
  years,
  initialYearId,
  notice,
  onSaved,
  onRefused,
}: {
  structure: FeeStructure | null
  years: AcademicYear[]
  initialYearId: number | null
  notice?: React.ReactNode
  onSaved?: () => void
  /** The API would not take it: somebody submitted, approved or deleted it meanwhile. */
  onRefused?: () => void
}) {
  const navigate = useNavigate()
  const { save, submit, remove } = useStructureMutations()
  const feeCategories = useFeeCategories()
  const studentCategories = useStudentCategories()
  const [initial] = useState(() => (structure ? draftOf(structure) : emptyDraft(initialYearId)))
  const [draft, setDraft] = useState<StructureDraft>(initial)
  const [errors, setErrors] = useState<DraftErrors>({})
  const [editing, setEditing] = useState<ItemDraft | 'new' | null>(null)
  const [confirming, setConfirming] = useState(false)
  // Set once the draft is stored or deleted: leaving then loses nothing.
  const [leavingTo, setLeavingTo] = useState<string | null>(null)

  const dirty = leavingTo === null && !sameDraft(draft, initial)
  const guard = useUnsavedChangesGuard(dirty, 'Your changes to this fee structure have not been saved.')
  useEffect(() => {
    if (leavingTo) navigate(leavingTo, { replace: true })
  }, [leavingTo, navigate])

  const year = years.find((y) => y.id === draft.academic_year_id)
  const terms = year?.terms ?? []
  const busy = save.isPending || submit.isPending

  function change(next: StructureDraft) {
    setDraft(next)
    // Item errors are by position, so any change makes them unreliable.
    setErrors({})
  }

  /** Checks, then stores. Returns the id, or null when something needs fixing (and is shown). */
  async function store(): Promise<number | null> {
    const found = draftErrors(draft)
    setErrors(found)
    if (Object.keys(found).length > 0) {
      toast.error('Some details are missing. They are marked below.')
      return null
    }
    try {
      const saved = await save.mutateAsync({ id: structure?.id, ...draftInput(draft) })
      return structure?.id ?? saved.id
    } catch (error) {
      if (error instanceof ApiError && error.isValidation) {
        const fields = Object.fromEntries(Object.entries(error.fieldErrors).map(([key, messages]) => [key, messages[0] ?? '']))
        setErrors(fields)
        toast.error(error.message)
      } else {
        toast.error(errorMessage(error))
        if (error instanceof ApiError && error.isConflict) onRefused?.()
      }
      return null
    }
  }

  function reopen(id: number) {
    if (structure) onSaved?.()
    else setLeavingTo(`/finance/structures/${id}`)
  }

  async function saveDraft() {
    const id = await store()
    if (id === null) return
    toast.success('Draft saved.')
    reopen(id)
  }

  async function saveAndSubmit() {
    const id = await store()
    if (id === null) return
    try {
      await submit.mutateAsync(id)
      toast.success('Submitted for approval.')
    } catch {
      // Said by the toast every failed action gets. The draft itself is saved.
    }
    reopen(id)
  }

  function saveItems(items: ItemDraft[]) {
    if (editing === 'new' || editing === null) return change({ ...draft, items: [...draft.items, ...items] })
    const at = draft.items.findIndex((item) => item.key === editing.key)
    change({ ...draft, items: [...draft.items.slice(0, at), ...items, ...draft.items.slice(at + 1)] })
  }

  const rows = draft.items.map((item, index): ItemRow => {
    const category = feeCategories.data?.find((c) => c.id === item.fee_category_id)
    const saved = structure?.items.find((i) => i.item_key === item.item_key)
    return {
      key: item.key,
      term_id: item.term_id,
      name: category?.name ?? saved?.category_name ?? 'Fee type',
      description: item.description || null,
      isDeposit: (category?.kind ?? saved?.kind) === 'refundable_deposit',
      amount: parseAmount(item.amount) ?? 0,
      due_on: item.due_on,
      residence: item.residence,
      studentCategory:
        item.fee_student_category_id === null ? null : (studentCategories.data?.find((c) => c.id === item.fee_student_category_id)?.name ?? saved?.student_category_name ?? 'One category'),
      is_optional: item.is_optional,
      errors: errorsOfItem(errors, index),
    }
  })

  return (
    <>
      <BackToStructures yearId={draft.academic_year_id} />
      <PageHeader
        title={structure ? structure.name : 'New fee structure'}
        eyebrow={
          structure && (
            <span className="flex items-center gap-2">
              <Badge variant={structureStatus.draft.variant}>{structureStatus.draft.label}</Badge> Version {structure.version}
            </span>
          )
        }
        description="Nobody is billed from a draft. Submit it for approval when it is ready."
        actions={
          <>
            {structure && (
              <ConfirmDialog
                trigger={
                  <Button variant="ghost" disabled={busy}>
                    <Trash2Icon /> Delete
                  </Button>
                }
                title={`Delete ${structure.name}?`}
                description="This draft is removed for good. Approved versions are not affected."
                confirmLabel="Delete"
                destructive
                onConfirm={async () => {
                  await remove.mutateAsync(structure.id)
                  toast.success('Draft deleted.')
                  setLeavingTo(`/finance/structures?year=${structure.academic_year_id}`)
                }}
              />
            )}
            <Button variant="outline" onClick={() => void saveDraft()} disabled={busy || (structure !== null && !dirty)}>
              {save.isPending && <Loader2Icon className="animate-spin" />} Save draft
            </Button>
            <Button onClick={() => setConfirming(true)} disabled={busy}>
              <SendIcon /> Submit for approval
            </Button>
          </>
        }
      />
      {notice}

      <div className="grid items-start gap-4 lg:grid-cols-[1fr_20rem]">
        <div className="grid min-w-0 gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Details</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" htmlFor="structure-name" error={errors.name}>
                <Input id="structure-name" placeholder="e.g. Lower primary" maxLength={160} value={draft.name} onChange={(e) => change({ ...draft, name: e.target.value })} />
              </Field>
              <Field
                label="Academic year"
                htmlFor="structure-year"
                error={errors.academic_year_id}
                hint={draft.items.length > 0 ? 'Fixed once it has items. To use them in another year, copy the structure.' : undefined}
              >
                <YearSelect
                  id="structure-year"
                  years={years}
                  value={draft.academic_year_id}
                  onChange={(id) => change({ ...draft, academic_year_id: id })}
                  disabled={draft.items.length > 0}
                  className="w-full"
                />
              </Field>
              <Field label="Notes (optional)" htmlFor="structure-notes" error={errors.notes} className="grid gap-1.5 sm:col-span-2" hint="For whoever approves it.">
                <Textarea id="structure-notes" maxLength={1000} value={draft.notes} onChange={(e) => change({ ...draft, notes: e.target.value })} />
              </Field>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Items</CardTitle>
              <CardDescription>Each charge, the term it falls in and who pays it. One for a pupil category replaces the “every pupil” charge of the same fee type and term for those pupils.</CardDescription>
              <CardAction>
                <Button size="sm" onClick={() => setEditing('new')} disabled={terms.length === 0}>
                  <PlusIcon /> Add item
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent className="grid gap-2">
              {errors.items && (
                <p className="text-xs text-destructive" role="alert">
                  {errors.items}
                </p>
              )}
              {terms.length === 0 ? (
                <p className="text-sm text-muted-foreground">{year ? `${year.name} has no terms yet. Add them under School set-up → Calendar.` : 'Choose the academic year first.'}</p>
              ) : (
                <ItemsTable
                  rows={rows}
                  terms={terms}
                  actions={(row) => (
                    <>
                      <Button variant="ghost" size="icon-sm" aria-label={`Edit ${row.name}`} onClick={() => setEditing(draft.items.find((item) => item.key === row.key) ?? null)}>
                        <PencilIcon />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Remove ${row.name}`}
                        onClick={() => change({ ...draft, items: draft.items.filter((item) => item.key !== row.key) })}
                      >
                        <Trash2Icon />
                      </Button>
                    </>
                  )}
                />
              )}
            </CardContent>
          </Card>
          {draft.items.length > 0 && (
            <TotalsCard
              items={draftAmounts(draft.items)}
              terms={terms}
              categoryName={(id) => studentCategories.data?.find((c) => c.id === id)?.name ?? structure?.items.find((i) => i.fee_student_category_id === id)?.student_category_name ?? 'One category'}
            />
          )}
        </div>

        <TargetsCard draft={draft} onChange={change} error={targetError(errors)} />
      </div>

      {editing && (
        <ItemDialog
          item={editing === 'new' ? null : editing}
          terms={terms}
          feeCategories={feeCategories.data ?? []}
          studentCategories={studentCategories.data ?? []}
          onSave={saveItems}
          onClose={() => setEditing(null)}
        />
      )}
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Submit for approval?"
        description="It cannot be edited while it waits. Rejecting it makes it a draft again; once approved it never changes, and a correction needs a new version."
        confirmLabel="Submit"
        onConfirm={saveAndSubmit}
      />
      {guard}
    </>
  )
}

/** Whole grades, or single classes when streams of a grade pay differently. */
function TargetsCard({ draft, onChange, error }: { draft: StructureDraft; onChange: (draft: StructureDraft) => void; error?: string }) {
  const levels = useLevels()
  const classes = useClasses()

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Who it is for</CardTitle>
        <CardDescription>Tick a grade for all its classes, or single classes. A class with its own structure uses that instead of its grade’s.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {error && (
          <p className="text-xs text-destructive" role="alert">
            {error}
          </p>
        )}
        {(levels.data ?? []).map((level) => (
          <fieldset key={level.id} className="grid gap-2">
            <legend className="mb-1 text-xs font-medium text-muted-foreground">{level.name}</legend>
            {[...level.grades]
              .sort((a, b) => a.ordinal - b.ordinal)
              .map((grade) => {
                const inGrade = (classes.data ?? []).filter((c) => c.grade_id === grade.id && (c.is_active || draft.classIds.includes(c.id)))
                const whole = draft.gradeIds.includes(grade.id)
                return (
                  <div key={grade.id} className="grid gap-1.5">
                    <label className="flex items-center gap-2 text-sm">
                      <Checkbox checked={whole} onCheckedChange={() => onChange(toggleGrade(draft, grade.id, inGrade.map((c) => c.id)))} />
                      {grade.name}
                    </label>
                    {!whole && inGrade.length > 1 && (
                      <div className="ml-6 flex flex-wrap gap-x-4 gap-y-1.5">
                        {inGrade.map((c) => (
                          <label key={c.id} className="flex items-center gap-2 text-sm text-muted-foreground">
                            <Checkbox checked={draft.classIds.includes(c.id)} onCheckedChange={() => onChange(toggleClass(draft, c.id))} />
                            {c.name}
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
          </fieldset>
        ))}
      </CardContent>
    </Card>
  )
}
