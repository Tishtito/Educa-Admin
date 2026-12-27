import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useAuth } from '@/auth/useAuth'
import { PageHeader } from '@/components/data/PageHeader'
import { QueryState } from '@/components/data/QueryState'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDate, formatKes } from '@/lib/format'
import { BackLink } from '../components/BackLink'
import { Figure, FigureGrid } from '../components/Figure'
import { CreditNoteDialog } from '../components/NoteDialogs'
import { PdfButton } from '../components/PdfButton'
import { PupilLink } from '../components/PupilLink'
import { documentStatus, documentTypeLabel } from '../labels'
import { useDocument } from '../ledgerApi'
import { fromCents, sum, toCents } from '../money'
import type { Charge } from '../shares'
import type { DocumentLine, FeeDocumentDetail } from '../types'

export function InvoicePage() {
  const id = Number(useParams().documentId)
  const document = useDocument(id)
  return (
    <>
      <BackLink to="/finance/invoices">Invoices</BackLink>
      <QueryState query={document}>{(data) => <DocumentView key={data.id} document={data} />}</QueryState>
    </>
  )
}

/** What may still be taken off a line. Notes waiting for approval also count; the API checks those. */
const creditable = (lines: DocumentLine[]): Charge[] =>
  lines.map((l) => ({ id: l.id, label: l.description, detail: '', due_on: l.due_on, max: toCents(l.amount) - toCents(l.credited) })).filter((c) => c.max > 0)

function DocumentView({ document: d }: { document: FeeDocumentDetail }) {
  const { can } = useAuth()
  const [crediting, setCrediting] = useState(false)
  const isCharge = d.type !== 'credit_note'
  const issued = d.status === 'issued'
  const total = (pick: (line: DocumentLine) => number) => fromCents(sum(d.lines.map((l) => toCents(pick(l)))))
  const charges = creditable(d.lines)

  return (
    <>
      <PageHeader
        title={d.number ?? documentTypeLabel[d.type]}
        eyebrow={
          <span className="flex flex-wrap items-center gap-2">
            <Badge variant={documentStatus[d.status].variant}>{documentStatus[d.status].label}</Badge>
            {[documentTypeLabel[d.type], d.term_name, d.issued_on && formatDate(d.issued_on)].filter(Boolean).join(' · ')}
          </span>
        }
        actions={
          <>
            {issued && (
              <PdfButton path={`/finance/documents/${d.id}/pdf`} filename={`${d.number ?? d.type}.pdf`}>
                PDF
              </PdfButton>
            )}
            {issued && isCharge && charges.length > 0 && can('issue_fee_invoices') && (
              <Button variant="outline" onClick={() => setCrediting(true)}>
                Credit note
              </Button>
            )}
          </>
        }
      />
      {d.status === 'pending' && (
        <Alert className="mb-4">
          <AlertTitle>Waiting for approval</AlertTitle>
          <AlertDescription>
            It has no number and changes nothing until it is approved.{' '}
            <Link to="/finance/approvals?type=note" className="font-medium underline underline-offset-2">
              See approvals
            </Link>
          </AlertDescription>
        </Alert>
      )}
      <Card className="mb-4 gap-1 px-4 py-3 text-sm">
        <PupilLink student={d.student} />
        {d.guardian_name && <div className="text-muted-foreground">Billed to {d.guardian_name}</div>}
        {d.reason && <div>{d.reason}</div>}
        {d.related_document && (
          <div>
            {isCharge ? 'Adds to' : 'Reduces'}{' '}
            <Link to={`/finance/invoices/${d.related_document.id}`} className="font-medium underline underline-offset-2">
              {d.related_document.number ?? documentTypeLabel[d.related_document.type]}
            </Link>
          </div>
        )}
        {d.created_by && <div className="text-xs text-muted-foreground">Prepared by {d.created_by}</div>}
      </Card>
      {isCharge && issued && (
        <div className="mb-4">
          <FigureGrid>
            <Figure label="Billed" value={d.total} />
            <Figure label="Credits and aid" value={total((l) => l.credited + l.aid)} hint={total((l) => l.sponsored) > 0 ? `and ${formatKes(total((l) => l.sponsored))} from a sponsor` : undefined} />
            <Figure label="Paid" value={total((l) => l.paid)} />
            <Figure label="Still owed" value={d.outstanding} />
          </FigureGrid>
        </div>
      )}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{isCharge ? 'Charges' : 'Taken off'}</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Item</TableHead>
                {isCharge && <TableHead className="hidden sm:table-cell">Due</TableHead>}
                <TableHead className="text-right">Amount</TableHead>
                {isCharge && issued && <TableHead className="hidden text-right md:table-cell">Paid</TableHead>}
                {isCharge && issued && <TableHead className="text-right">Owed</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {d.lines.map((l) => {
                const off = [l.credited > 0 && `${formatKes(l.credited)} credited`, l.aid > 0 && `${formatKes(l.aid)} aid`, l.sponsored > 0 && `${formatKes(l.sponsored)} from a sponsor`].filter(Boolean)
                return (
                  <TableRow key={l.id}>
                    <TableCell className="whitespace-normal">
                      <span className="font-medium">{l.description}</span>
                      {l.category_name && l.category_name !== l.description && <div className="text-xs text-muted-foreground">{l.category_name}</div>}
                      {off.length > 0 && <div className="text-xs text-muted-foreground">Less {off.join(', ')}</div>}
                      {isCharge && <div className="text-xs text-muted-foreground sm:hidden">Due {formatDate(l.due_on)}</div>}
                    </TableCell>
                    {isCharge && <TableCell className="hidden whitespace-nowrap sm:table-cell">{formatDate(l.due_on)}</TableCell>}
                    <TableCell className="text-right whitespace-nowrap tabular-nums">{formatKes(l.amount)}</TableCell>
                    {isCharge && issued && <TableCell className="hidden text-right whitespace-nowrap tabular-nums md:table-cell">{formatKes(l.paid)}</TableCell>}
                    {isCharge && issued && <TableCell className="text-right whitespace-nowrap tabular-nums">{formatKes(l.outstanding)}</TableCell>}
                  </TableRow>
                )
              })}
              <TableRow className="font-medium">
                <TableCell>Total</TableCell>
                {isCharge && <TableCell className="hidden sm:table-cell" />}
                <TableCell className="text-right whitespace-nowrap tabular-nums">{formatKes(d.total)}</TableCell>
                {isCharge && issued && <TableCell className="hidden text-right whitespace-nowrap tabular-nums md:table-cell">{formatKes(total((l) => l.paid))}</TableCell>}
                {isCharge && issued && <TableCell className="text-right whitespace-nowrap tabular-nums">{formatKes(d.outstanding)}</TableCell>}
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      {crediting && <CreditNoteDialog student={d.student} charges={charges} onClose={() => setCrediting(false)} />}
    </>
  )
}
