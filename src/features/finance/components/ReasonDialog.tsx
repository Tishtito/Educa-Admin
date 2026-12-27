import { useState, type ReactNode } from 'react'
import { Field } from '@/components/data/Field'
import { FormDialog } from '@/components/data/FormDialog'
import { Textarea } from '@/components/ui/textarea'
import { placeErrors } from '../formErrors'

/** Asks why before something that cannot be taken back. onSubmit throws what the API said. */
export function ReasonDialog({
  title,
  description,
  submitLabel,
  maxLength,
  onSubmit,
  onClose,
}: {
  title: string
  description: ReactNode
  submitLabel: string
  maxLength: number
  onSubmit: (reason: string) => Promise<void>
  onClose: () => void
}) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  async function submit() {
    if (busy) return
    if (reason.trim() === '') return setError('Say why.')
    setError(undefined)
    setBusy(true)
    try {
      await onSubmit(reason.trim())
      onClose()
    } catch (e) {
      setError(placeErrors(e, ['reason']).reason)
    } finally {
      setBusy(false)
    }
  }

  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()} title={title} description={description} submitLabel={submitLabel} busy={busy} onSubmit={() => void submit()}>
      <Field label="Reason" htmlFor="reason" error={error}>
        <Textarea id="reason" value={reason} maxLength={maxLength} onChange={(e) => setReason(e.target.value)} />
      </Field>
    </FormDialog>
  )
}
