import { useState } from 'react'
import { toast } from 'sonner'
import { Field } from '@/components/data/Field'
import { FormDialog } from '@/components/data/FormDialog'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useAcademicYears } from '@/features/reference/api'
import { useFeeCategories } from '../api'
import { awardErrors, awardInput, type AwardDraft } from '../awards'
import { placeErrors } from '../formErrors'
import { useAwardMutations, useSchemes, useSponsors } from '../ledgerApi'
import { toggle } from '../runs'
import type { FinanceStudent } from '../types'
import { Problem } from './ChargePicker'
import { ChoiceSelect, FilterSelect } from './FilterSelect'
import { PupilPicker } from './PupilPicker'
import { YearSelect } from './YearSelect'

export function AwardDialog({ student, onClose }: { student?: FinanceStudent; onClose: () => void }) {
  const { create } = useAwardMutations()
  const schemes = useSchemes()
  const sponsors = useSponsors()
  const years = useAcademicYears()
  const categories = useFeeCategories()
  const [draft, setDraft] = useState<AwardDraft>({ studentId: student?.id ?? null, schemeId: null, sponsorId: null, yearId: null, termId: null, valueType: 'percent', value: '', categoryIds: [], reason: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const set = (change: Partial<AwardDraft>) => setDraft((d) => ({ ...d, ...change }))

  const yearId = draft.yearId ?? (years.data?.find((y) => y.is_current) ?? years.data?.[0])?.id ?? null
  const terms = years.data?.find((y) => y.id === yearId)?.terms ?? []
  const scheme = schemes.data?.find((s) => s.id === draft.schemeId)
  const active = (schemes.data ?? []).filter((s) => s.is_active)

  async function submit() {
    const complete = { ...draft, yearId }
    const found = awardErrors(complete, scheme)
    setErrors(found)
    if (!scheme || Object.keys(found).length > 0) return
    try {
      await create.mutateAsync(awardInput(complete, scheme))
      toast.success('Sent for approval.')
      onClose()
    } catch (error) {
      setErrors(placeErrors(error, ['student_id', 'fee_scheme_id', 'fee_sponsor_id', 'academic_year_id', 'term_id', 'value', 'reason', 'category_ids']))
    }
  }

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={student ? `Award for ${student.full_name}` : 'New award'}
      description="Once approved it comes off the pupil’s invoices for the period, also those already issued."
      submitLabel="Send for approval"
      busy={create.isPending}
      onSubmit={() => void submit()}
    >
      {!student && <PupilPicker value={draft.studentId} onPick={(s) => set({ studentId: s?.id ?? null })} error={errors.student_id} />}
      <Field label="Scheme" htmlFor="award-scheme" error={errors.fee_scheme_id} hint={schemes.data && active.length === 0 ? 'Add a scheme under Scholarships → Schemes first.' : undefined}>
        <FilterSelect id="award-scheme" label="Scheme" all="Choose a scheme" className="w-full" options={active.map((s) => ({ value: s.id, label: s.name }))} value={draft.schemeId} onChange={(v) => set({ schemeId: v ? Number(v) : null })} />
      </Field>
      {scheme?.funding === 'sponsor' && (
        <Field label="Sponsor" htmlFor="award-sponsor" error={errors.fee_sponsor_id} hint="They owe what this covers; the family does not.">
          <FilterSelect
            id="award-sponsor"
            label="Sponsor"
            all="Choose a sponsor"
            className="w-full"
            options={(sponsors.data ?? []).filter((s) => s.is_active).map((s) => ({ value: s.id, label: s.name }))}
            value={draft.sponsorId}
            onChange={(v) => set({ sponsorId: v ? Number(v) : null })}
          />
        </Field>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Academic year" htmlFor="award-year" error={errors.academic_year_id}>
          <YearSelect id="award-year" className="w-full" years={years.data ?? []} value={yearId} onChange={(id) => set({ yearId: id, termId: null })} />
        </Field>
        <Field label="Term" htmlFor="award-term" error={errors.term_id}>
          <FilterSelect id="award-term" label="Term" all="Every term" className="w-full" options={terms.map((t) => ({ value: t.id, label: t.name }))} value={draft.termId} onChange={(v) => set({ termId: v ? Number(v) : null })} />
        </Field>
        <Field label="Kind" htmlFor="award-kind">
          <ChoiceSelect id="award-kind" options={{ percent: 'A percentage', fixed: 'An amount each term' }} value={draft.valueType} onChange={(valueType) => set({ valueType })} />
        </Field>
        <Field label={draft.valueType === 'percent' ? 'Percent' : 'Amount (KES)'} htmlFor="award-value" error={errors.value}>
          <Input id="award-value" inputMode="decimal" value={draft.value} onChange={(e) => set({ value: e.target.value })} />
        </Field>
      </div>
      <fieldset className="grid gap-2">
        <legend className="mb-1.5 text-sm font-medium">Covers</legend>
        <p className="text-xs text-muted-foreground">Every fee type, unless you tick some. Never deposits.</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {(categories.data ?? [])
            .filter((c) => c.kind === 'income' && c.is_active)
            .map((c) => (
              <label key={c.id} className="flex items-center gap-2 text-sm">
                <Checkbox checked={draft.categoryIds.includes(c.id)} onCheckedChange={() => set({ categoryIds: toggle(draft.categoryIds, c.id) })} />
                {c.name}
              </label>
            ))}
        </div>
        <Problem>{errors.category_ids}</Problem>
      </fieldset>
      <Field label="Reason" htmlFor="award-reason" error={errors.reason}>
        <Textarea id="award-reason" maxLength={300} value={draft.reason} onChange={(e) => set({ reason: e.target.value })} />
      </Field>
    </FormDialog>
  )
}
