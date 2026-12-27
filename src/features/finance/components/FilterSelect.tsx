import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

const ALL = 'all'

/** A filter with an "all" choice, which is null outside. */
export function FilterSelect({
  label,
  all,
  options,
  value,
  onChange,
  className,
  id,
  disabled,
}: {
  label: string
  /** The wording for no filter, e.g. "Every class". */
  all: string
  options: { value: string | number; label: string }[]
  value: string | number | null | undefined
  onChange: (value: string | null) => void
  className?: string
  id?: string
  disabled?: boolean
}) {
  return (
    <Select value={value ? String(value) : ALL} onValueChange={(v) => onChange(v === ALL ? null : v)} disabled={disabled}>
      <SelectTrigger id={id} className={className ?? 'w-44'} aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{all}</SelectItem>
        {options.map((option) => (
          <SelectItem key={option.value} value={String(option.value)}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** A required choice of a few. */
export function ChoiceSelect<T extends string>({
  id,
  options,
  value,
  onChange,
  placeholder,
  className,
  label,
}: {
  id?: string
  options: Record<T, string>
  value: T | null
  onChange: (value: T) => void
  placeholder?: string
  className?: string
  label?: string
}) {
  return (
    <Select value={value ?? undefined} onValueChange={(v) => onChange(v as T)}>
      <SelectTrigger id={id} className={className ?? 'w-full'} aria-label={label}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {(Object.entries(options) as [T, string][]).map(([key, text]) => (
          <SelectItem key={key} value={key}>
            {text}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
