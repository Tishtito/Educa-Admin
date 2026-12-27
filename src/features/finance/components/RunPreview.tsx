import { useState } from 'react'
import { ChevronDownIcon } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/auth/useAuth'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { formatDate, formatKes } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useAdjustDifferences } from '../ledgerApi'
import { formatCents } from '../money'
import { differenceTotals, MAX_ADJUST, toggle } from '../runs'
import type { InvoiceDifference, InvoicePreviewRow, RunProblem } from '../types'
import { ReasonDialog } from './ReasonDialog'

/** Pupils a run cannot invoice, and what to do about each. */
export function ProblemsCard({ problems }: { problems: RunProblem[] }) {
  if (problems.length === 0) return null
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          {problems.length} {problems.length === 1 ? 'pupil' : 'pupils'} cannot be invoiced
        </CardTitle>
        <CardDescription>They are left out. Put it right, then invoice the term again: only pupils without an invoice get one.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="max-h-80 divide-y overflow-y-auto text-sm">
          {problems.map((p) => (
            <li key={p.student.id} className="py-2">
              <span className="font-medium">{p.student.full_name}</span> <span className="text-xs text-muted-foreground">{p.student.class_name}</span>
              <div className="text-muted-foreground">{p.reason}</div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

export function PreviewRows({ rows, total }: { rows: InvoicePreviewRow[]; total: number }) {
  const [open, setOpen] = useState<number | null>(null)
  if (rows.length === 0) return null
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">New invoices</CardTitle>
        {total > rows.length && <CardDescription>The first {rows.length} of {total}.</CardDescription>}
      </CardHeader>
      <CardContent>
        <ul className="divide-y text-sm">
          {rows.map((row) => {
            const shown = open === row.student.id
            return (
              <li key={row.student.id}>
                <button type="button" aria-expanded={shown} className="flex w-full items-center gap-3 py-2 text-left" onClick={() => setOpen(shown ? null : row.student.id)}>
                  <span className="min-w-0 flex-1">
                    <span className="font-medium">{row.student.full_name}</span>
                    <span className="block text-xs text-muted-foreground">{[row.student.class_name, row.aid > 0 && `${formatKes(row.aid)} covered by awards`].filter(Boolean).join(' · ')}</span>
                  </span>
                  <span className="whitespace-nowrap tabular-nums">{formatKes(row.total)}</span>
                  <ChevronDownIcon className={cn('size-4 shrink-0 transition-transform', shown && 'rotate-180')} />
                </button>
                {shown && (
                  <ul className="grid gap-1 pb-3 pl-3 text-xs text-muted-foreground">
                    {row.lines.map((line, i) => (
                      <li key={i} className="flex justify-between gap-3">
                        <span>
                          {line.description}, due {formatDate(line.due_on)}
                        </span>
                        <span className="whitespace-nowrap tabular-nums">{formatKes(line.amount)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>
      </CardContent>
    </Card>
  )
}

/** Invoices issued before a structure or a pupil's set-up changed. */
export function DifferencesCard({ differences, termId, onRaised }: { differences: InvoiceDifference[]; termId: number; onRaised: () => void }) {
  const { can } = useAuth()
  const adjust = useAdjustDifferences()
  const [chosen, setChosen] = useState<number[]>(() => differences.slice(0, MAX_ADJUST).map((d) => d.student.id))
  const [asking, setAsking] = useState(false)
  if (differences.length === 0) return null
  const manage = can('issue_fee_invoices')
  const totals = differenceTotals(differences.filter((d) => chosen.includes(d.student.id)))
  const all = chosen.length === differences.length

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          {differences.length} {differences.length === 1 ? 'invoice differs' : 'invoices differ'} from the fees now
        </CardTitle>
        <CardDescription>They were issued before the fees or the pupil’s set-up changed. They stay as they are; debit and credit notes make up the difference.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        <ul className="max-h-96 divide-y overflow-y-auto text-sm">
          {differences.map((d) => (
            <li key={d.student.id} className="flex items-start gap-3 py-2">
              {manage && <Checkbox className="mt-0.5" aria-label={`Raise notes for ${d.student.full_name}`} checked={chosen.includes(d.student.id)} onCheckedChange={() => setChosen((ids) => toggle(ids, d.student.id))} />}
              <div className="min-w-0 flex-1">
                <span className="font-medium">{d.student.full_name}</span> <span className="text-xs text-muted-foreground">{[d.student.class_name, d.number].filter(Boolean).join(' · ')}</span>
                {d.changes.map((c, i) => (
                  <div key={i} className="text-xs text-muted-foreground">
                    {c.description}: {formatKes(c.from)} → {formatKes(c.to)}
                  </div>
                ))}
              </div>
              <span className="text-right text-xs tabular-nums">
                {formatKes(d.invoiced)}
                <span className="block font-medium">now {formatKes(d.now)}</span>
              </span>
            </li>
          ))}
        </ul>
        {manage && (
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={() => setAsking(true)} disabled={chosen.length === 0 || chosen.length > MAX_ADJUST}>
              Raise notes for {chosen.length}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setChosen(all ? [] : differences.map((d) => d.student.id))}>
              {all ? 'Untick all' : 'Tick all'}
            </Button>
            {chosen.length > MAX_ADJUST && <span className="text-xs text-destructive">At most {MAX_ADJUST} pupils at a time.</span>}
          </div>
        )}
      </CardContent>
      {asking && (
        <ReasonDialog
          title={`Raise notes for ${chosen.length} ${chosen.length === 1 ? 'pupil' : 'pupils'}?`}
          description={`Debit notes of ${formatCents(totals.debit)} and credit notes of ${formatCents(totals.credit)}. Each waits for approval before it changes anything.`}
          submitLabel="Raise notes"
          maxLength={500}
          onSubmit={async (reason) => {
            const { notes } = await adjust.mutateAsync({ term_id: termId, student_ids: chosen, reason })
            toast.success(`${notes.length} ${notes.length === 1 ? 'note' : 'notes'} sent for approval.`)
            onRaised()
          }}
          onClose={() => setAsking(false)}
        />
      )}
    </Card>
  )
}
