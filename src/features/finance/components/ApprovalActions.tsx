import { useState } from 'react'
import { CheckIcon, XIcon } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/auth/useAuth'
import { Field } from '@/components/data/Field'
import { FormDialog } from '@/components/data/FormDialog'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { ApiError, errorMessage } from '@/lib/api/errors'
import { useDecideApproval } from '../api'

/** Approve and Reject, for people with approve_finance. Used in the queue and on the thing itself. */
export function ApprovalActions({ approvalId, title }: { approvalId: number; title: string }) {
  const { can } = useAuth()
  const [decision, setDecision] = useState<'approve' | 'reject' | null>(null)

  if (!can('approve_finance')) return null

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setDecision('reject')}>
        <XIcon /> Reject
      </Button>
      <Button size="sm" onClick={() => setDecision('approve')}>
        <CheckIcon /> Approve
      </Button>
      {decision && <DecisionDialog approvalId={approvalId} title={title} decision={decision} onClose={() => setDecision(null)} />}
    </>
  )
}

function DecisionDialog({ approvalId, title, decision, onClose }: { approvalId: number; title: string; decision: 'approve' | 'reject'; onClose: () => void }) {
  const decide = useDecideApproval()
  const [note, setNote] = useState('')
  const [error, setError] = useState<string>()
  const rejecting = decision === 'reject'

  async function submit() {
    setError(undefined)
    if (rejecting && note.trim() === '') return setError('Say why, so it can be put right.')
    try {
      await decide.mutateAsync({ id: approvalId, decision, note: note.trim() || null })
      toast.success(rejecting ? 'Rejected.' : 'Approved.')
      onClose()
    } catch (e) {
      if (e instanceof ApiError && e.field('note')) setError(e.field('note'))
      else toast.error(errorMessage(e))
    }
  }

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={rejecting ? 'Reject this?' : 'Approve this?'}
      description={rejecting ? title : `${title}. This takes effect at once and cannot be undone here.`}
      submitLabel={rejecting ? 'Reject' : 'Approve'}
      busy={decide.isPending}
      onSubmit={() => void submit()}
    >
      <Field label={rejecting ? 'Why' : 'Note (optional)'} htmlFor="decision-note" error={error}>
        <Textarea id="decision-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
      </Field>
    </FormDialog>
  )
}
