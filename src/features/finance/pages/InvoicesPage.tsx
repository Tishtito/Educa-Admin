import { useState } from 'react'
import { Link } from 'react-router'
import { FileMinusIcon, FilePlusIcon, FileTextIcon, ReceiptTextIcon, UploadIcon } from 'lucide-react'
import { useAuth } from '@/auth/useAuth'
import { PageHeader } from '@/components/data/PageHeader'
import { EmptyState, QueryState } from '@/components/data/QueryState'
import { Button } from '@/components/ui/button'
import { useClasses } from '@/features/reference/api'
import { DocumentsTable } from '../components/DocumentsTable'
import { FilterSelect } from '../components/FilterSelect'
import { CreditNoteDialog, DebitNoteDialog } from '../components/NoteDialogs'
import { Pager } from '../components/Pager'
import { PrintBatchButton } from '../components/PrintBatchButton'
import { PupilFilterNote } from '../components/PupilFilterNote'
import { SearchBox } from '../components/SearchBox'
import { TermFilter } from '../components/TermFilter'
import { documentStatus, documentTypeLabel } from '../labels'
import { useDocuments } from '../ledgerApi'
import type { DocumentStatus, DocumentType } from '../types'
import { useUrlFilters } from '../useUrlFilters'

const types = Object.keys(documentTypeLabel) as DocumentType[]
const statuses = Object.keys(documentStatus) as DocumentStatus[]

export function InvoicesPage() {
  const { can } = useAuth()
  const { get, number, oneOf, page, set } = useUrlFilters()
  const classes = useClasses()
  const [note, setNote] = useState<'debit' | 'credit' | null>(null)
  const [type, status, termId, classId, studentId] = [oneOf('type', types), oneOf('status', statuses), number('term'), number('class'), number('student')]
  const documents = useDocuments({ type, status, term_id: termId, class_id: classId, student_id: studentId, q: get('q'), page })
  const issue = can('issue_fee_invoices')
  const filtered = type || status || termId || classId || studentId || get('q')

  return (
    <>
      <PageHeader
        title="Invoices"
        description="What families have been billed. An issued document never changes; a debit or credit note corrects it."
        actions={
          issue && (
            <>
              <Button variant="outline" onClick={() => setNote('debit')}>
                <FilePlusIcon /> Debit note
              </Button>
              <Button variant="outline" onClick={() => setNote('credit')}>
                <FileMinusIcon /> Credit note
              </Button>
              <Button variant="outline" asChild>
                <Link to="/finance/invoices/opening-balances">
                  <UploadIcon /> Balances brought forward
                </Link>
              </Button>
              <Button asChild>
                <Link to="/finance/invoices/run">
                  <ReceiptTextIcon /> Invoice a term
                </Link>
              </Button>
            </>
          )
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchBox label="Search invoices" placeholder="Number, pupil or guardian" value={get('q') ?? ''} onSearch={(q) => set({ q })} />
        <FilterSelect label="Type" all="Every type" options={types.map((t) => ({ value: t, label: documentTypeLabel[t] }))} value={type} onChange={(v) => set({ type: v })} />
        <FilterSelect label="Status" all="Any status" options={statuses.map((s) => ({ value: s, label: documentStatus[s].label }))} value={status} onChange={(v) => set({ status: v })} />
        <TermFilter value={termId} onChange={(v) => set({ term: v })} />
        <FilterSelect label="Class" all="Every class" options={(classes.data ?? []).map((c) => ({ value: c.id, label: c.name }))} value={classId} onChange={(v) => set({ class: v })} />
        {issue && termId && classId && (
          <PrintBatchButton input={{ kind: 'invoices', params: { term_id: termId, class_id: classId } }} label="Print this class’s invoices" filename={`invoices-${classes.data?.find((c) => c.id === classId)?.name ?? classId}.pdf`} />
        )}
      </div>
      {issue && !(termId && classId) && <p className="-mt-2 mb-4 text-xs text-muted-foreground">Choose a term and a class to print that class’s invoices.</p>}
      {studentId && <PupilFilterNote studentId={studentId} what="invoices and notes" onClear={() => set({ student: null })} />}
      <QueryState query={documents}>
        {(result) =>
          result.data.length === 0 ? (
            <EmptyState icon={<FileTextIcon />} title={filtered ? 'Nothing matches' : 'No invoices yet'} description={filtered ? undefined : 'Approve a fee structure, then invoice a term.'} />
          ) : (
            <>
              <DocumentsTable documents={result.data} />
              <Pager meta={result.meta} onPage={(p) => set({ page: p })} />
            </>
          )
        }
      </QueryState>
      {note === 'debit' && <DebitNoteDialog onClose={() => setNote(null)} />}
      {note === 'credit' && <CreditNoteDialog onClose={() => setNote(null)} />}
    </>
  )
}
