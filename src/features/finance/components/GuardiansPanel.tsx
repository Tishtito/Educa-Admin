import { useDeferredValue, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ContactIcon, MergeIcon, PencilIcon, PlusIcon, RefreshCwIcon, SearchIcon, SplitIcon, UserPlusIcon, XIcon } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/auth/useAuth'
import { ConfirmDialog } from '@/components/data/ConfirmDialog'
import { Field } from '@/components/data/Field'
import { FormDialog } from '@/components/data/FormDialog'
import { EmptyState, QueryState } from '@/components/data/QueryState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { ApiError, errorMessage } from '@/lib/api/errors'
import { showFormError } from '@/lib/forms'
import { cn } from '@/lib/utils'
import { ClassSelect } from '@/features/exams/components/ClassSelect'
import { useClasses, useCurrentAcademicYear } from '@/features/reference/api'
import { useFeeProfiles, useGuardianMutations, useGuardians } from '../api'
import type { Guardian } from '../types'
import { Pager } from './Pager'

/**
 * Who is billed. Guardians are read from the pupils' own records; the same
 * phone under two names is flagged, because only the school knows whether they
 * are one person.
 */
export function GuardiansPanel() {
  const { can } = useAuth()
  const manage = can('manage_fee_setup')
  const { sync } = useGuardianMutations()
  const [params, setParams] = useSearchParams()
  const review = params.get('review') === '1'
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [adding, setAdding] = useState(false)
  const q = useDeferredValue(search.trim())
  const guardians = useGuardians({ q: q || undefined, needs_review: review, page })

  function setReview(on: boolean) {
    setPage(1)
    setParams(
      (p) => {
        const next = new URLSearchParams(p)
        if (on) next.set('review', '1')
        else next.delete('review')
        return next
      },
      { replace: true },
    )
  }

  const syncButton = manage && (
    <Button
      variant="outline"
      disabled={sync.isPending}
      onClick={() =>
        sync.mutate(undefined, {
          onSuccess: ({ created, linked, review: found }) =>
            toast.success(`${created} added, ${linked} pupils linked.${found > 0 ? ` ${found} to review.` : ''}`),
        })
      }
    >
      <RefreshCwIcon className={cn(sync.isPending && 'animate-spin')} /> Update from pupils
    </Button>
  )

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-8" placeholder="Name, phone or pupil" aria-label="Search guardians" value={search} onChange={(e) => (setSearch(e.target.value), setPage(1))} />
        </div>
        <Button variant={review ? 'default' : 'outline'} aria-pressed={review} onClick={() => setReview(!review)}>
          Possible duplicates
        </Button>
        {manage && (
          <div className="flex flex-wrap gap-2 sm:ml-auto">
            {syncButton}
            <Button onClick={() => setAdding(true)}>
              <PlusIcon /> New guardian
            </Button>
          </div>
        )}
      </div>

      <QueryState query={guardians}>
        {(result) =>
          result.data.length === 0 ? (
            <EmptyState
              icon={<ContactIcon />}
              title={review ? 'No possible duplicates' : q ? 'No guardians match' : 'No guardians yet'}
              description={review || q ? undefined : '“Update from pupils” reads the guardian name and phone on each pupil’s record. It never overwrites what you change here.'}
              action={!review && !q ? syncButton || undefined : undefined}
            />
          ) : (
            <>
              <ul className="grid gap-3">
                {result.data.map((guardian) => (
                  <li key={guardian.id}>
                    <GuardianCard guardian={guardian} manage={manage} />
                  </li>
                ))}
              </ul>
              <Pager meta={result.meta} onPage={setPage} />
            </>
          )
        }
      </QueryState>
      {adding && <GuardianDialog guardian={null} onClose={() => setAdding(false)} />}
    </div>
  )
}

