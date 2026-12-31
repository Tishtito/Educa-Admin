import { useState } from 'react'
import { MailIcon } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/auth/useAuth'
import { ConfirmDialog } from '@/components/data/ConfirmDialog'
import { QueryState } from '@/components/data/QueryState'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { errorMessage } from '@/lib/api/errors'
import { useEmailRun, useRunFamilies } from '../ledgerApi'
import { countOf } from '../runs'
import type { RunEmailCounts } from '../types'
import { PrintBatchButton } from './PrintBatchButton'
import { PupilLink } from './PupilLink'

/** Who has been emailed their invoice, and what to do about the rest. Only for a finished run. */
export function RunEmails({ runId, emails }: { runId: number; emails: RunEmailCounts }) {
  const { can } = useAuth()
  const [listed, setListed] = useState(false)
  const send = useEmailRun()
  const missed = emails.failed + emails.no_email + emails.without_guardian
  if (emails.families + emails.without_guardian === 0) return null

  const counts = [
    emails.sent > 0 && `${emails.sent} sent`,
    emails.queued > 0 && `${emails.queued} waiting to go`,
    emails.failed > 0 && `${emails.failed} failed`,
    emails.no_email > 0 && `${emails.no_email} without a usable email address`,
    emails.without_guardian > 0 && `${countOf(emails.without_guardian, 'pupil')} without a guardian`,
  ].filter(Boolean)

  async function email() {
    try {
      const { queued } = await send.mutateAsync(runId)
      toast.success(queued === 0 ? 'Every family with an email address has already been emailed.' : `${countOf(queued, 'email')} on the way.`)
    } catch (error) {
      toast.error(errorMessage(error))
      throw error
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Emails to guardians</CardTitle>
        <CardDescription>{emails.sent + emails.queued + emails.failed === 0 ? 'Nobody has been emailed these invoices.' : 'One email a family, with their invoice as a PDF.'}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 text-sm">
        {counts.length > 0 && <p role="status">{counts.join(', ')}.</p>}
        <div className="flex flex-wrap items-center gap-2">
          {emails.to_send > 0 && can('issue_fee_invoices') && (
            <ConfirmDialog
              trigger={
                <Button variant="outline">
                  <MailIcon /> Email {countOf(emails.to_send, 'family', 'families')}
                </Button>
              }
              title={`Email ${countOf(emails.to_send, 'family', 'families')}?`}
              description={<EmailWarning />}
              confirmLabel="Send"
              onConfirm={email}
            />
          )}
          {emails.no_email > 0 && can('issue_fee_invoices') && (
            <PrintBatchButton input={{ kind: 'family_invoices', params: { run_id: runId } }} label="Print those without an email" filename="family-invoices.pdf" />
          )}
          {missed > 0 && (
            <Button variant="ghost" aria-expanded={listed} onClick={() => setListed(!listed)}>
              {listed ? 'Hide' : 'Show'} who was not reached
            </Button>
          )}
        </div>
        {listed && <Missed runId={runId} />}
      </CardContent>
    </Card>
  )
}

/** Said before any invoice is emailed: an address is a person, and an email stays sent. */
export function EmailWarning() {
  return <p>Each family gets one email with the names of their children and what they owe, at the address on record. An email cannot be called back.</p>
}

function Missed({ runId }: { runId: number }) {
  const query = useRunFamilies(runId)
  return (
    <QueryState query={query}>
      {({ families, without_guardian }) => (
        <ul className="max-h-80 divide-y overflow-y-auto">
          {families
            .filter((f) => f.status === 'failed' || f.status === 'no_email')
            .map((f) => (
              <li key={f.guardian_id} className="grid gap-1 py-2">
                <div>
                  <span className="font-medium">{f.name}</span> <span className="text-xs text-muted-foreground">{[f.phone, f.email].filter(Boolean).join(' · ')}</span>
                  <div className="text-muted-foreground">{f.status === 'failed' ? f.error : f.email ? 'The email address is not valid.' : 'No email address.'}</div>
                </div>
                {f.students.map((s) => (
                  <div key={s.id}>
                    <PupilLink student={s} />
                  </div>
                ))}
              </li>
            ))}
          {without_guardian.map((s) => (
            <li key={`pupil-${s.id}`} className="py-2">
              <PupilLink student={s} />
              <div className="text-muted-foreground">No guardian.</div>
            </li>
          ))}
        </ul>
      )}
    </QueryState>
  )
}
