import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** A short scrolling list to choose one from, in dialogs. */
export function PickList<T extends { id: number }>({
  items,
  selectedId,
  onPick,
  render,
  empty,
}: {
  items: T[]
  selectedId: number | null
  onPick: (item: T) => void
  /** The main text, what stands beside it, and why it cannot be chosen, if so. */
  render: (item: T) => { text: ReactNode; under?: ReactNode; aside?: ReactNode; disabled?: boolean }
  empty: string
}) {
  if (items.length === 0) return <p className="rounded-lg border px-3 py-3 text-center text-xs text-muted-foreground">{empty}</p>
  return (
    <ul className="max-h-64 divide-y overflow-y-auto rounded-lg border text-sm">
      {items.map((item) => {
        const { text, under, aside, disabled } = render(item)
        const selected = item.id === selectedId
        return (
          <li key={item.id}>
            <button
              type="button"
              aria-pressed={selected}
              disabled={disabled}
              className={cn('flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-muted disabled:opacity-50', selected && 'bg-muted font-medium')}
              onClick={() => onPick(item)}
            >
              <span className="min-w-0">
                {text}
                {under && <span className="block text-xs font-normal text-muted-foreground">{under}</span>}
              </span>
              {aside && <span className="shrink-0 text-xs font-normal text-muted-foreground">{aside}</span>}
            </button>
          </li>
        )
      })}
    </ul>
  )
}
