import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { Field } from '@/components/data/Field'
import { FormDialog } from '@/components/data/FormDialog'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { showFormError } from '@/lib/forms'
import { useSponsorMutations } from '../ledgerApi'
import type { Sponsor } from '../types'

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(160),
  contact_name: z.string().trim().max(160),
  phone: z.string().trim().max(40),
  email: z.union([z.literal(''), z.string().trim().email('Enter a valid email').max(190)]),
  is_active: z.boolean(),
})

export function SponsorDialog({ sponsor, onClose }: { sponsor: Sponsor | null; onClose: () => void }) {
  const { save } = useSponsorMutations()
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { name: sponsor?.name ?? '', contact_name: sponsor?.contact_name ?? '', phone: sponsor?.phone ?? '', email: sponsor?.email ?? '', is_active: sponsor?.is_active ?? true },
  })
  const { errors } = form.formState
  const isActive = useWatch({ control: form.control, name: 'is_active' })

  const submit = form.handleSubmit(async (values) => {
    try {
      await save.mutateAsync({ id: sponsor?.id, name: values.name, contact_name: values.contact_name || null, phone: values.phone || null, email: values.email || null, is_active: values.is_active })
      toast.success(`${values.name} saved.`)
      onClose()
    } catch (error) {
      showFormError(form, error, ['name', 'contact_name', 'phone', 'email'])
    }
  })

  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()} title={sponsor ? `Edit ${sponsor.name}` : 'New sponsor'} busy={save.isPending} onSubmit={() => void submit()}>
      <Field label="Name" htmlFor="sponsor-name" error={errors.name?.message}>
        <Input id="sponsor-name" placeholder="e.g. a county, a company or a foundation" {...form.register('name')} />
      </Field>
      <Field label="Contact person (optional)" htmlFor="sponsor-contact" error={errors.contact_name?.message}>
        <Input id="sponsor-contact" {...form.register('contact_name')} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Phone (optional)" htmlFor="sponsor-phone" error={errors.phone?.message}>
          <Input id="sponsor-phone" inputMode="tel" {...form.register('phone')} />
        </Field>
        <Field label="Email (optional)" htmlFor="sponsor-email" error={errors.email?.message}>
          <Input id="sponsor-email" type="email" {...form.register('email')} />
        </Field>
      </div>
      {sponsor && (
        <label htmlFor="sponsor-active" className="flex items-center justify-between gap-2 text-sm">
          <span>
            In use
            <span className="block text-xs text-muted-foreground">Switched off, no new awards can name them.</span>
          </span>
          <Switch id="sponsor-active" checked={isActive} onCheckedChange={(v) => form.setValue('is_active', v)} />
        </label>
      )}
    </FormDialog>
  )
}
