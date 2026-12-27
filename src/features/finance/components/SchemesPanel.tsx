import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AwardIcon, ListPlusIcon, PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react'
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { showFormError } from '@/lib/forms'
import { cn } from '@/lib/utils'
import { fundingLabel } from '../labels'
import { useSchemeMutations, useSchemes } from '../ledgerApi'
import type { Scheme } from '../types'
import { ChoiceSelect } from './FilterSelect'

export function SchemesPanel() {
  const { can } = useAuth()
  const manage = can('manage_fee_awards')
  const schemes = useSchemes()
  const { addStarter, remove } = useSchemeMutations()
  const [editing, setEditing] = useState<Scheme | 'new' | null>(null)

  const buttons = manage && (
    <div className="flex flex-wrap justify-end gap-2">
      <Button
        variant="outline"
        disabled={addStarter.isPending}
        onClick={() =>
          addStarter.mutate(undefined, {
            onSuccess: ({ added }) => toast.success(added === 0 ? 'You already have every suggested scheme.' : `${added} ${added === 1 ? 'scheme' : 'schemes'} added. Rename or delete any you do not use.`),
          })
        }
      >
        <ListPlusIcon /> Add starter list
      </Button>
      <Button onClick={() => setEditing('new')}>
        <PlusIcon /> New scheme
      </Button>
    </div>
  )

  return (
    <>
      <QueryState query={schemes}>
        {(data) =>
          data.length === 0 ? (
            <EmptyState
              icon={<AwardIcon />}
              title="No schemes yet"
              description="Nothing is set up for you. Add the scholarships, bursaries and concessions your school gives, or start from a list of common ones and change it."
              action={buttons || undefined}
            />
          ) : (
            <div className="grid gap-4">
              {buttons}
              <Card className="overflow-x-auto p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Scheme</TableHead>
                      <TableHead>Who pays</TableHead>
                      {manage && <TableHead className="w-20" />}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.map((s) => (
                      <TableRow key={s.id} className={cn(!s.is_active && 'text-muted-foreground')}>
                        <TableCell className="whitespace-normal">
                          <span className="font-medium">{s.name}</span> {!s.is_active && <Badge variant="outline">Not in use</Badge>}
                          {s.description && <div className="text-xs text-muted-foreground">{s.description}</div>}
                        </TableCell>
                        <TableCell>{fundingLabel[s.funding]}</TableCell>
                        {manage && (
                          <TableCell className="text-right whitespace-nowrap">
                            <Button variant="ghost" size="icon-sm" aria-label={`Edit ${s.name}`} onClick={() => setEditing(s)}>
                              <PencilIcon />
                            </Button>
                            {!s.in_use && (
                              <ConfirmDialog
                                trigger={
                                  <Button variant="ghost" size="icon-sm" aria-label={`Delete ${s.name}`}>
                                    <Trash2Icon />
                                  </Button>
                                }
                                title={`Delete ${s.name}?`}
                                description="No pupil has an award from it."
                                confirmLabel="Delete"
                                destructive
                                onConfirm={() => remove.mutateAsync(s.id).then(() => toast.success(`${s.name} deleted.`))}
                              />
                            )}
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>
            </div>
          )
        }
      </QueryState>
      {editing && <SchemeDialog scheme={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </>
  )
}

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(160),
  description: z.string().trim().max(500),
  funding: z.enum(['school', 'sponsor']),
  is_active: z.boolean(),
})

function SchemeDialog({ scheme, onClose }: { scheme: Scheme | null; onClose: () => void }) {
  const { save } = useSchemeMutations()
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { name: scheme?.name ?? '', description: scheme?.description ?? '', funding: scheme?.funding ?? 'school', is_active: scheme?.is_active ?? true },
  })
  const { errors } = form.formState
  const [funding, isActive] = useWatch({ control: form.control, name: ['funding', 'is_active'] })

  const submit = form.handleSubmit(async (values) => {
    try {
      await save.mutateAsync({ id: scheme?.id, ...values, description: values.description || null })
      toast.success(`${values.name} saved.`)
      onClose()
    } catch (error) {
      showFormError(form, error, ['name', 'description', 'funding'])
    }
  })

  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()} title={scheme ? `Edit ${scheme.name}` : 'New scheme'} busy={save.isPending} onSubmit={() => void submit()}>
      <Field label="Name" htmlFor="scheme-name" error={errors.name?.message}>
        <Input id="scheme-name" {...form.register('name')} />
      </Field>
      <Field label="Description (optional)" htmlFor="scheme-description" error={errors.description?.message}>
        <Input id="scheme-description" {...form.register('description')} />
      </Field>
      <Field
        label="Who pays"
        htmlFor="scheme-funding"
        error={errors.funding?.message}
        hint={scheme?.in_use ? 'It has awards, so this cannot change.' : funding === 'school' ? 'The school gives the money up.' : 'The amount moves from the family to the sponsor, who then owes it.'}
      >
        {scheme?.in_use ? (
          <Input id="scheme-funding" value={fundingLabel[scheme.funding]} disabled />
        ) : (
          <ChoiceSelect id="scheme-funding" options={fundingLabel} value={funding} onChange={(v) => form.setValue('funding', v)} />
        )}
      </Field>
      {scheme && (
        <label htmlFor="scheme-active" className="flex items-center justify-between gap-2 text-sm">
          <span>
            In use
            <span className="block text-xs text-muted-foreground">Switched off, no new awards can be made from it.</span>
          </span>
          <Switch id="scheme-active" checked={isActive} onCheckedChange={(v) => form.setValue('is_active', v)} />
        </label>
      )}
    </FormDialog>
  )
}
