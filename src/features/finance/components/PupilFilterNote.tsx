import { Button } from '@/components/ui/button'
import { useStudentAccount } from '../ledgerApi'

/** Says a list is of one pupil only, and how to see them all. */
export function PupilFilterNote({ studentId, what, onClear }: { studentId: number; what: string; onClear: () => void }) {
  const account = useStudentAccount(studentId)
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
      <span>
        Only {what} for <span className="font-medium">{account.data?.student.full_name ?? 'this pupil'}</span>.
      </span>
      <Button variant="ghost" size="sm" onClick={onClear}>
        Show all
      </Button>
    </div>
  )
}
