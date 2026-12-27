import { useSearchParams } from 'react-router'

/** Filters kept in the address, so Back returns to the same list. Changing one starts again at page 1. */
export function useUrlFilters() {
  const [params, setParams] = useSearchParams()

  const set = (values: Record<string, string | number | null>) =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p)
        if (!('page' in values)) next.delete('page')
        for (const [key, value] of Object.entries(values)) {
          if (value === null || value === '') next.delete(key)
          else next.set(key, String(value))
        }
        return next
      },
      { replace: true },
    )

  return {
    get: (name: string) => params.get(name) ?? undefined,
    number: (name: string) => Number(params.get(name)) || undefined,
    /** Only a value the list knows; anything else in the address is ignored. */
    oneOf: <T extends string>(name: string, options: readonly T[]) => options.find((option) => option === params.get(name)),
    page: Number(params.get('page')) || 1,
    set,
  }
}
