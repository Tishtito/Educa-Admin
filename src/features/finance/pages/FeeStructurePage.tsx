import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { CopyIcon, FilePlusIcon } from 'lucide-react'
import { useAuth } from '@/auth/useAuth'
import { ConfirmDialog } from '@/components/data/ConfirmDialog'
import { PageHeader } from '@/components/data/PageHeader'
import { QueryState } from '@/components/data/QueryState'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useAcademicYears } from '@/features/reference/api'
import type { AcademicYear } from '@/lib/api/types'
import { formatDate } from '@/lib/format'
import { useApprovals, useFeeStructure, useStructureMutations } from '../api'
import { ApprovalActions } from '../components/ApprovalActions'
import { BackToStructures } from '../components/BackToStructures'
import { CopyStructureDialog } from '../components/CopyStructureDialog'
import { ItemsTable, type ItemRow } from '../components/ItemsTable'
import { StructureEditor } from '../components/StructureEditor'
import { TotalsCard } from '../components/TotalsCard'
import { structureStatus } from '../labels'
import type { FeeStructure } from '../types'

export function NewFeeStructurePage() {
  const years = useAcademicYears()
  const [params] = useSearchParams()

  return (
    <QueryState query={years}>
      {(data) => {
        const asked = data.find((y) => y.id === Number(params.get('year')))
        return <StructureEditor structure={null} years={data} initialYearId={(asked ?? data.find((y) => y.is_current) ?? data[0])?.id ?? null} />
      }}
    </QueryState>
  )
}

export function FeeStructurePage() {
  const id = Number(useParams().structureId)
  // A new version or a copy opens at the same route: start afresh for it.
  return <Structure key={id} id={id} />
}

function Structure({ id }: { id: number }) {
  const { can } = useAuth()
  const structure = useFeeStructure(id)
  const years = useAcademicYears()
  const [revision, setRevision] = useState(0)
  const [refused, setRefused] = useState(false)

  return (
    <QueryState query={years}>
      {(yearList) => (
        <QueryState query={structure}>
          {(data) =>
            data.status === 'draft' && can('manage_fee_structures') ? (
              <StructureEditor
                key={revision}
                structure={data}
                years={yearList}
                initialYearId={data.academic_year_id}
                notice={<LastRejection structureId={data.id} />}
                onSaved={() => {
                  setRevision((n) => n + 1)
                  // Saved but perhaps not submitted: show where it stands.
                  void structure.refetch()
                }}
                onRefused={() => {
                  setRefused(true)
                  void structure.refetch()
                }}
              />
            ) : (
              <>
                {refused && (
                  <Alert variant="destructive" className="mb-4">
                    <AlertTitle>Your last changes were not saved</AlertTitle>
                    <AlertDescription>Somebody submitted or approved this structure while you were editing it. This is how it stands now. Make a new version to change an approved one.</AlertDescription>
                  </Alert>
                )}
                <StructureView structure={data} years={yearList} />
              </>
            )
          }
        </QueryState>
      )}
    </QueryState>
  )
}

/** A rejected structure is a draft again; say why it came back. */
function LastRejection({ structureId }: { structureId: number }) {
  const rejected = useApprovals({ status: 'rejected', type: 'structure' })
  const last = rejected.data?.data.find((approval) => approval.subject_id === structureId)
  if (!last) return null

  return (
    <Alert className="mb-4">
      <AlertTitle>
        Rejected{last.decided_by && ` by ${last.decided_by}`} on {formatDate(last.decided_at)}
      </AlertTitle>
      <AlertDescription>{last.decision_note}</AlertDescription>
    </Alert>
  )
}

