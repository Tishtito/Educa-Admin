import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useAuth } from '@/auth/useAuth'
import { PageHeader } from '@/components/data/PageHeader'
import { QueryState } from '@/components/data/QueryState'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatKes } from '@/lib/format'
import { BalanceLine, OpenCharges, RecordPaymentLink, StudentAwards } from '../components/AccountParts'
import { AwardDialog } from '../components/AwardDialog'
import { Figure, FigureGrid } from '../components/Figure'
import { CreditNoteDialog, DebitNoteDialog } from '../components/NoteDialogs'
import { RefundDialog } from '../components/RefundDialog'
import { useStudentAccount } from '../ledgerApi'
import { canRefund } from '../refunds'
import type { StudentAccount } from '../types'

/** One pupil's fees, for people who may not open the pupil's own page. */
export function PupilAccountPage() {
  const id = Number(useParams().studentId)
  const account = useStudentAccount(id)
  return <QueryState query={account}>{(data) => <Account key={id} account={data} />}</QueryState>
}

function Account({ account }: { account: StudentAccount }) {
  const { can } = useAuth()
  const { student, guardian, summary, deposits } = account
  const [open, setOpen] = useState<'refund' | 'debit' | 'credit' | 'award' | null>(null)
  const close = () => setOpen(null)
  const lists = [
    { to: `/finance/invoices?student=${student.id}`, label: 'Invoices and notes' },
    { to: `/finance/payments?student=${student.id}`, label: 'Payments' },
    { to: `/finance/refunds?student=${student.id}`, label: 'Refunds' },
    { to: `/finance/statements?student=${student.id}`, label: 'Statement' },
  ]

  return (
    <>
      <PageHeader
        title={student.full_name}
        description={[student.assessment_no, student.class_name].filter(Boolean).join(' · ')}
        actions={
          <>
            {can('issue_fee_invoices') && (
              <>
                <Button variant="outline" onClick={() => setOpen('debit')}>
                  Debit note
                </Button>
                {summary.billed > 0 && (
                  <Button variant="outline" onClick={() => setOpen('credit')}>
                    Credit note
                  </Button>
                )}
              </>
            )}
            {can('record_fee_payments') && canRefund({ account }) && (
              <Button variant="outline" onClick={() => setOpen('refund')}>
                Refund
              </Button>
            )}
            <RecordPaymentLink studentId={student.id} />
          </>
        }
      />
      <nav className="mb-4 flex flex-wrap gap-2" aria-label="This pupil’s records">
        {lists.map((l) => (
          <Button key={l.to} variant="outline" size="sm" asChild>
            <Link to={l.to}>{l.label}</Link>
          </Button>
        ))}
        {can('view_students') && (
          <Button variant="ghost" size="sm" asChild>
            <Link to={`/students/${student.id}`}>Pupil’s page</Link>
          </Button>
        )}
      </nav>
      <div className="mb-4">
        <FigureGrid>
          <Figure label="Billed" value={summary.billed} />
          <Figure label="Credits and aid" value={(Math.round(summary.credited * 100) + Math.round(summary.aid * 100)) / 100} hint={summary.sponsored > 0 ? `and ${formatKes(summary.sponsored)} from sponsors` : undefined} />
          <Figure label="Paid" value={summary.paid} />
          <Figure label="In advance" value={summary.prepaid} />
        </FigureGrid>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Balance</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3">
            <BalanceLine account={account} />
            <OpenCharges account={account} />
          </CardContent>
        </Card>
        <div className="grid gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Billed to</CardTitle>
            </CardHeader>
            <CardContent className="text-sm">
              {guardian ? (
                <>
                  <span className="font-medium">{guardian.name}</span>
                  <div className="text-xs text-muted-foreground">{[guardian.phone, guardian.email].filter(Boolean).join(' · ') || 'No phone or email'}</div>
                  <Link to={`/finance/statements?guardian=${guardian.id}`} className="text-xs font-medium underline underline-offset-2">
                    Family statement
                  </Link>
                </>
              ) : (
                <p className="text-muted-foreground">Nobody. Link a guardian under Finance set-up → Guardians.</p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between gap-2 text-base">
                Awards
                {can('manage_fee_awards') && (
                  <Button variant="outline" size="sm" onClick={() => setOpen('award')}>
                    New award
                  </Button>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <StudentAwards studentId={student.id} />
            </CardContent>
          </Card>
          {deposits.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Deposits held</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="divide-y text-sm">
                  {deposits.map((d) => (
                    <li key={d.fee_category_id} className="flex justify-between gap-3 py-1.5">
                      {d.name} <span className="whitespace-nowrap tabular-nums">{formatKes(d.held)}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
      {open === 'refund' && <RefundDialog of={{ account }} onClose={close} />}
      {open === 'debit' && <DebitNoteDialog student={student} onClose={close} />}
      {open === 'credit' && <CreditNoteDialog student={student} onClose={close} />}
      {open === 'award' && <AwardDialog student={student} onClose={close} />}
    </>
  )
}
