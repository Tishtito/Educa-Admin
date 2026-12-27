import { useState } from 'react'
import { Loader2Icon, SaveIcon, UsersIcon } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/auth/useAuth'
import { EmptyState, QueryState } from '@/components/data/QueryState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useUnsavedChangesGuard } from '@/hooks/useUnsavedChangesGuard'
import { ApiError, errorMessage } from '@/lib/api/errors'
import { useFeeProfiles, useSaveFeeProfiles, useStudentCategories } from '../api'
import { residenceLabel } from '../labels'
import { changedRows, editAll, editProfile, profileValue, type ProfileEdits, type ProfileValue } from '../profiles'
import type { FeeProfile, Residence } from '../types'
import { useYearAndClass } from '../useYearAndClass'
import { YearClassPicker } from './YearClassPicker'

const NONE = 'none'

/** Who boards and who is in a category, a class at a time. Kept per year. */
export function PupilsPanel() {
  const { can } = useAuth()
  const manage = can('manage_fee_setup')
  const selection = useYearAndClass()
  const { yearId, classId } = selection
  const profiles = useFeeProfiles(yearId, classId)
  const categories = useStudentCategories()
  const save = useSaveFeeProfiles()
  const [edits, setEdits] = useState<ProfileEdits>({})
  const [rowErrors, setRowErrors] = useState<Record<number, string>>({})
  const changed = Object.keys(edits).length
  const guard = useUnsavedChangesGuard(changed > 0, 'Your changes to these pupils have not been saved.')

  async function submit(data: FeeProfile[]) {
    if (yearId === null) return
    setRowErrors({})
    const rows = changedRows(edits, data)
    try {
      await save.mutateAsync({ academic_year_id: yearId, rows })
      setEdits({})
      toast.success(`${rows.length} ${rows.length === 1 ? 'pupil' : 'pupils'} saved.`)
    } catch (error) {
      if (error instanceof ApiError && error.isValidation) {
        const byRow = error.rows('rows')
        setRowErrors(Object.fromEntries(rows.flatMap((row, i) => (byRow[i] ? [[row.student_id, Object.values(byRow[i])[0]]] : []))))
      }
      toast.error(errorMessage(error))
    }
  }

  return (
    <div className="grid gap-4">
      <YearClassPicker selection={selection} disabled={changed > 0} />
      {classId === null ? (
        <EmptyState icon={<UsersIcon />} title="Choose a class" description="Mark who boards, and who belongs to a pupil category. A pupil not marked is billed as a day pupil." />
      ) : (
        <QueryState query={profiles}>
          {(data) => {
            if (data.length === 0) return <EmptyState icon={<UsersIcon />} title="No pupils in this class this year" />
            const change = (profile: FeeProfile, value: Partial<ProfileValue>) => setEdits((all) => editProfile(all, profile, value))
            const used = (categories.data ?? []).filter((c) => c.is_active || data.some((p) => profileValue(p, edits).fee_student_category_id === c.id))

            const carried = data.filter((p) => p.inherited_from !== null && !edits[p.student.id])

            return (
              <>
                {carried.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm">
                    <span className="min-w-0 flex-1">
                      {carried.length} {carried.length === 1 ? 'pupil is' : 'pupils are'} billed with what was set in an earlier year. Change what is different, then keep the rest.
                    </span>
                    {manage && (
                      <Button variant="outline" size="sm" onClick={() => setEdits((all) => editAll(all, carried, {}))}>
                        Keep as this year’s
                      </Button>
                    )}
                  </div>
                )}
                {manage && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => setEdits((all) => editAll(all, data, { residence: 'day' }))}>
                      All day
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setEdits((all) => editAll(all, data, { residence: 'boarding' }))}>
                      All boarding
                    </Button>
                    {changed > 0 && (
                      <div className="ml-auto flex items-center gap-2">
                        <span className="text-sm text-muted-foreground">{changed} changed</span>
                        <Button variant="ghost" size="sm" onClick={() => (setEdits({}), setRowErrors({}))} disabled={save.isPending}>
                          Discard
                        </Button>
                        <Button size="sm" onClick={() => void submit(data)} disabled={save.isPending}>
                          {save.isPending ? <Loader2Icon className="animate-spin" /> : <SaveIcon />} Save
                        </Button>
                      </div>
                    )}
                  </div>
                )}
                <Card className="overflow-x-auto p-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Pupil</TableHead>
                        <TableHead>Day or boarding</TableHead>
                        {used.length > 0 && <TableHead>Category</TableHead>}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.map((profile) => {
                        const { student } = profile
                        const value = profileValue(profile, edits)
                        const category = used.find((c) => c.id === value.fee_student_category_id)
                        return (
                          <TableRow key={student.id}>
                            <TableCell className="whitespace-normal">
                              <span className="font-medium">{student.full_name}</span> {!profile.is_set && !edits[student.id] && <Badge variant="outline">{profile.inherited_from ? `From ${profile.inherited_from}` : 'Not set'}</Badge>}
                              <div className="text-xs text-muted-foreground tabular-nums">{student.assessment_no}</div>
                              {rowErrors[student.id] && (
                                <p className="text-xs text-destructive" role="alert">
                                  {rowErrors[student.id]}
                                </p>
                              )}
                            </TableCell>
                            <TableCell>
                              {manage ? (
                                <Select value={value.residence} onValueChange={(v) => change(profile, { residence: v as Residence })}>
                                  <SelectTrigger className="w-28" aria-label={`Day or boarding for ${student.full_name}`}>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="day">{residenceLabel.day}</SelectItem>
                                    <SelectItem value="boarding">{residenceLabel.boarding}</SelectItem>
                                  </SelectContent>
                                </Select>
                              ) : (
                                residenceLabel[value.residence]
                              )}
                            </TableCell>
                            {used.length > 0 && (
                              <TableCell>
                                {manage ? (
                                  <Select
                                    value={value.fee_student_category_id ? String(value.fee_student_category_id) : NONE}
                                    onValueChange={(v) => change(profile, { fee_student_category_id: v === NONE ? null : Number(v) })}
                                  >
                                    <SelectTrigger className="w-40" aria-label={`Category for ${student.full_name}`}>
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value={NONE}>None</SelectItem>
                                      {used.map((c) => (
                                        <SelectItem key={c.id} value={String(c.id)}>
                                          {c.name}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                ) : (
                                  (category?.name ?? '—')
                                )}
                              </TableCell>
                            )}
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </Card>
              </>
            )
          }}
        </QueryState>
      )}
      {guard}
    </div>
  )
}
