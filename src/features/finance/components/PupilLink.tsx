import { Link } from 'react-router'
import type { FinanceStudent } from '../types'

/** A pupil's name, to their fees. */
export function PupilLink({ student }: { student: FinanceStudent }) {
  return (
    <>
      <Link to={`/finance/pupils/${student.id}`} className="font-medium hover:underline" onClick={(e) => e.stopPropagation()}>
        {student.full_name}
      </Link>
      <div className="text-xs text-muted-foreground tabular-nums">{[student.assessment_no, student.class_name].filter(Boolean).join(' · ')}</div>
    </>
  )
}
