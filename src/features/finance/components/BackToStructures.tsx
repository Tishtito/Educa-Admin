import { Link } from 'react-router'
import { ChevronLeftIcon } from 'lucide-react'

export function BackToStructures({ yearId }: { yearId: number | null }) {
  return (
    <Link to={`/finance/structures${yearId ? `?year=${yearId}` : ''}`} className="mb-1 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
      <ChevronLeftIcon className="size-3.5" /> Fee structures
    </Link>
  )
}
