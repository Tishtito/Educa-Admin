import { useDeferredValue, useState } from 'react'
import { Field } from '@/components/data/Field'
import { QueryState } from '@/components/data/QueryState'
import { Input } from '@/components/ui/input'
import { useGuardians } from '../api'
import type { Guardian } from '../types'
import { PickList } from './PickList'

/** Finds a guardian by their own name or phone, or by one of their pupils. */
export function GuardianPicker({
  label,
  value,
  onPick,
  excludeId,
  initialSearch = '',
  error,
}: {
  label: string
  value: Guardian | null
  onPick: (guardian: Guardian | null) => void
  excludeId?: number
  initialSearch?: string
  error?: string
}) {
  const [search, setSearch] = useState(initialSearch)
  const q = useDeferredValue(search.trim())
  const found = useGuardians({ q, page: 1 }, q !== '')

  return (
    <>
      <Field label={label} htmlFor="guardian-search" error={error}>
        <Input id="guardian-search" placeholder="Name, phone or pupil" value={search} onChange={(e) => (setSearch(e.target.value), onPick(null))} />
      </Field>
      {q !== '' && (
        <QueryState query={found}>
          {(result) => (
            <PickList
              items={result.data.filter((g) => g.id !== excludeId)}
              selectedId={value?.id ?? null}
              onPick={onPick}
              render={(g) => ({ text: g.name, under: [g.phone, g.students.map((s) => s.full_name).join(', ') || 'no pupils'].filter(Boolean).join(' · ') })}
              empty="Nobody matches. Try part of the name."
            />
          )}
        </QueryState>
      )}
    </>
  )
}
