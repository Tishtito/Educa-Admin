import { useState } from 'react'
import { toast } from 'sonner'
import { Field } from '@/components/data/Field'
import { FormDialog } from '@/components/data/FormDialog'
import { Input } from '@/components/ui/input'
import { useAcademicYears } from '@/features/reference/api'
import { ApiError, errorMessage } from '@/lib/api/errors'
import { useStructureMutations } from '../api'
import type { FeeStructure } from '../types'
import { YearSelect } from './YearSelect'

export function CopyStructureDialog({ structure, onClose, onCopied }: { structure: FeeStructure; onClose: () => void; onCopied: (copy: FeeStructure) => void }) {
  const { copy } = useStructureMutations()
  const years = useAcademicYears()
  const others = (years.data ?? []).filter((y) => y.id !== structure.academic_year_id)
  const [yearId, setYearId] = useState<number | null>(null)
  const [name, setName] = useState(structure.name)
  const [errors, setErrors] = useState<Record<string, string | undefined>>({})

  function chooseYear(id: number) {
    setYearId(id)
    // "Lower primary 2026" becomes "Lower primary 2027".
    const to = others.find((y) => y.id === id)?.name
    if (to && structure.academic_year) setName((current) => current.replace(structure.academic_year, to))
  }

  async function submit() {
    const missing = { academic_year_id: yearId === null ? 'Choose the year.' : undefined, name: name.trim() === '' ? 'Give it a name.' : undefined }
    setErrors(missing)
    if (yearId === null || missing.name) return
    try {
      const created = await copy.mutateAsync({ id: structure.id, academic_year_id: yearId, name: name.trim() })
      toast.success('Copied as a draft.')
      onCopied(created)
    } catch (error) {
      if (error instanceof ApiError && error.isValidation) {
        setErrors({ academic_year_id: error.field('academic_year_id'), name: error.field('name') })
        if (!error.field('academic_year_id') && !error.field('name')) toast.error(error.message)
      } else toast.error(errorMessage(error))
    }
  }

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Copy ${structure.name}`}
      description="Makes a draft in another year with the same items. Terms are matched by number, due dates move with the year, and pupils keep the optional items they take. Before submitting, remove one-off charges such as caution money that returning pupils have already paid."
      submitLabel="Copy"
      busy={copy.isPending}
      onSubmit={() => void submit()}
    >
      <Field label="Academic year" htmlFor="copy-year" error={errors.academic_year_id} hint={years.data && others.length === 0 ? 'Add the other year under School set-up → Calendar first.' : undefined}>
        <YearSelect id="copy-year" years={others} value={yearId} onChange={chooseYear} className="w-full" />
      </Field>
      <Field label="Name" htmlFor="copy-name" error={errors.name}>
        <Input id="copy-name" value={name} maxLength={160} onChange={(e) => setName(e.target.value)} />
      </Field>
    </FormDialog>
  )
}
