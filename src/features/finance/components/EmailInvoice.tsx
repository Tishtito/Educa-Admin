import { MailIcon } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/data/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { errorMessage } from '@/lib/api/errors'
import { formatDate } from '@/lib/format'
import { useEmailDocument } from '../ledgerApi'
import type { FeeDocumentDetail } from '../types'

/** Emails one family, naming the address first. */
export function EmailInvoiceButton({ document: d }: { document: FeeDocumentDetail }) {
  const send = useEmailDocument()
  const to = d.email_to
  if (!to?.email) return null

  async function email() {
    try {
      const { sent_to } = await send.mutateAsync(d.id)
      toast.success(`On its way to ${sent_to}.`)
    } catch (error) {
      toast.error(errorMessage(error))
      throw error
    }
  }

  return (
    <ConfirmDialog
      trigger={
        <Button variant="outline">
          <MailIcon /> Email
        </Button>
      }
      title={`Email the invoice to ${to.name}?`}
      description={
        <>
          <p>
            It goes to <span className="font-medium text-foreground">{to.email}</span>, with a PDF of everything billed for {d.term_name ?? 'the term'} to all of {to.name}’s children here.
          </p>
          <p>An email cannot be called back.</p>
        </>
      }
      confirmLabel="Send"
      onConfirm={email}
    />
  )
}

export function LastEmailed({ document: d }: { document: FeeDocumentDetail }) {
  const last = d.last_emailed
  if (last) {
    const said = { sent: `Last emailed ${formatDate(last.at)} to ${last.recipient}`, queued: `An email to ${last.recipient} is on its way`, failed: `The email to ${last.recipient} was not sent` }[last.status]
    return (
      <div className={last.status === 'failed' ? 'text-destructive' : 'text-muted-foreground'}>
        {said}
        {last.status === 'failed' && last.error ? `: ${last.error}` : ''}
      </div>
    )
  }
  return d.email_to && !d.email_to.email ? <div className="text-muted-foreground">{d.email_to.name} has no usable email address.</div> : null
}
