import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { Field } from '@/components/data/Field'
import { FormDialog } from '@/components/data/FormDialog'
import { ErrorPanel } from '@/components/data/QueryState'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { moduleSetting, settingChanged, settingError, settingPrice, type ModuleSetting } from '@/features/billing/addOns'
import { usePlatformBillingMutations, useSchoolSubscription } from '@/features/billing/api'
import { ModuleFields, RemoveModuleDialog } from '@/features/billing/ModuleFields'
import { ApiError } from '@/lib/api/errors'
import type { PlatformSchool } from '@/lib/api/types'
import { showFormError } from '@/lib/forms'
import { usePlatformSchoolMutations } from '../api'

const schema = z.object({
  name: z.string().trim().min(3, 'Enter the school’s name').max(190),
  short_name: z.string().trim().max(60),
  county: z.string().trim().max(80),
  phone: z.string().trim().max(40),
  email: z.union([z.literal(''), z.string().trim().email('Enter a valid email').max(190)]),
  /** Only asked for, and only sent, when the add-on changes. */
  reason: z.string().trim().max(500),
})

type Values = z.infer<typeof schema>

/** Superadmin only: a school's details and its add-ons. The school code never changes. */
export function EditSchoolDialog({ school, onClose }: { school: PlatformSchool; onClose: () => void }) {
  const { edit } = usePlatformSchoolMutations()
  const { setModule } = usePlatformBillingMutations()
  // The schools list says which add-ons a school has, not their price.
  const subscription = useSchoolSubscription(school.uuid)
  const [edited, setEdited] = useState<ModuleSetting | null>(null)
  const [priceError, setPriceError] = useState<string>()
  const [removing, setRemoving] = useState<Values | null>(null)
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: school.name,
      short_name: school.short_name ?? '',
      county: school.county ?? '',
      phone: school.phone ?? '',
      email: school.email ?? '',
      reason: '',
    },
  })
  const { errors } = form.formState

  const current = subscription.data ? moduleSetting(subscription.data.subscription, 'finance') : null
  const finance = edited ?? current
  const moduleChanged = current !== null && finance !== null && settingChanged(current, finance)

  function submit(values: Values) {
    // Said beside the field.
    if (finance && settingError(finance)) return
    if (moduleChanged && values.reason.length < 3) {
      form.setError('reason', { message: 'Say why, for the record.' })
      return
    }
    if (moduleChanged && !finance.enabled) setRemoving(values)
    else void save(values)
  }

  async function save({ reason, ...values }: Values) {
    setPriceError(undefined)
    try {
      await edit.mutateAsync({
        uuid: school.uuid,
        name: values.name,
        short_name: values.short_name || null,
        county: values.county || null,
        phone: values.phone || null,
        email: values.email || null,
      })
      if (moduleChanged) {
        await setModule.mutateAsync({ uuid: school.uuid, module: 'finance', enabled: finance.enabled, price_kes: settingPrice(finance), reason })
      }
      toast.success(`${values.name} saved.`)
      onClose()
    } catch (error) {
      if (error instanceof ApiError) setPriceError(error.field('price_kes'))
      if (!(error instanceof ApiError && error.field('price_kes'))) showFormError(form, error, ['name', 'short_name', 'county', 'phone', 'email', 'reason'])
    }
  }

  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()} title={`Edit ${school.name}`} description={`School code: ${school.slug}`} busy={edit.isPending || setModule.isPending} onSubmit={form.handleSubmit(submit)}>
      <Field label="School name" htmlFor="es-name" error={errors.name?.message}>
        <Input id="es-name" {...form.register('name')} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Short name" htmlFor="es-short" error={errors.short_name?.message}>
          <Input id="es-short" {...form.register('short_name')} />
        </Field>
        <Field label="County" htmlFor="es-county" error={errors.county?.message}>
          <Input id="es-county" {...form.register('county')} />
        </Field>
        <Field label="Phone" htmlFor="es-phone" error={errors.phone?.message}>
          <Input id="es-phone" inputMode="tel" {...form.register('phone')} />
        </Field>
        <Field label="Email" htmlFor="es-email" error={errors.email?.message}>
          <Input id="es-email" type="email" {...form.register('email')} />
        </Field>
      </div>
      {subscription.isError ? (
        <ErrorPanel error={subscription.error} onRetry={() => void subscription.refetch()} />
      ) : finance === null ? (
        <Skeleton className="h-16" />
      ) : (
        <ModuleFields module="finance" value={finance} onChange={setEdited} error={priceError} idPrefix="es" />
      )}
      {moduleChanged && (
        <Field label="Reason" htmlFor="es-reason" error={errors.reason?.message} hint="Why Finance or its price changes. Kept in the subscription history. The price changes from the next renewal.">
          <Input id="es-reason" {...form.register('reason')} />
        </Field>
      )}
      <RemoveModuleDialog
        module="finance"
        schoolName={school.name}
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        onConfirm={async () => {
          if (removing) await save(removing)
        }}
      />
    </FormDialog>
  )
}
