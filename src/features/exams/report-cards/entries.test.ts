import type { ReportEntries } from '@/lib/api/types'
import { sameRow, savedRows, startingRows, suggestedFee } from './entries'

const student = (enrolment_id: number, fee_balance: number | null, finance_balance?: number | null) => ({
  enrolment_id, student_id: enrolment_id, assessment_no: null, name: 'Amani Test', class_teacher_remarks: 'Good', fee_balance, finance_balance, updated_at: null,
})
const entries = (editable: boolean): ReportEntries => ({ editable, students: [student(1, null, 1500.5), student(2, 300, 1500.5), student(3, 0, 1500.5), student(4, null, null), student(5, null), student(6, null, 0)] })

describe('fee balances from finance', () => {
  it('fills only empty boxes, and never replaces a saved balance, even zero', () => {
    const rows = startingRows(entries(true))
    expect(Object.values(rows).map((r) => r.fee)).toEqual(['1500.5', '300', '0', '', '', '0'])
    expect(rows[1].remarks).toBe('Good')
  })

  it('still counts a filled box as unsaved', () => {
    const [saved, shown] = [savedRows(entries(true)), startingRows(entries(true))]
    expect([1, 2, 3, 4].map((id) => sameRow(saved[id], shown[id]))).toEqual([false, true, true, true])
  })

  it('offers nothing on published cards or without the finance module', () => {
    expect(startingRows(entries(false))).toEqual(savedRows(entries(false)))
    expect(suggestedFee({ fee_balance: null }, true)).toBeNull()
  })
})
