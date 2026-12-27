import { Link } from 'react-router'
import { CircleCheckIcon, DownloadIcon, MailIcon } from 'lucide-react'
import { PageHeader } from '@/components/data/PageHeader'
import { EmptyState, ErrorPanel, QueryState } from '@/components/data/QueryState'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useAcademicYears, useClasses } from '@/features/reference/api'
import { toCsv } from '@/lib/csv'
import { saveBlob } from '@/lib/download'
import { useFeeCategories } from '../api'
import { arrearsCsv, groupLabel, groups, onlyAge, onlyRows } from '../arrears'
import { ArrearsTable } from '../components/ArrearsTable'
import { ChoiceSelect, FilterSelect } from '../components/FilterSelect'
import { TermFilter } from '../components/TermFilter'
import { schoolToday } from '../dates'
import { ageBuckets, ageLabel } from '../labels'
import { useGuardian } from '../ledgerApi'
import { useArrears } from '../reportsApi'
import type { Arrears, ArrearsGroup } from '../types'
import { useUrlFilters } from '../useUrlFilters'

export function ArrearsPage() {
  const { get, number, oneOf, set } = useUrlFilters()
  const years = useAcademicYears()
  const classes = useClasses()
  const categories = useFeeCategories()
  const guardianId = number('guardian') ?? null
  const guardian = useGuardian(guardianId)
  // One family is shown as its pupils.
  const age = oneOf('age', ageBuckets)
  const [gradeId, streamId] = [number('grade'), number('stream')]
  const group: ArrearsGroup = guardianId || age ? 'student' : gradeId || streamId ? 'class' : (oneOf('group', groups) ?? 'student')
  const asOf = get('as_of') ?? schoolToday()
  const arrears = useArrears({ group_by: group, as_of: asOf, academic_year_id: number('year'), term_id: number('term'), class_id: number('class'), fee_category_id: number('type') })
  const filtered = ['year', 'term', 'class', 'type', 'guardian', 'grade', 'stream', 'age'].some((name) => get(name))

  const show = (data: Arrears) => {
    // Only the guardian who is billed for a pupil owes their fees, as in the guardian grouping.
    let shown = guardian.data ? onlyRows(data, guardian.data.students.filter((s) => s.is_primary).map((s) => s.id)) : data
    if (gradeId || streamId) shown = onlyRows(shown, (classes.data ?? []).filter((c) => (!gradeId || c.grade_id === gradeId) && (!streamId || c.stream_id === streamId)).map((c) => c.id))
    if (age) shown = onlyAge(shown, age)
    if (shown.rows.length === 0 || shown.totals.outstanding === 0) {
      return <EmptyState icon={<CircleCheckIcon />} title="Nothing is owed" description={filtered ? 'Nothing matches these filters on this day.' : undefined} />
    }
    return (
      <>
        <div className="mb-3 flex justify-end">
          <Button variant="outline" size="sm" onClick={() => void saveBlob(new Blob(['\uFEFF', toCsv(arrearsCsv(shown))], { type: 'text/csv' }), `arrears-by-${shown.group_by}-${shown.as_of}.csv`)}>
            <DownloadIcon /> Export CSV
          </Button>
        </div>
        <ArrearsTable arrears={shown} onOpen={(filter) => set({ grade: null, stream: null, ...filter })} />
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="Arrears"
        description="What families still owe, by how long it has been overdue. Amounts sponsors have taken on are not here."
        actions={
          <Button variant="outline" asChild>
            <Link to="/finance/arrears/notices">
              <MailIcon /> Balance notices
            </Link>
          </Button>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <ChoiceSelect label="Group by" className="w-44" options={groupLabel} value={group} onChange={(value) => set({ group: value === 'student' ? null : value, guardian: null, grade: null, stream: null, age: null })} />
        <Input type="date" className="w-36" aria-label="As of" max={schoolToday()} value={asOf} onChange={(e) => set({ as_of: e.target.value })} />
        <FilterSelect label="Class" all="Every class" options={(classes.data ?? []).map((c) => ({ value: c.id, label: c.name }))} value={number('class')} onChange={(v) => set({ class: v })} />
        <FilterSelect label="Academic year" all="Every year" className="w-36" options={(years.data ?? []).map((y) => ({ value: y.id, label: y.name }))} value={number('year')} onChange={(v) => set({ year: v })} />
        <TermFilter value={number('term')} onChange={(v) => set({ term: v })} />
        <FilterSelect label="Fee type" all="Every fee type" options={(categories.data ?? []).map((c) => ({ value: c.id, label: c.name }))} value={number('type')} onChange={(v) => set({ type: v })} />
        {filtered && (
          <Button variant="ghost" size="sm" onClick={() => set({ year: null, term: null, class: null, type: null, guardian: null, grade: null, stream: null, age: null })}>
            Clear filters
          </Button>
        )}
      </div>
      {guardian.data && (
        <p className="mb-4 text-sm">
          Only the pupils billed to <span className="font-medium">{guardian.data.name}</span>.{' '}
          <Link to={`/finance/statements?guardian=${guardian.data.id}`} className="font-medium underline underline-offset-2">
            Family statement
          </Link>
        </p>
      )}
      {age && (
        <p className="mb-4 text-sm">
          Only the money in <span className="font-medium">“{ageLabel[age]}”</span>. What these pupils owe besides is not shown.
        </p>
      )}
      {guardianId && guardian.isError ? (
        <ErrorPanel error={guardian.error} onRetry={() => void guardian.refetch()} />
      ) : (guardianId && guardian.isPending) || ((gradeId || streamId) && classes.isPending) ? (
        // Not the whole school's list while the family is on its way.
        <Skeleton className="h-40 w-full" />
      ) : (
        <QueryState query={arrears}>{show}</QueryState>
      )}
    </>
  )
}
