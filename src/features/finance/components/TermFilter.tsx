import { useAcademicYears } from '@/features/reference/api'
import { FilterSelect } from './FilterSelect'

/** Terms of every year, named with their year. */
export function TermFilter({ value, onChange, all = 'Every term', className, id }: { value: number | null | undefined; onChange: (termId: number | null) => void; all?: string; className?: string; id?: string }) {
  const years = useAcademicYears()
  const options = (years.data ?? []).flatMap((year) => year.terms.map((term) => ({ value: term.id, label: `${term.name}, ${year.name}` })))
  return <FilterSelect id={id} label="Term" all={all} options={options} value={value} onChange={(v) => onChange(v ? Number(v) : null)} className={className} />
}
