import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { PencilIcon, PlusIcon, Trash2Icon, UsersIcon } from 'lucide-react'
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
import { useStudentCategories, useStudentCategoryMutations } from '../api'
import type { StudentCategory } from '../types'

export function PupilCategoriesPanel() {
  const { can } = useAuth()
  const manage = can('manage_fee_setup')
  const categories = useStudentCategories()
  const { remove } = useStudentCategoryMutations()
  const [editing, setEditing] = useState<StudentCategory | 'new' | null>(null)

  const add = manage && (
    <Button onClick={() => setEditing('new')}>
      <PlusIcon /> New category
    </Button>
  )

  return (
    <>
      <QueryState query={categories}>
        {(data) =>
          data.length === 0 ? (
            <EmptyState
              icon={<UsersIcon />}
              title="No pupil categories"
              description="Only needed when some pupils pay differently for a reason other than class or boarding, such as staff children. Day and boarding are already there."
              action={add || undefined}
            />
          ) : (
            <div className="grid gap-4">
              {add && <div className="flex justify-end">{add}</div>}
              <Card className="overflow-x-auto p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Category</TableHead>
                      {manage && <TableHead className="w-20" />}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.map((c) => (
                      <TableRow key={c.id} className={cn(!c.is_active && 'text-muted-foreground')}>
                        <TableCell className="whitespace-normal">
                          <span className="font-medium">{c.name}</span> {!c.is_active && <Badge variant="outline">Not in use</Badge>}
                          {c.description && <div className="text-xs text-muted-foreground">{c.description}</div>}
                        </TableCell>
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
                                description="No pupil or fee structure uses it."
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
      {editing && <CategoryDialog category={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </>
  )
}

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(120),
  description: z.string().trim().max(500),
  is_active: z.boolean(),
})

function CategoryDialog({ category, onClose }: { category: StudentCategory | null; onClose: () => void }) {
  const { save } = useStudentCategoryMutations()
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { name: category?.name ?? '', description: category?.description ?? '', is_active: category?.is_active ?? true },
  })
  const { errors } = form.formState
  const isActive = useWatch({ control: form.control, name: 'is_active' })

  const submit = form.handleSubmit(async (values) => {
    try {
      await save.mutateAsync({ id: category?.id, name: values.name, description: values.description || null, is_active: values.is_active })
      toast.success(`${values.name} saved.`)
      onClose()
    } catch (error) {
      showFormError(form, error, ['name', 'description', 'is_active'])
    }
  })

  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()} title={category ? `Edit ${category.name}` : 'New pupil category'} busy={save.isPending} onSubmit={() => void submit()}>
      <Field label="Name" htmlFor="pc-name" error={errors.name?.message}>
        <Input id="pc-name" placeholder="e.g. Staff children" {...form.register('name')} />
      </Field>
      <Field label="Description (optional)" htmlFor="pc-description" error={errors.description?.message}>
        <Input id="pc-description" {...form.register('description')} />
      </Field>
      {category && (
        <label htmlFor="pc-active" className="flex items-center justify-between gap-2 text-sm">
          <span>
            In use
            <span className="block text-xs text-muted-foreground">Switched off, it can no longer be given to pupils or used in structures.</span>
          </span>
          <Switch id="pc-active" checked={isActive} onCheckedChange={(v) => form.setValue('is_active', v)} />
        </label>
      )}
    </FormDialog>
  )
}
