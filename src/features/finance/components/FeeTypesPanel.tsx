import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ListPlusIcon, PencilIcon, PlusIcon, TagsIcon, Trash2Icon } from 'lucide-react'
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { showFormError } from '@/lib/forms'
import { cn } from '@/lib/utils'
import { useFeeCategories, useFeeCategoryMutations } from '../api'
import { feeKindLabel } from '../labels'
import type { FeeCategory, FeeKind } from '../types'

export function FeeTypesPanel() {
  const { can } = useAuth()
  const manage = can('manage_fee_setup')
  const categories = useFeeCategories()
  const { addStarter, remove } = useFeeCategoryMutations()
  const [editing, setEditing] = useState<FeeCategory | 'new' | null>(null)

  const starter = (
    <Button
      variant="outline"
      disabled={addStarter.isPending}
      onClick={() =>
        addStarter.mutate(undefined, {
          onSuccess: ({ added }) => toast.success(added === 0 ? 'You already have every suggested fee type.' : `${added} fee ${added === 1 ? 'type' : 'types'} added. Rename or delete any you do not use.`),
        })
      }
    >
      <ListPlusIcon /> Add starter list
    </Button>
  )
  const add = (
    <Button onClick={() => setEditing('new')}>
      <PlusIcon /> New fee type
    </Button>
  )

  return (
    <>
      <QueryState query={categories}>
        {(data) =>
          data.length === 0 ? (
            <EmptyState
              icon={<TagsIcon />}
              title="No fee types yet"
              description="Nothing is set up for you: a school charges only what it adds here, such as tuition, lunch or transport. Add your own, or start from a list of common ones and change it."
              action={
                manage && (
                  <div className="flex flex-wrap justify-center gap-2">
                    {starter}
                    {add}
                  </div>
                )
              }
            />
          ) : (
            <div className="grid gap-4">
              {manage && (
                <div className="flex flex-wrap justify-end gap-2">
                  {starter}
                  {add}
                </div>
              )}
              <Card className="overflow-x-auto p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fee type</TableHead>
                      <TableHead className="hidden sm:table-cell">Kind</TableHead>
                      <TableHead className="hidden text-right sm:table-cell">Order</TableHead>
                      {manage && <TableHead className="w-20" />}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.map((c) => (
                      <TableRow key={c.id} className={cn(!c.is_active && 'text-muted-foreground')}>
                        <TableCell className="whitespace-normal">
                          <span className="font-medium">{c.name}</span> {!c.is_active && <Badge variant="outline">Not in use</Badge>}
                          {c.description && <div className="text-xs text-muted-foreground">{c.description}</div>}
                          {c.kind === 'refundable_deposit' && <div className="text-xs text-muted-foreground sm:hidden">{feeKindLabel[c.kind]}</div>}
                        </TableCell>
                        <TableCell className="hidden sm:table-cell">{feeKindLabel[c.kind]}</TableCell>
                        <TableCell className="hidden text-right tabular-nums sm:table-cell">{c.sort_order}</TableCell>
                        {manage && (
                          <TableCell className="text-right whitespace-nowrap">
                            <Button variant="ghost" size="icon-sm" aria-label={`Edit ${c.name}`} onClick={() => setEditing(c)}>
                              <PencilIcon />
                            </Button>
                            {/* One in use can only be switched off, under Edit. */}
                            {!c.in_use && (
                              <ConfirmDialog
                                trigger={
                                  <Button variant="ghost" size="icon-sm" aria-label={`Delete ${c.name}`}>
                                    <Trash2Icon />
                                  </Button>
                                }
                                title={`Delete ${c.name}?`}
                                description="Nothing uses it."
                                confirmLabel="Delete"
                                destructive
                                onConfirm={() => remove.mutateAsync(c.id).then(() => toast.success(`${c.name} deleted.`))}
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
      {editing && <FeeTypeDialog category={editing === 'new' ? null : editing} nextOrder={Math.max(0, ...(categories.data ?? []).map((c) => c.sort_order)) + 1} onClose={() => setEditing(null)} />}
    </>
  )
}

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(120),
  description: z.string().trim().max(500),
  kind: z.enum(['income', 'refundable_deposit']),
  sort_order: z.string().regex(/^\d{1,4}$/, 'Enter a number'),
  is_active: z.boolean(),
})

function FeeTypeDialog({ category, nextOrder, onClose }: { category: FeeCategory | null; nextOrder: number; onClose: () => void }) {
  const { save } = useFeeCategoryMutations()
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: category?.name ?? '',
      description: category?.description ?? '',
      kind: category?.kind ?? 'income',
      sort_order: String(category?.sort_order ?? nextOrder),
      is_active: category?.is_active ?? true,
    },
  })
  const { errors } = form.formState
  const [kind, isActive] = useWatch({ control: form.control, name: ['kind', 'is_active'] })

  const submit = form.handleSubmit(async (values) => {
    try {
      await save.mutateAsync({
        id: category?.id,
        name: values.name,
        description: values.description || null,
        kind: values.kind,
        sort_order: Number(values.sort_order),
        is_active: values.is_active,
      })
      toast.success(`${values.name} saved.`)
      onClose()
    } catch (error) {
      showFormError(form, error, ['name', 'description', 'kind', 'sort_order', 'is_active'])
    }
  })

  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()} title={category ? `Edit ${category.name}` : 'New fee type'} busy={save.isPending} onSubmit={() => void submit()}>
      <Field label="Name" htmlFor="ft-name" error={errors.name?.message}>
        <Input id="ft-name" placeholder="e.g. Tuition" {...form.register('name')} />
      </Field>
      <Field label="Description (optional)" htmlFor="ft-description" error={errors.description?.message}>
        <Input id="ft-description" {...form.register('description')} />
      </Field>
      <Field
        label="Kind"
        htmlFor="ft-kind"
        error={errors.kind?.message}
        hint={
          kind === 'refundable_deposit'
            ? 'Held for the family and given back, such as caution money. Never counted as income. Cannot change once billed.'
            : 'Money the school earns. Cannot change once billed.'
        }
      >
        <Select value={kind} onValueChange={(v) => form.setValue('kind', v as FeeKind)}>
          <SelectTrigger id="ft-kind" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(feeKindLabel) as FeeKind[]).map((k) => (
              <SelectItem key={k} value={k}>
                {feeKindLabel[k]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field label="Order" htmlFor="ft-order" error={errors.sort_order?.message} hint="Lowest first on invoices. When two charges are due the same day, payments cover the lower number first.">
        <Input id="ft-order" inputMode="numeric" className="max-w-32" {...form.register('sort_order')} />
      </Field>
      {category && (
        <label htmlFor="ft-active" className="flex items-center justify-between gap-2 text-sm">
          <span>
            In use
            <span className="block text-xs text-muted-foreground">Switched off, it can no longer be added to structures. Past invoices keep it.</span>
          </span>
          <Switch id="ft-active" checked={isActive} onCheckedChange={(v) => form.setValue('is_active', v)} />
        </label>
      )}
    </FormDialog>
  )
}
