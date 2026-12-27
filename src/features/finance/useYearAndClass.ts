import { useSearchParams } from 'react-router'
import { useAcademicYears, useClasses } from '@/features/reference/api'

/** The year and class a set-up tab is about, kept in the URL so both tabs share them. */
export function useYearAndClass() {
  const years = useAcademicYears()
  const classes = useClasses()
  const [params, setParams] = useSearchParams()
  const current = years.data?.find((y) => y.is_current) ?? years.data?.[0]

  const set = (name: string, value: number) =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p)
        next.set(name, String(value))
        return next
      },
      { replace: true },
    )

  return {
    years: years.data ?? [],
    classes: (classes.data ?? []).filter((c) => c.is_active),
    yearId: Number(params.get('year')) || current?.id || null,
    classId: Number(params.get('class')) || null,
    setYear: (id: number) => set('year', id),
    setClass: (id: number) => set('class', id),
  }
}
