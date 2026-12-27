import { Link } from 'react-router'
import { ChevronLeftIcon } from 'lucide-react'

export function BackLink({ to, children }: { to: string; children: string }) {
  return (
    <Link to={to} className="mb-1 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
      <ChevronLeftIcon className="size-3.5" /> {children}
    </Link>
  )
}