function GuardianCard({ guardian, manage }: { guardian: Guardian; manage: boolean }) {
  const { keep, unlinkStudent } = useGuardianMutations()
  const [open, setOpen] = useState<'edit' | 'merge' | 'link' | null>(null)
  const close = () => setOpen(null)

  return (
    <Card className="gap-3 px-4 py-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 text-sm">
          <div className="flex flex-wrap items-center gap-2 font-medium">
            {guardian.name} {guardian.needs_review && <Badge variant="outline">Possible duplicate</Badge>}
          </div>
          <div className="text-xs break-words text-muted-foreground">{[guardian.phone, guardian.email].filter(Boolean).join(' · ') || 'No phone or email'}</div>
        </div>
        {manage && (
          <div className="flex flex-wrap gap-1">
            {guardian.needs_review && (
              <ConfirmDialog
                trigger={
                  <Button variant="outline" size="sm">
                    <SplitIcon /> Keep separate
                  </Button>
                }
                title={`Keep ${guardian.name} separate?`}
                description="They are a different person who shares a phone or name with another guardian. This stops asking about them."
                confirmLabel="Keep separate"
                onConfirm={() => keep.mutateAsync(guardian.id).then(() => toast.success('Kept separate.'))}
              />
            )}
            <Button variant={guardian.needs_review ? 'outline' : 'ghost'} size="sm" onClick={() => setOpen('merge')}>
              <MergeIcon /> Merge
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setOpen('edit')}>
              <PencilIcon /> Edit
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setOpen('link')}>
              <UserPlusIcon /> Link pupil
            </Button>
          </div>
        )}
      </div>
      {guardian.students.length === 0 ? (
        <p className="text-xs text-muted-foreground">No pupils linked.</p>
      ) : (
        <ul className="divide-y rounded-lg border text-sm">
          {guardian.students.map((student) => (
            <li key={student.id} className="flex items-center gap-2 px-3 py-1.5">
              <div className="min-w-0 flex-1">
                {student.full_name}
                <span className="block text-xs text-muted-foreground">
                  {[student.class_name, student.relationship, student.is_primary ? 'Billed' : 'Not billed'].filter(Boolean).join(' · ')}
                </span>
              </div>
              {manage && (
                <ConfirmDialog
                  trigger={
                    <Button variant="ghost" size="icon-sm" aria-label={`Unlink ${student.full_name}`}>
                      <XIcon />
                    </Button>
                  }
                  title={`Unlink ${student.full_name}?`}
                  description={`${guardian.name} is no longer shown as their guardian.${student.is_primary ? ' New invoices will not be addressed to them.' : ''}`}
                  confirmLabel="Unlink"
                  destructive
                  onConfirm={() => unlinkStudent.mutateAsync({ id: guardian.id, studentId: student.id }).then(() => toast.success('Unlinked.'))}
                />
              )}
            </li>
          ))}
        </ul>
      )}
      {open === 'edit' && <GuardianDialog guardian={guardian} onClose={close} />}
      {open === 'merge' && <MergeDialog guardian={guardian} onClose={close} />}
      {open === 'link' && <LinkPupilDialog guardian={guardian} onClose={close} />}
    </Card>
  )
}

const schema = z.object({
  name: z.string().trim().min(1, 'Enter their name').max(160),
  phone: z.string().trim().max(40),
  email: z.union([z.literal(''), z.string().trim().email('Enter a valid email').max(190)]),
})

function GuardianDialog({ guardian, onClose }: { guardian: Guardian | null; onClose: () => void }) {
  const { save } = useGuardianMutations()
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { name: guardian?.name ?? '', phone: guardian?.phone ?? '', email: guardian?.email ?? '' },
  })
  const { errors } = form.formState

  const submit = form.handleSubmit(async (values) => {
    try {
      await save.mutateAsync({ id: guardian?.id, name: values.name, phone: values.phone || null, email: values.email || null })
      toast.success(`${values.name} saved.`)
      onClose()
    } catch (error) {
      showFormError(form, error, ['name', 'phone', 'email'])
    }
  })

  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()} title={guardian ? `Edit ${guardian.name}` : 'New guardian'} busy={save.isPending} onSubmit={() => void submit()}>
      <Field label="Name" htmlFor="g-name" error={errors.name?.message}>
        <Input id="g-name" {...form.register('name')} />
      </Field>
      <Field label="Phone" htmlFor="g-phone" error={errors.phone?.message}>
        <Input id="g-phone" inputMode="tel" {...form.register('phone')} />
      </Field>
      <Field label="Email" htmlFor="g-email" error={errors.email?.message} hint="Needed to email invoices and fee reminders.">
        <Input id="g-email" type="email" {...form.register('email')} />
      </Field>
    </FormDialog>
  )
}

