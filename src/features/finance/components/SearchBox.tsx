import { useEffect, useRef, useState } from 'react'
import { SearchIcon } from 'lucide-react'
import { Input } from '@/components/ui/input'

/** Asks once typing pauses, not on every letter. */
export function SearchBox({ label, placeholder, value, onSearch, className }: { label: string; placeholder: string; value: string; onSearch: (q: string) => void; className?: string }) {
  const [text, setText] = useState(value)
  const search = useRef(onSearch)
  useEffect(() => {
    search.current = onSearch
  })

  useEffect(() => {
    if (text.trim() === value) return
    const timer = setTimeout(() => search.current(text.trim()), 300)
    return () => clearTimeout(timer)
  }, [text, value])

  return (
    <div className={className ?? 'relative w-full sm:w-64'}>
      <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input className="pl-8" placeholder={placeholder} aria-label={label} value={text} onChange={(e) => setText(e.target.value)} />
    </div>
  )
}
