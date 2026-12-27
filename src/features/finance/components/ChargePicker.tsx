import { Input } from '@/components/ui/input'
import { formatDate } from '@/lib/format'
import { formatCents } from '../money'
import type { Charge, Picks } from '../shares'

/** An amount for each charge. Blank is nothing. */
export function ChargePicker({ charges, picks, errors, onPick, dateLabel = 'due', maxLabel = 'left' }: { charges: Charge[]; picks: Picks; errors: Record<string, string | undefined>; onPick: (id: number, text: string) => void; dateLabel?: string; maxLabel?: string }) {
  return (
    <div className="grid gap-1.5">
      <ul className="divide-y rounded-lg border text-sm">
        {charges.map((charge) => (
          <li key={charge.id} className="grid gap-1 px-3 py-2">
            <div className="flex items-center gap-3">
              <label htmlFor={`charge-${charge.id}`} className="min-w-0 flex-1">
                {charge.label}
                <span className="block text-xs text-muted-foreground">
                  {[charge.detail, charge.due_on && `${dateLabel} ${formatDate(charge.due_on)}`, `${formatCents(charge.max)} ${maxLabel}`].filter(Boolean).join(' · ')}
                </span>
              </label>
              <Input
                id={`charge-${charge.id}`}
                inputMode="decimal"
                className="w-28 text-right tabular-nums"
                placeholder="0"
                aria-invalid={!!errors[charge.id]}
                value={picks[charge.id] ?? ''}
                onChange={(e) => onPick(charge.id, e.target.value)}
              />
            </div>
            <Problem>{errors[charge.id]}</Problem>
          </li>
        ))}
      </ul>
      <Problem>{errors.charges}</Problem>
    </div>
  )
}

export const Problem = ({ children }: { children?: string }) =>
  children ? (
    <p className="text-xs text-destructive" role="alert">
      {children}
    </p>
  ) : null
