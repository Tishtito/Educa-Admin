import type { ProfileInput } from './api'
import type { FeeProfile, Residence } from './types'

export interface ProfileValue {
  residence: Residence
  fee_student_category_id: number | null
}

/** Edits by pupil id, on top of what the API sent. */
export type ProfileEdits = Record<number, ProfileValue>

export const profileValue = (profile: FeeProfile, edits: ProfileEdits): ProfileValue =>
  edits[profile.student.id] ?? { residence: profile.residence, fee_student_category_id: profile.fee_student_category_id }

/**
 * Applies a change to one pupil. An edit that ends up where it started is
 * dropped, except for a pupil nobody has set yet: choosing "Day" for them is a
 * decision worth saving, though it looks the same as the default.
 */
export function editProfile(edits: ProfileEdits, profile: FeeProfile, change: Partial<ProfileValue>): ProfileEdits {
  const next = { ...profileValue(profile, edits), ...change }
  const { [profile.student.id]: _previous, ...rest } = edits
  const unchanged = next.residence === profile.residence && next.fee_student_category_id === profile.fee_student_category_id
  return profile.is_set && unchanged ? rest : { ...edits, [profile.student.id]: next }
}

export const editAll = (edits: ProfileEdits, profiles: FeeProfile[], change: Partial<ProfileValue>): ProfileEdits =>
  profiles.reduce((all, profile) => editProfile(all, profile, change), edits)

/** Only the pupils that changed, in list order, so a row error can be traced back to its pupil. */
export const changedRows = (edits: ProfileEdits, profiles: FeeProfile[]): ProfileInput[] =>
  profiles.filter((p) => edits[p.student.id]).map((p) => ({ student_id: p.student.id, ...edits[p.student.id] }))
