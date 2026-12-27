import { useState } from 'react'
import { Field } from '@/components/data/Field'
import { QueryState } from '@/components/data/QueryState'
import { Input } from '@/components/ui/input'
import { ClassSelect } from '@/features/exams/components/ClassSelect'
import { useClasses, useCurrentAcademicYear } from '@/features/reference/api'
import { useFeeProfiles } from '../api'
import type { FinanceStudent } from '../types'
import { PickList } from './PickList'

/**
 * Chosen from a class list rather than the pupils search: a bursar may hold
 * finance permissions without view_students, and /finance/profiles needs only
 * view_finance.
 */
export function PupilPicker({
  value,
  onPick,
  taken = [],
  takenLabel = 'Added',
  error,
}: {
  value: number | null
  onPick: (student: FinanceStudent | null) => void
  /** Shown but not choosable. */
  taken?: number[]
  takenLabel?: string
  error?: string
}) {
  const { current } = useCurrentAcademicYear()
  const classes = useClasses()
  const [classId, setClassId] = useState<number | null>(null)
  const [filter, setFilter] = useState('')
  const profiles = useFeeProfiles(current?.id ?? null, classId)
  const wanted = filter.trim().toLowerCase()

  return (
    <>
      <Field label="Class" error={classId === null ? error : undefined}>
        <ClassSelect classes={(classes.data ?? []).filter((c) => c.is_active)} value={classId} onChange={(id) => (setClassId(id), setFilter(''), onPick(null))} className="w-full" />
      </Field>
      {classId !== null && (
        <Field label="Pupil" htmlFor="pupil-filter" error={error}>
          <QueryState query={profiles}>
            {(data) => (
              <div className="grid gap-1.5">
                {data.length > 8 && <Input id="pupil-filter" placeholder="Find by name or number" value={filter} onChange={(e) => setFilter(e.target.value)} />}
                <PickList
                  items={data.map((p) => p.student).filter((s) => `${s.full_name} ${s.assessment_no ?? ''}`.toLowerCase().includes(wanted))}
                  selectedId={value}
                  onPick={onPick}
                  render={(s) => ({ text: s.full_name, aside: taken.includes(s.id) ? takenLabel : s.assessment_no, disabled: taken.includes(s.id) })}
                  empty={data.length === 0 ? 'No pupils in this class this year.' : 'Nobody matches.'}
                />
              </div>
            )}
          </QueryState>
        </Field>
      )}
    </>
  )
}
