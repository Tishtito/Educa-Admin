import { ClassSelect } from '@/features/exams/components/ClassSelect'
import type { useYearAndClass } from '../useYearAndClass'
import { YearSelect } from './YearSelect'

/** Disabled while there are unsaved changes: another class would drop them. */
export function YearClassPicker({ selection, disabled }: { selection: ReturnType<typeof useYearAndClass>; disabled?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      <YearSelect years={selection.years} value={selection.yearId} onChange={selection.setYear} disabled={disabled} />
      <ClassSelect classes={selection.classes} value={selection.classId} onChange={selection.setClass} disabled={disabled} />
    </div>
  )
}
