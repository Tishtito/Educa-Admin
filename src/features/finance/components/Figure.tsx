import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Card } from '@/components/ui/card'
import { formatKes } from '@/lib/format'
import { cn } from '@/lib/utils'

/** One headline amount. Links to the list behind it when there is one. */
export function Figure({ label, value, hint, to, strong }: { label: string; value: number | string; hint?: ReactNode; to?: string; strong?: boolean }) {
  const body = (
    <Card className={cn('h-full gap-0.5 px-4 py-3', to && 'transition-colors hover:bg-muted/50')}>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={cn('font-semibold break-words tabular-nums', strong ? 'text-xl' : 'text-lg')}>{typeof value === 'number' ? formatKes(value) : value}</div>
      {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
    </Card>
  )
  return to ? <Link to={to}>{body}</Link> : body
}

export const FigureGrid = ({ children }: { children: ReactNode }) => <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{children}</div>
