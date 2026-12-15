import type { AcademicYear } from '@/lib/api/types'
import type { Timetable } from './api'

/**
 * Why staff would not see this timetable, judged from the calendar. The portal
 * shows the current term's published timetable, else the whole-year one, else
 * the nearest later term's, and never an earlier term's
 * (TimetableViews::current() in the API). null when the term is not the issue.
 */
export function termNote(timetable: Pick<Timetable, 'term'>, year: AcademicYear): string | null {
  if (!year.is_current) return `${year.name} is not the current academic year, so staff will not see it until it is.`
  const current = year.terms.find((t) => t.is_current)
  const term = timetable.term ? year.terms.find((t) => t.id === timetable.term!.id) : undefined
  if (!current || !term || term.id === current.id) return null
  if (term.term_number < current.term_number) {
    return `It is for ${term.name}, but the current term is ${current.name}, so staff will not see it. Use a ${current.name} or whole-year timetable instead.`
  }
  return `It is for ${term.name}, but the current term is ${current.name}. Staff see it only while there is no published timetable for ${current.name} or the whole year; make ${term.name} the current term when it starts.`
}
