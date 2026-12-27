import { useState } from 'react'
import { PlusIcon, XIcon } from 'lucide-react'
import { FormDialog } from '@/components/data/FormDialog'
import { ErrorPanel } from '@/components/data/QueryState'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { centsText, formatCents } from '../money'
import { editShare, fillInOrder, owed, picksOf, shareCents, shareSummary, type ShareErrors } from '../shares'
import type { FinanceStudent } from '../types'
import type { useShares } from '../useShares'
import { ChargePicker, Problem } from './ChargePicker'
import { PupilPicker } from './PupilPicker'

export function PupilShares({
  shares,
  cents,
  errors,
  suggestions = [],
}: {
  shares: ReturnType<typeof useShares>
  /** The money to share, in cents. */
  cents: number
  errors: ShareErrors
  /** The payer's other pupils, one tap away. */
  suggestions?: FinanceStudent[]
}) {
  const { ids, choose, draft, setDraft, pupils, accounts, ready, failed } = shares
  const [adding, setAdding] = useState(false)
  const amounts = shareCents(cents, pupils, draft)
  const summary = shareSummary(cents, pupils, draft)
  const others = suggestions.filter((s) => !ids.includes(s.id))

  if (failed) return <ErrorPanel error={failed.error} onRetry={() => void failed.refetch()} />
  if (!ready) return <Skeleton className="h-24 w-full" />

  return (
    <div className="grid gap-3">
      {pupils.map((pupil, index) => {
        const { student, summary: account } = accounts[index]
        const { advance, share } = summary.pupils[index]
        const picks = draft.picks[pupil.id]
        const text = draft.shares === null ? centsText(amounts[pupil.id]) : (draft.shares[pupil.id] ?? '')
        const setPicks = (next: Record<number, string> | undefined) => {
          const { [pupil.id]: _old, ...rest } = draft.picks
          setDraft({ ...draft, picks: next ? { ...rest, [pupil.id]: next } : rest })
        }
        return (
          <div key={pupil.id} className="grid gap-2 rounded-lg border p-3 text-sm">
            <div className="flex items-start gap-3">
              <label htmlFor={`share-${pupil.id}`} className="min-w-0 flex-1">
                <span className="font-medium">{student.full_name}</span>
                <span className="block text-xs text-muted-foreground">
                  {[student.class_name, pupil.charges.length === 0 ? 'owes nothing' : `owes ${formatCents(owed(pupil.charges))}`, account.prepaid > 0 && `${formatCents(Math.round(account.prepaid * 100))} already in advance`].filter(Boolean).join(' · ')}
                </span>
              </label>
              <Input
                id={`share-${pupil.id}`}
                inputMode="decimal"
                className="w-32 text-right tabular-nums"
                placeholder="0"
                aria-label={`Amount for ${student.full_name}`}
                aria-invalid={!!errors[pupil.id]}
                value={text}
                onChange={(e) => setDraft(editShare(cents, pupils, draft, pupil.id, e.target.value))}
              />
              <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove ${student.full_name}`} onClick={() => choose(ids.filter((id) => id !== pupil.id))}>
                <XIcon />
              </Button>
            </div>
            <Problem>{errors[pupil.id]}</Problem>
            {advance > 0 && <p className="text-xs text-muted-foreground">{formatCents(advance)} will be held in advance for their next fees.</p>}
            {picks ? (
              <>
                <ChargePicker
                  charges={pupil.charges}
                  picks={picks}
                  errors={Object.fromEntries(Object.entries(errors).flatMap(([key, message]) => (key.startsWith(`${pupil.id}.`) ? [[key.slice(`${pupil.id}.`.length), message]] : [])))}
                  onPick={(id, value) => setPicks({ ...picks, [id]: value })}
                />
                <p className="text-xs text-muted-foreground">
                  Anything not placed here pays the oldest charge.{' '}
                  <button type="button" className="font-medium underline underline-offset-2" onClick={() => setPicks(undefined)}>
                    Pay the oldest first instead
                  </button>
                </p>
              </>
            ) : (
              share > 0 &&
              pupil.charges.length > 1 && (
                <button
                  type="button"
                  className="justify-self-start text-xs font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground"
                  onClick={() => setPicks(picksOf(fillInOrder(share, pupil.charges)))}
                >
                  Choose the charges
                </button>
              )
            )}
            {summary.unidentified > 0 && pupils.length > 1 && (
              <button
                type="button"
                className="justify-self-start text-xs font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground"
                onClick={() => setDraft(editShare(cents, pupils, draft, pupil.id, centsText(share + summary.unidentified)))}
              >
                Hold the other {formatCents(summary.unidentified)} in advance for {student.full_name}
              </button>
            )}
          </div>
        )
      })}
      <div className="flex flex-wrap gap-2">
        {others.map((s) => (
          <Button key={s.id} type="button" variant="outline" size="sm" onClick={() => choose([...ids, s.id])}>
            <PlusIcon /> {s.full_name}
          </Button>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={() => setAdding(true)}>
          <PlusIcon /> {pupils.length === 0 ? 'Add a pupil' : 'Another pupil'}
        </Button>
        {draft.shares !== null && (
          <Button type="button" variant="ghost" size="sm" onClick={() => setDraft({ ...draft, shares: null })}>
            Split automatically
          </Button>
        )}
      </div>
      <Problem>{errors.all}</Problem>
      {adding && <AddPupilDialog taken={ids} onAdd={(id) => choose([...ids, id])} onClose={() => setAdding(false)} />}
    </div>
  )
}

function AddPupilDialog({ taken, onAdd, onClose }: { taken: number[]; onAdd: (id: number) => void; onClose: () => void }) {
  const [pupil, setPupil] = useState<FinanceStudent | null>(null)
  const [error, setError] = useState<string>()

  function submit() {
    if (!pupil) return setError('Choose the pupil.')
    onAdd(pupil.id)
    onClose()
  }

  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()} title="Add a pupil" submitLabel="Add" onSubmit={submit}>
      <PupilPicker value={pupil?.id ?? null} onPick={setPupil} taken={taken} error={error} />
    </FormDialog>
  )
}
