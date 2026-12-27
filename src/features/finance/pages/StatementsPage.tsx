import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { PageHeader } from '@/components/data/PageHeader'
import { ErrorPanel, QueryState } from '@/components/data/QueryState'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ClassSelect } from '@/features/exams/components/ClassSelect'
import { useAcademicYears, useClasses } from '@/features/reference/api'
import { FilterSelect } from '../components/FilterSelect'
import { GuardianPicker } from '../components/GuardianPicker'
import { PdfButton } from '../components/PdfButton'
import { PrintBatchButton } from '../components/PrintBatchButton'
import { PupilPicker } from '../components/PupilPicker'
import { StatementView } from '../components/StatementView'
import { YearSelect } from '../components/YearSelect'
import { useGuardian } from '../ledgerApi'
import { useUrlFilters } from '../useUrlFilters'

const views = { pupil: 'A pupil', family: 'A family', class: 'A class' }
type View = keyof typeof views

/** ?student= or ?guardian= opens a statement; ?for= says which kind is being chosen. */
export function StatementsPage() {
  const { number, oneOf, set } = useUrlFilters()
  const years = useAcademicYears()
  const [studentId, guardianId] = [number('student'), number('guardian')]
  const view: View = oneOf('for', ['pupil', 'family', 'class'] as const) ?? (guardianId ? 'family' : 'pupil')
  const yearId = number('year') ?? (years.data?.find((y) => y.is_current) ?? years.data?.[0])?.id ?? null
  const terms = years.data?.find((y) => y.id === yearId)?.terms ?? []
  const termId = terms.find((t) => t.id === number('term'))?.id ?? null

  return (
    <>
      <PageHeader title="Statements" description="Everything charged and paid in a year or a term, with the balance after each. A term runs until the next one starts." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Tabs value={view} onValueChange={(v) => set({ for: v, student: null, guardian: null })}>
          <TabsList>
            {(Object.keys(views) as View[]).map((v) => (
              <TabsTrigger key={v} value={v}>
                {views[v]}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <YearSelect years={years.data ?? []} value={yearId} onChange={(id) => set({ year: id, term: null })} />
        <FilterSelect label="Term" all="The whole year" options={terms.map((t) => ({ value: t.id, label: t.name }))} value={termId} onChange={(v) => set({ term: v })} />
      </div>
      {years.isError && <ErrorPanel error={years.error} onRetry={() => void years.refetch()} />}

      {view === 'pupil' &&
        (studentId ? (
          <>
            <Another label="Another pupil" onClick={() => set({ student: null })} />
            <StatementView of={{ kind: 'students', id: studentId }} yearId={yearId} termId={termId} />
          </>
        ) : (
          <Card className="max-w-lg">
            <CardContent className="grid gap-4">
              <PupilPicker value={null} onPick={(s) => s && set({ student: s.id })} />
            </CardContent>
          </Card>
        ))}
      {view === 'family' &&
        (guardianId ? (
          <>
            <Another label="Another family" onClick={() => set({ guardian: null })} />
            <FamilyInvoice guardianId={guardianId} termId={termId} />
            <StatementView of={{ kind: 'guardians', id: guardianId }} yearId={yearId} termId={termId} />
          </>
        ) : (
          <Card className="max-w-lg">
            <CardContent className="grid gap-4">
              <GuardianPicker label="Find the guardian" value={null} onPick={(g) => g && set({ guardian: g.id })} />
            </CardContent>
          </Card>
        ))}
      {view === 'class' && <ClassStatements yearId={yearId} termId={termId} classId={number('class') ?? null} onClass={(id) => set({ class: id })} />}
    </>
  )
}

const Another = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <Button variant="ghost" size="sm" className="mb-2" onClick={onClick}>
    {label}
  </Button>
)

/** One invoice for all the guardian's pupils, for the chosen term. */
function FamilyInvoice({ guardianId, termId }: { guardianId: number; termId: number | null }) {
  const guardian = useGuardian(guardianId)
  return (
    <QueryState query={guardian} loading={null}>
      {(data) => (
        <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
          <PdfButton size="sm" path={`/finance/guardians/${guardianId}/invoice/pdf`} query={{ term_id: termId }} filename={`${data.name}-invoice.pdf`} disabled={termId === null}>
            Family invoice
          </PdfButton>
          {termId === null && <span className="text-xs text-muted-foreground">Choose a term to print one invoice for all of {data.name}’s pupils.</span>}
        </div>
      )}
    </QueryState>
  )
}

function ClassStatements({ yearId, termId, classId, onClass }: { yearId: number | null; termId: number | null; classId: number | null; onClass: (id: number) => void }) {
  const classes = useClasses()
  const name = classes.data?.find((c) => c.id === classId)?.name
  return (
    <Card className="max-w-lg">
      <CardContent className="grid gap-4">
        <p className="text-sm text-muted-foreground">One PDF with a statement for each pupil of the class who has been billed or has paid.</p>
        <ClassSelect classes={classes.data ?? []} value={classId} onChange={onClass} className="w-full" />
        <PrintBatchButton
          input={yearId && classId ? { kind: 'statements', params: { academic_year_id: yearId, class_id: classId, ...(termId && { term_id: termId }) } } : null}
          label="Print statements"
          filename={`fee-statements-${name ?? 'class'}.pdf`}
        />
      </CardContent>
    </Card>
  )
}
