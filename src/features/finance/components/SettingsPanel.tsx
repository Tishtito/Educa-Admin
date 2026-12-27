import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Loader2Icon, SaveIcon } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/auth/useAuth'
import { Field } from '@/components/data/Field'
import { QueryState } from '@/components/data/QueryState'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { useUnsavedChangesGuard } from '@/hooks/useUnsavedChangesGuard'
import { showFormError } from '@/lib/forms'
import { useFinanceSettings, useSaveFinanceSettings } from '../reportsApi'
import type { FinanceSettings } from '../types'

export function SettingsPanel() {
  const settings = useFinanceSettings()
  return <QueryState query={settings}>{(data) => <SettingsForm settings={data} />}</QueryState>
}

const days = (min: number, max: number) => z.coerce.number({ message: `Enter ${min} to ${max}` }).int(`Enter ${min} to ${max}`).min(min, `Enter ${min} to ${max}`).max(max, `Enter ${min} to ${max}`)

const schema = z.object({
  payment_instructions: z.string().max(2000),
  reminders: z.object({ enabled: z.boolean(), days_before: days(0, 60), every_days_after: days(1, 90) }),
})

function SettingsForm({ settings }: { settings: FinanceSettings }) {
  const { can } = useAuth()
  const manage = can('manage_fee_setup')
  const save = useSaveFinanceSettings()
  const form = useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { ...settings, payment_instructions: settings.payment_instructions ?? '' } })
  const { errors, isDirty } = form.formState
  const enabled = useWatch({ control: form.control, name: 'reminders.enabled' })
  const guard = useUnsavedChangesGuard(isDirty, 'The finance settings have not been saved.')

  const submit = form.handleSubmit(async (values) => {
    try {
      const saved = await save.mutateAsync({ ...values, payment_instructions: values.payment_instructions.trim() || null })
      form.reset({ ...saved, payment_instructions: saved.payment_instructions ?? '' })
      toast.success('Settings saved.')
    } catch (error) {
      showFormError(form, error, ['payment_instructions', 'reminders.enabled', 'reminders.days_before', 'reminders.every_days_after'])
    }
  })

  return (
    <form noValidate className="grid max-w-2xl gap-4" onSubmit={(e) => void submit(e)}>
      {guard}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">How to pay</CardTitle>
          <CardDescription>Printed on invoices and put in balance notices.</CardDescription>
        </CardHeader>
        <CardContent>
          <Field label="Payment instructions" htmlFor="fs-instructions" error={errors.payment_instructions?.message}>
            <Textarea id="fs-instructions" rows={5} maxLength={2000} disabled={!manage} placeholder="e.g. M-Pesa Paybill number, and what to enter as the account" {...form.register('payment_instructions')} />
          </Field>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Automatic reminders</CardTitle>
          <CardDescription>Emails families who owe fees, without anybody pressing a button. Off unless you switch it on.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <label htmlFor="fs-enabled" className="flex items-center justify-between gap-3 text-sm">
            <span>
              <span className="font-medium">Send reminders</span>
              <span className="block text-xs text-muted-foreground">Once saved, guardians with an email are written to when a reminder falls due.</span>
            </span>
            <Switch id="fs-enabled" checked={enabled} disabled={!manage} onCheckedChange={(v) => form.setValue('reminders.enabled', v, { shouldDirty: true })} />
          </label>
          {enabled && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Days before fees are due" htmlFor="fs-before" error={errors.reminders?.days_before?.message} hint="0 is on the day.">
                <Input id="fs-before" type="number" inputMode="numeric" min={0} max={60} disabled={!manage} {...form.register('reminders.days_before')} />
              </Field>
              <Field label="Then every so many days while overdue" htmlFor="fs-after" error={errors.reminders?.every_days_after?.message}>
                <Input id="fs-after" type="number" inputMode="numeric" min={1} max={90} disabled={!manage} {...form.register('reminders.every_days_after')} />
              </Field>
            </div>
          )}
        </CardContent>
      </Card>
      {manage && (
        <Button type="submit" className="justify-self-start" disabled={!isDirty || save.isPending}>
          {save.isPending ? <Loader2Icon className="animate-spin" /> : <SaveIcon />} Save
        </Button>
      )}
    </form>
  )
}