/** Picks the one to keep. Starts from the same phone, which is how duplicates are usually found. */
function MergeDialog({ guardian, onClose }: { guardian: Guardian; onClose: () => void }) {
  const { merge } = useGuardianMutations()
  const [search, setSearch] = useState(guardian.phone ?? guardian.name)
  const [into, setInto] = useState<Guardian | null>(null)
  const [error, setError] = useState<string>()
  const q = useDeferredValue(search.trim())
  const found = useGuardians({ q, page: 1 }, q !== '')
  const others = (found.data?.data ?? []).filter((g) => g.id !== guardian.id)

  async function submit() {
    if (!into) return setError('Choose the guardian to keep.')
    try {
      await merge.mutateAsync({ id: guardian.id, into_id: into.id })
      toast.success(`Merged into ${into.name}.`)
      onClose()
    } catch (e) {
      // Everything but validation is toasted already.
      if (e instanceof ApiError && e.isValidation) setError(e.field('into_id') ?? e.message)
    }
  }

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Merge ${guardian.name}`}
      description="Choose the guardian to keep. Their name, phone and email stay; the pupils and invoices of the other move to them. This cannot be undone."
      submitLabel={into ? `Merge into ${into.name}` : 'Merge'}
      busy={merge.isPending}
      onSubmit={() => void submit()}
    >
      <Field label="Find the guardian to keep" htmlFor="merge-search" error={error}>
        <Input id="merge-search" placeholder="Name or phone" value={search} onChange={(e) => (setSearch(e.target.value), setInto(null))} />
      </Field>
      {q !== '' && (
        <QueryState query={found}>
          {() =>
            others.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nobody else matches. Try part of the name.</p>
            ) : (
              <ul className="max-h-64 divide-y overflow-y-auto rounded-lg border text-sm">
                {others.map((g) => (
                  <li key={g.id}>
                    <button
                      type="button"
                      aria-pressed={into?.id === g.id}
                      className={cn('w-full px-3 py-2 text-left hover:bg-muted', into?.id === g.id && 'bg-muted font-medium')}
                      onClick={() => (setInto(g), setError(undefined))}
                    >
                      {g.name}
                      <span className="block text-xs font-normal text-muted-foreground">
                        {[g.phone, g.students.map((s) => s.full_name).join(', ') || 'no pupils'].filter(Boolean).join(' · ')}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )
          }
        </QueryState>
      )}
    </FormDialog>
  )
}

/**
 * Chosen from a class list rather than the pupils search: a bursar may hold
 * finance permissions without view_students, and /finance/profiles needs only
 * view_finance.
 */
function LinkPupilDialog({ guardian, onClose }: { guardian: Guardian; onClose: () => void }) {
  const { linkStudent } = useGuardianMutations()
  const { current } = useCurrentAcademicYear()
  const classes = useClasses()
  const [classId, setClassId] = useState<number | null>(null)
  const [studentId, setStudentId] = useState<number | null>(null)
  const [relationship, setRelationship] = useState('')
  const [primary, setPrimary] = useState(true)
  const [errors, setErrors] = useState<{ student?: string; relationship?: string }>({})
  const profiles = useFeeProfiles(current?.id ?? null, classId)
  const linked = guardian.students.map((s) => s.id)

  async function submit() {
    if (studentId === null) return setErrors({ student: 'Choose the pupil.' })
    try {
      await linkStudent.mutateAsync({ id: guardian.id, student_id: studentId, relationship: relationship.trim() || null, is_primary: primary })
      toast.success('Pupil linked.')
      onClose()
    } catch (error) {
      if (error instanceof ApiError && error.isValidation) {
        const relationshipError = error.field('relationship')
        setErrors({ relationship: relationshipError, student: error.field('student_id') ?? (relationshipError ? undefined : error.message) })
      } else toast.error(errorMessage(error))
    }
  }

  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()} title={`Link a pupil to ${guardian.name}`} submitLabel="Link" busy={linkStudent.isPending} onSubmit={() => void submit()}>
      <Field label="Class">
        <ClassSelect classes={(classes.data ?? []).filter((c) => c.is_active)} value={classId} onChange={(id) => (setClassId(id), setStudentId(null))} className="w-full" />
      </Field>
      {classId !== null && (
        <Field label="Pupil" error={errors.student}>
          <QueryState query={profiles}>
            {(data) => (
              <ul className="max-h-56 divide-y overflow-y-auto rounded-lg border text-sm">
                {data.map(({ student }) => (
                  <li key={student.id}>
                    <button
                      type="button"
                      aria-pressed={studentId === student.id}
                      disabled={linked.includes(student.id)}
                      className={cn('flex w-full justify-between gap-2 px-3 py-2 text-left hover:bg-muted disabled:opacity-50', studentId === student.id && 'bg-muted font-medium')}
                      onClick={() => (setStudentId(student.id), setErrors({}))}
                    >
                      {student.full_name}
                      <span className="text-xs text-muted-foreground">{linked.includes(student.id) ? 'Linked' : student.assessment_no}</span>
                    </button>
                  </li>
                ))}
                {data.length === 0 && <li className="px-3 py-3 text-center text-xs text-muted-foreground">No pupils in this class this year.</li>}
              </ul>
            )}
          </QueryState>
        </Field>
      )}
      {classId === null && errors.student && (
        <p className="text-xs text-destructive" role="alert">
          {errors.student}
        </p>
      )}
      <Field label="Relationship (optional)" htmlFor="link-relationship" error={errors.relationship}>
        <Input id="link-relationship" placeholder="e.g. Mother" maxLength={40} value={relationship} onChange={(e) => setRelationship(e.target.value)} />
      </Field>
      <label htmlFor="link-primary" className="flex items-start justify-between gap-3 text-sm">
        <span>
          <span className="font-medium">Bill this guardian</span>
          <span className="block text-xs text-muted-foreground">One guardian is billed for each pupil. This replaces whoever is billed now.</span>
        </span>
        <Switch id="link-primary" checked={primary} onCheckedChange={setPrimary} />
      </label>
    </FormDialog>
  )
}
