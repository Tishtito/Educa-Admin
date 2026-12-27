import { useState } from 'react'
import { GraduationCapIcon, PlusIcon } from 'lucide-react'
import { useAuth } from '@/auth/useAuth'
import { EmptyState, QueryState } from '@/components/data/QueryState'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useAcademicYears } from '@/features/reference/api'
import { awardStatus } from '../labels'
import { useAwards, useSchemes } from '../ledgerApi'
import type { AwardStatus } from '../types'
import { useUrlFilters } from '../useUrlFilters'
import { AwardDialog } from './AwardDialog'
import { AwardList } from './AwardList'
import { FilterSelect } from './FilterSelect'
import { Pager } from './Pager'
import { PupilFilterNote } from './PupilFilterNote'

const statuses = Object.keys(awardStatus) as AwardStatus[]

export function AwardsPanel() {
  const { can } = useAuth()
  const { number, oneOf, page, set } = useUrlFilters()
  const schemes = useSchemes()
  const years = useAcademicYears()
  const [adding, setAdding] = useState(false)
  const [status, schemeId, yearId, studentId] = [oneOf('status', statuses), number('scheme'), number('year'), number('student')]
  const awards = useAwards({ status, scheme_id: schemeId, academic_year_id: yearId, student_id: studentId, page })

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <FilterSelect label="Scheme" all="Every scheme" className="w-52" options={(schemes.data ?? []).map((s) => ({ value: s.id, label: s.name }))} value={schemeId} onChange={(v) => set({ scheme: v })} />
        <FilterSelect label="Status" all="Any status" options={statuses.map((s) => ({ value: s, label: awardStatus[s].label }))} value={status} onChange={(v) => set({ status: v })} />
        <FilterSelect label="Academic year" all="Every year" className="w-36" options={(years.data ?? []).map((y) => ({ value: y.id, label: y.name }))} value={yearId} onChange={(v) => set({ year: v })} />
        {can('manage_fee_awards') && (
          <Button className="sm:ml-auto" onClick={() => setAdding(true)}>
            <PlusIcon /> New award
          </Button>
        )}
      </div>
      {studentId && <PupilFilterNote studentId={studentId} what="awards" onClear={() => set({ student: null })} />}
      <QueryState query={awards}>
        {(result) =>
          result.data.length === 0 ? (
            <EmptyState
              icon={<GraduationCapIcon />}
              title={status || schemeId || yearId || studentId ? 'No awards match' : 'No awards yet'}
              description="An award takes a percentage or an amount off one pupil’s fees."
            />
          ) : (
            <>
              <Card className="p-0">
                <AwardList awards={result.data} showPupil highlight={number('show')} />
              </Card>
              <Pager meta={result.meta} onPage={(p) => set({ page: p })} />
            </>
          )
        }
      </QueryState>
      {adding && <AwardDialog onClose={() => setAdding(false)} />}
    </>
  )
}