/** Submitted, approved and replaced structures, and drafts for people who may not edit them. */
function StructureView({ structure, years }: { structure: FeeStructure; years: AcademicYear[] }) {
  const { can } = useAuth()
  const navigate = useNavigate()
  const { newVersion } = useStructureMutations()
  const [copying, setCopying] = useState(false)
  const manage = can('manage_fee_structures')
  const status = structureStatus[structure.status]
  const terms = termsOf(structure, years)

  const rows = structure.items.map((item): ItemRow => ({
    key: item.item_key,
    term_id: item.term_id,
    name: item.category_name,
    description: item.description,
    isDeposit: item.kind === 'refundable_deposit',
    amount: item.amount,
    due_on: item.due_on,
    residence: item.residence,
    studentCategory: item.student_category_name,
    is_optional: item.is_optional,
  }))

  return (
    <>
      <BackToStructures yearId={structure.academic_year_id} />
      <PageHeader
        title={structure.name}
        eyebrow={
          <span className="flex flex-wrap items-center gap-2">
            <Badge variant={status.variant}>{status.label}</Badge> {structure.academic_year}, version {structure.version}
          </span>
        }
        description={
          structure.status === 'approved'
            ? `Approved${structure.approved_by ? ` by ${structure.approved_by}` : ''} on ${formatDate(structure.approved_at)}. It cannot be changed; make a new version to correct it.`
            : structure.status === 'superseded'
              ? 'A newer version has replaced this one.'
              : undefined
        }
        actions={
          <>
            {manage && (
              <Button variant="outline" onClick={() => setCopying(true)}>
                <CopyIcon /> Copy to another year
              </Button>
            )}
            {manage && structure.status === 'approved' && (
              <ConfirmDialog
                trigger={
                  <Button variant="outline">
                    <FilePlusIcon /> New version
                  </Button>
                }
                title="Make a new version?"
                description="This makes a draft copy to edit. The approved version stays in use until the new one is approved. Invoices already issued do not change."
                confirmLabel="Make new version"
                onConfirm={async () => {
                  const created = await newVersion.mutateAsync(structure.id)
                  navigate(`/finance/structures/${created.id}`)
                }}
              />
            )}
            {structure.status === 'submitted' && structure.pending_approval_id !== null && <ApprovalActions approvalId={structure.pending_approval_id} title={structure.name} />}
          </>
        }
      />
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_20rem]">
        <div className="grid min-w-0 gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Items</CardTitle>
            </CardHeader>
            <CardContent>
              <ItemsTable rows={rows} terms={terms} />
            </CardContent>
          </Card>
          <TotalsCard items={structure.items} terms={terms} categoryName={(id) => structure.items.find((i) => i.fee_student_category_id === id)?.student_category_name ?? 'One category'} />
        </div>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Who it is for</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm">
            <div className="flex flex-wrap gap-1.5">
              {structure.targets.map((target) => (
                <Badge key={`${target.grade_id}-${target.class_id}`} variant="outline">
                  {target.name}
                </Badge>
              ))}
            </div>
            {structure.notes && <p className="whitespace-pre-line text-muted-foreground">{structure.notes}</p>}
            {structure.created_by && <p className="text-xs text-muted-foreground">Prepared by {structure.created_by}</p>}
            {structure.previous_id !== null && (
              <Link to={`/finance/structures/${structure.previous_id}`} className="text-xs font-medium underline underline-offset-2">
                See the version before this
              </Link>
            )}
          </CardContent>
        </Card>
      </div>
      {copying && <CopyStructureDialog structure={structure} onClose={() => setCopying(false)} onCopied={(copy) => navigate(`/finance/structures/${copy.id}`)} />}
    </>
  )
}

/** The year's terms, plus any the items name that the calendar no longer lists. */
function termsOf(structure: FeeStructure, years: AcademicYear[]): { id: number; name: string }[] {
  const terms: { id: number; name: string }[] = (years.find((y) => y.id === structure.academic_year_id)?.terms ?? []).map(({ id, name }) => ({ id, name }))
  for (const item of structure.items) {
    if (!terms.some((term) => term.id === item.term_id)) terms.push({ id: item.term_id, name: item.term_name })
  }
  return terms
}
