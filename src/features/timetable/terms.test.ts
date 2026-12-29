import { describe, expect, it } from 'vitest'
import type { AcademicYear } from '@/lib/api/types'
import { termNote } from './terms'

const term = (term_number: number, is_current = false) => ({
  id: term_number,
  academic_year_id: 1,
  term_number,
  name: `Term ${term_number}`,
  starts_on: null,
  ends_on: null,
  feeding_fee: null,
  is_current,
})

const year: AcademicYear = { id: 1, name: '2026', starts_on: null, ends_on: null, is_current: true, terms: [term(1), term(2, true), term(3)] }
const forTerm = (n: number | null) => ({ term: n === null ? null : { id: n, name: `Term ${n}` } })

describe('termNote', () => {
  it('says nothing for the current term or the whole year', () => {
    expect(termNote(forTerm(2), year)).toBeNull()
    expect(termNote(forTerm(null), year)).toBeNull()
  })

  it('explains a later term is shown only as a stand-in', () => {
    expect(termNote(forTerm(3), year)).toMatch(/current term is Term 2.*only while there is no published timetable/)
  })

  it('warns an earlier term is never shown', () => {
    expect(termNote(forTerm(1), year)).toMatch(/staff will not see it/)
  })

  it('warns about a year that is not current', () => {
    expect(termNote(forTerm(null), { ...year, is_current: false })).toMatch(/not the current academic year/)
  })
})
