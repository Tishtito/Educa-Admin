import { changedRows, editAll, editProfile, profileValue } from './profiles'
import type { FeeProfile } from './types'

const profile = (id: number, overrides: Partial<FeeProfile> = {}): FeeProfile => ({
  student: { id, full_name: `Pupil ${id}`, assessment_no: String(id), class_name: 'Grade 4' },
  residence: 'day',
  fee_student_category_id: null,
  is_set: true,
  inherited_from: null,
  has_left: false,
  ...overrides,
})

describe('pupil fee profiles', () => {
  it('keeps the other value when one changes, and forgets an edit that was undone', () => {
    const p = profile(1, { fee_student_category_id: 7 })
    const edited = editProfile({}, p, { residence: 'boarding' })
    expect(profileValue(p, edited)).toEqual({ residence: 'boarding', fee_student_category_id: 7 })
    expect(editProfile(edited, p, { residence: 'day' })).toEqual({})
  })

  it('saves "day" for pupils nobody has set, and leaves those already set alone', () => {
    const pupils = [profile(1), profile(2, { is_set: false }), profile(3, { residence: 'boarding' })]
    const rows = changedRows(editAll({}, pupils, { residence: 'day' }), pupils)
    expect(rows.map((row) => row.student_id)).toEqual([2, 3])
  })

  it('keeps what was carried over from last year as this year’s, without retyping it', () => {
    const carried = profile(4, { is_set: false, inherited_from: '2026', residence: 'boarding', fee_student_category_id: 7 })
    expect(changedRows(editAll({}, [carried], {}), [carried])).toEqual([{ student_id: 4, residence: 'boarding', fee_student_category_id: 7 }])
  })
})
