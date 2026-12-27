import { useState } from 'react'
import { Field } from '@/components/data/Field'
import { QueryState } from '@/components/data/QueryState'
import { Input } from '@/components/ui/input'
import { ClassSelect } from '@/features/exams/components/ClassSelect'
import { useAcademicYears, useClasses } from '@/features/reference/api'
import { useFeeProfiles } from '../api'
import type { FinanceStudent } from '../types'
import { PickList } from './PickList'
import { YearSelect } from './YearSelect'

/**
 * Pupils who left are listed too: they may still owe money, or be owed some.
 *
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
  const years = useAcademicYears()
  const classes = useClasses()
  const current = years.data?.find((y) => y.is_current) ?? years.data?.[0]
  const [chosenYear, setChosenYear] = useState<number | null>(null)
  const yearId = chosenYear ?? current?.id ?? null
  const [classId, setClassId] = useState<number | null>(null)
  const [filter, setFilter] = useState('')
  const profiles = useFeeProfiles(yearId, classId, { includeLeft: true })
  const wanted = filter.trim().toLowerCase()

  return (
    <>
      <Field label="Class" error={classId === null ? error : undefined}>
        <div className="flex gap-2">
          {/* A class closed since still has its pupils of an earlier year. */}
          <ClassSelect classes={(classes.data ?? []).filter((c) => c.is_active || yearId !== current?.id)} value={classId} onChange={(id) => (setClassId(id), setFilter(''), onPick(null))} className="min-w-0 flex-1" />
          <YearSelect years={years.data ?? []} value={yearId} onChange={(id) => (setChosenYear(id), onPick(null))} className="w-36" />
        </div>
      </Field>
      {classId !== null && (
        <Field label="Pupil" htmlFor="pupil-filter" error={error}>
          <QueryState query={profiles}>
            {(data) => (
              <div className="grid gap-1.5">
                {data.length > 8 && <Input id="pupil-filter" placeholder="Find by name or number" value={filter} onChange={(e) => setFilter(e.target.value)} />}
                <PickList
                  items={data.map((p) => ({ ...p.student, has_left: p.has_left })).filter((s) => `${s.full_name} ${s.assessment_no ?? ''}`.toLowerCase().includes(wanted))}
                  selectedId={value}
                  onPick={onPick}
                  render={(s) => ({ text: s.full_name, aside: taken.includes(s.id) ? takenLabel : [s.assessment_no, s.has_left && 'Left'].filter(Boolean).join(' · '), disabled: taken.includes(s.id) })}
                  empty={data.length === 0 ? 'No pupils in this class in that year.' : 'Nobody matches.'}
                />
              </div>
            )}
          </QueryState>
        </Field>
      )}
    </>
  )
}
