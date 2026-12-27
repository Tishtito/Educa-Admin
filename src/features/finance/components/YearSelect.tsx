import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { AcademicYear } from '@/lib/api/types'

export function YearSelect({
  years,
  value,
  onChange,
  disabled,
  className,
  id,
}: {
  years: AcademicYear[]
  value: number | null
  onChange: (yearId: number) => void
  disabled?: boolean
  className?: string
  id?: string
}) {
  return (
    <Select value={value ? String(value) : undefined} onValueChange={(v) => onChange(Number(v))} disabled={disabled}>
      <SelectTrigger id={id} className={className ?? 'w-40'} aria-label="Academic year">
        <SelectValue placeholder="Year" />
      </SelectTrigger>
      <SelectContent>
        {years.map((year) => (
          <SelectItem key={year.id} value={String(year.id)}>
            {year.name}
            {year.is_current ? ' (current)' : ''}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
