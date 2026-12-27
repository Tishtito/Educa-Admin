import { useEffect, useState } from 'react'
import { Loader2Icon, RotateCcwIcon, SaveIcon } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useUnsavedChangesGuard } from '@/hooks/useUnsavedChangesGuard'
import { ApiError, errorMessage } from '@/lib/api/errors'
import type { ReportEntries } from '@/lib/api/types'
import { useSaveReportEntries, type ReportEntryInput } from '../api'
import { parseFee, sameRow, savedRows, startingRows, suggestedFee, type EntryRow } from './entries'

function rowError(row: EntryRow): string | null {
  if (row.remarks.length > 1000) return 'Remarks can be at most 1000 characters.'
  const fee = parseFee(row.fee)
  if (Number.isNaN(fee)) return 'Enter the fee balance as a number, e.g. 2500 or -300.'
  return null
}

/** Class teacher's remarks and fee balances, typed onto every card for this exam. */
export function EntriesEditor({
  examId,
  classId,
  entries,
  onDirtyChange,
}: {
  examId: number
  classId: number
  entries: ReportEntries
  onDirtyChange: (dirty: boolean) => void
}) {
  const [original, setOriginal] = useState<Record<number, EntryRow>>(() => savedRows(entries))
  // What the page opened with: suggestions from finance are shown, but nobody has typed them.
  const [start, setStart] = useState<Record<number, EntryRow>>(() => startingRows(entries))
  const [draft, setDraft] = useState<Record<number, EntryRow>>(start)
  const [serverErrors, setServerErrors] = useState<Record<number, string>>({})
  const save = useSaveReportEntries(examId, classId)

  const changed = entries.students.filter((s) => !sameRow(original[s.enrolment_id], draft[s.enrolment_id])).map((s) => s.enrolment_id)
  // Untouched suggestions can be saved, but leaving them behind loses nobody's work.
  const dirty = changed.some((id) => !sameRow(start[id], draft[id]))
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange])
  const anySuggested = entries.students.some((s) => original[s.enrolment_id].fee === '' && suggestedFee(s, entries.editable) !== null)
  const guard = useUnsavedChangesGuard(dirty, 'Remarks and fee balances you typed have not been saved.')

  async function onSave() {
    const invalid = changed.filter((id) => rowError(draft[id]))
    if (invalid.length) {
      toast.error(`Fix ${invalid.length} highlighted row(s) before saving.`)
      return
    }
    const payload: ReportEntryInput[] = changed.map((id) => ({
      enrolment_id: id,
      class_teacher_remarks: draft[id].remarks.trim() || null,
      fee_balance: parseFee(draft[id].fee) as number | null,
    }))
    try {
      const result = await save.mutateAsync(payload)
      const saved = (current: Record<number, EntryRow>) => ({ ...current, ...Object.fromEntries(changed.map((id) => [id, draft[id]])) })
      setOriginal(saved)
      setStart(saved)
      setServerErrors({})
      toast.success(`Saved ${result.saved} pupil${result.saved === 1 ? '' : 's'}.`)
    } catch (error) {
      if (error instanceof ApiError && error.isValidation) {
        const rows = error.rows('entries')
        setServerErrors(
          Object.fromEntries(
            Object.entries(rows).map(([index, fields]) => [payload[Number(index)]?.enrolment_id, Object.values(fields)[0]]),
          ),
        )
        toast.error('Some rows were refused. Nothing was saved.')
      } else {
        toast.error(errorMessage(error))
      }
    }
  }

  if (entries.students.length === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">No pupils are enrolled in this class.</p>
  }

  return (
    <>
      {guard}
      {!entries.editable && (
        <Alert className="mb-3">
          <AlertDescription>Report cards for this exam have been published, so remarks and fee balances are frozen.</AlertDescription>
        </Alert>
      )}
      {entries.editable && (
        <div className="mb-3 flex items-center justify-end gap-2">
          <Button variant="ghost" onClick={() => setDraft(start)} disabled={(!dirty && draft === start) || save.isPending}>
            <RotateCcwIcon /> Discard
          </Button>
          <Button onClick={() => void onSave()} disabled={changed.length === 0 || save.isPending}>
            {save.isPending ? <Loader2Icon className="animate-spin" /> : <SaveIcon />}
            Save{changed.length > 0 ? ` ${changed.length}` : ''}
          </Button>
        </div>
      )}
      {anySuggested && (
        <p className="mb-3 text-sm text-muted-foreground">Empty fee balances are filled in with what each pupil owes in finance today. Check them, then save: they are not on the report cards until you do.</p>
      )}
      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[40rem] text-sm">
          <thead className="border-b bg-muted/50 text-left">
            <tr>
              <th className="w-48 px-3 py-2 font-medium">Pupil</th>
              <th className="px-3 py-2 font-medium">Class teacher’s remarks</th>
              <th className="w-36 px-3 py-2 font-medium">Fee balance (KSh)</th>
            </tr>
          </thead>
          <tbody>
            {entries.students.map((student) => {
              const row = draft[student.enrolment_id]
              const isChanged = changed.includes(student.enrolment_id)
              const fromFinance = isChanged && original[student.enrolment_id].fee === '' && row.fee !== '' && row.fee === suggestedFee(student, entries.editable)
              const error = serverErrors[student.enrolment_id] ?? (isChanged ? rowError(row) : null)
              const update = (patch: Partial<EntryRow>) =>
                setDraft((current) => ({ ...current, [student.enrolment_id]: { ...current[student.enrolment_id], ...patch } }))

              return (
                <tr key={student.enrolment_id} className={cn('border-b align-top last:border-0', isChanged && 'bg-primary/5')}>
                  <td className="px-3 py-2">
                    <div className="font-medium">{student.name}</div>
                    <div className="text-xs text-muted-foreground">{student.assessment_no}</div>
                    {error && <div className="mt-1 text-xs text-destructive">{error}</div>}
                  </td>
                  <td className="px-3 py-2">
                    {entries.editable ? (
                      <Textarea
                        aria-label={`Remarks for ${student.name}`}
                        rows={2}
                        maxLength={1000}
                        className="min-h-14"
                        value={row.remarks}
                        onChange={(e) => update({ remarks: e.target.value })}
                      />
                    ) : (
                      <span>{row.remarks || '—'}</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {entries.editable ? (
                      <Input
                        aria-label={`Fee balance for ${student.name}`}
                        inputMode="decimal"
                        className="text-right tabular-nums"
                        aria-invalid={!!error && Number.isNaN(parseFee(row.fee))}
                        value={row.fee}
                        onChange={(e) => update({ fee: e.target.value })}
                      />
                    ) : (
                      <span className="tabular-nums">{row.fee || '—'}</span>
                    )}
                    {fromFinance && <div className="mt-1 text-right text-xs text-muted-foreground">From finance, not saved yet</div>}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </Card>
      <p className="mt-2 text-xs text-muted-foreground">A negative fee balance means the family is in credit.</p>
    </>
  )
}
