import { useState } from 'react'
import { ListChecksIcon, Loader2Icon, SaveIcon } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/auth/useAuth'
import { EmptyState, QueryState } from '@/components/data/QueryState'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { useUnsavedChangesGuard } from '@/hooks/useUnsavedChangesGuard'
import { ApiError } from '@/lib/api/errors'
import { formatKes } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useOptionalItems, useSaveOptionalItem } from '../api'
import type { OptionalItems } from '../types'
import { useYearAndClass } from '../useYearAndClass'
import { YearClassPicker } from './YearClassPicker'

/** Ticked but not saved, and for which item: ticks must never be saved against another one. */
interface Ticks {
  key: string
  ids: number[]
}

/** Which pupils take the optional items of their class's approved structure, one item at a time. */
export function OptionalItemsPanel() {
  const selection = useYearAndClass()
  const { yearId, classId } = selection
  const items = useOptionalItems(yearId, classId)
  const [ticks, setTicks] = useState<Ticks | null>(null)
  // An item can go while it is being edited, when a new structure version is approved.
  const unsaved = ticks && items.data?.items.some((i) => i.item_key === ticks.key) ? ticks : null

  return (
    <div className="grid gap-4">
      <YearClassPicker selection={selection} disabled={unsaved !== null} />
      {classId === null || yearId === null ? (
        <EmptyState icon={<ListChecksIcon />} title="Choose a class" description="Tick the pupils who take transport, lunch and other optional items. Only they are billed for them." />
      ) : (
        <QueryState query={items}>
          {(data) =>
            data.items.length === 0 ? (
              <EmptyState icon={<ListChecksIcon />} title="No optional items for this class" description="Mark an item as optional in the class’s fee structure. It shows here once the structure is approved." />
            ) : data.students.length === 0 ? (
              <EmptyState icon={<ListChecksIcon />} title="No pupils in this class this year" />
            ) : (
              <Picker key={`${yearId}-${classId}`} data={data} yearId={yearId} classId={classId} ticks={unsaved} onTicks={setTicks} />
            )
          }
        </QueryState>
      )}
    </div>
  )
}

function Picker({ data, yearId, classId, ticks, onTicks }: { data: OptionalItems; yearId: number; classId: number; ticks: Ticks | null; onTicks: (ticks: Ticks | null) => void }) {
  const { can } = useAuth()
  const manage = can('manage_fee_setup')
  const save = useSaveOptionalItem()
  const [chosenKey, setChosenKey] = useState(data.items[0].item_key)
  const item = data.items.find((i) => i.item_key === (ticks?.key ?? chosenKey)) ?? data.items[0]
  // Null until something is ticked, so a refetch keeps showing what is saved.
  const ticked = ticks?.ids ?? null
  const taking = (key: string) => data.students.filter((s) => s.item_keys.includes(key)).map((s) => s.student.id)
  const current = ticked ?? taking(item.item_key)
  const guard = useUnsavedChangesGuard(ticked !== null, 'The pupils you ticked have not been saved.')

  const tick = (ids: number[] | null) => onTicks(ids && { key: item.item_key, ids })

  return (
    <div className="grid items-start gap-4 md:grid-cols-[18rem_1fr]">
      <ul className="grid gap-2" aria-label="Optional items">
        {data.items.map((i) => {
          const active = i.item_key === item.item_key
          return (
            <li key={i.item_key}>
              <button
                type="button"
                aria-pressed={active}
                disabled={ticked !== null && !active}
                onClick={() => setChosenKey(i.item_key)}
                className={cn('w-full rounded-lg border bg-card px-3 py-2 text-left text-sm transition-colors disabled:opacity-50', active ? 'border-primary ring-1 ring-primary' : 'hover:bg-muted')}
              >
                <span className="flex justify-between gap-2 font-medium">
                  {i.category_name} <span className="whitespace-nowrap tabular-nums">{formatKes(i.amount)}</span>
                </span>
                <span className="block text-xs text-muted-foreground">
                  {[i.term_name, i.description, `${active ? current.length : taking(i.item_key).length} of ${data.students.length} pupils`].filter(Boolean).join(' · ')}
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {item.category_name}, {item.term_name}
          </CardTitle>
          <CardDescription>Invoices already issued do not change when you change this.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          {manage && (
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => tick(data.students.map((s) => s.student.id))}>
                Tick all
              </Button>
              <Button variant="outline" size="sm" onClick={() => tick([])}>
                Clear
              </Button>
              {ticked !== null && (
                <div className="ml-auto flex gap-2">
                  <Button variant="ghost" size="sm" onClick={() => tick(null)} disabled={save.isPending}>
                    Discard
                  </Button>
                  <Button
                    size="sm"
                    disabled={save.isPending}
                    onClick={() =>
                      void save
                        .mutateAsync({ item_key: item.item_key, class_id: classId, academic_year_id: yearId, student_ids: ticked })
                        .then(() => {
                          setChosenKey(item.item_key)
                          tick(null)
                          toast.success('Saved.')
                        })
                        .catch((error: unknown) => {
                          // The query client toasts everything except validation errors.
                          if (error instanceof ApiError && error.isValidation) toast.error(error.message)
                        })
                    }
                  >
                    {save.isPending ? <Loader2Icon className="animate-spin" /> : <SaveIcon />} Save
                  </Button>
                </div>
              )}
            </div>
          )}
          <ul className="divide-y rounded-lg border">
            {data.students.map(({ student }) => (
              <li key={student.id}>
                <label className="flex items-center gap-3 px-3 py-2 text-sm">
                  <Checkbox
                    disabled={!manage || save.isPending}
                    checked={current.includes(student.id)}
                    onCheckedChange={(on) => tick(on === true ? [...current, student.id] : current.filter((id) => id !== student.id))}
                  />
                  <span className="min-w-0 flex-1">{student.full_name}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">{student.assessment_no}</span>
                </label>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
      {guard}
    </div>
  )
}
