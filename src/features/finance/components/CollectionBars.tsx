import { formatKes } from '@/lib/format'
import { fromCents, toCents } from '../money'

/** Collected out of billed for each fee type. The same scale for all, and every figure is written out. */
export function CollectionBars({ rows }: { rows: { name: string; billed: number; collected: number }[] }) {
  const most = Math.max(...rows.map((r) => Math.max(r.billed, r.collected)), 1)
  const width = (value: number) => `${Math.max(0, (value * 100) / most)}%`

  return (
    <ul className="grid gap-4 text-sm">
      {rows.map((row) => (
        <li key={row.name} title={`${row.name}: ${formatKes(fromCents(toCents(row.billed) - toCents(row.collected)))} of ${formatKes(row.billed)} not collected`}>
          <div className="flex flex-wrap justify-between gap-x-3">
            <span className="font-medium">{row.name}</span>
            <span className="text-muted-foreground tabular-nums">
              {formatKes(row.collected)} of {formatKes(row.billed)}
            </span>
          </div>
          <div className="relative mt-1.5 h-2" aria-hidden>
            <div className="absolute inset-y-0 left-0 rounded-r-sm bg-primary/15" style={{ width: width(row.billed) }} />
            <div className="absolute inset-y-0 left-0 rounded-r-sm bg-primary" style={{ width: width(row.collected) }} />
          </div>
        </li>
      ))}
    </ul>
  )
}
