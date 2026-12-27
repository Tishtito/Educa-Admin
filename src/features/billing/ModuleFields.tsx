import { ConfirmDialog } from '@/components/data/ConfirmDialog'
import { Field } from '@/components/data/Field'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import type { SubscriptionState } from '@/lib/api/types'
import { formatKes } from '@/lib/format'
import { moduleNames, type Module } from '@/lib/modules'
import { addOnPrice, priceSummary, settingError, typedPrice, type ModuleSetting } from './addOns'

const about: Record<Module, string> = { finance: 'School fees: fee structures, invoices, payments and arrears.' }

/** The switch and price of one add-on, for the new school, edit school and subscription dialogs. */
export function ModuleFields({
  module,
  value,
  onChange,
  error,
  idPrefix,
}: {
  module: Module
  value: ModuleSetting
  onChange: (next: ModuleSetting) => void
  error?: string
  idPrefix: string
}) {
  const id = `${idPrefix}-${module}`

  return (
    <div className="grid gap-3 rounded-lg border p-3">
      <label htmlFor={id} className="flex items-start justify-between gap-3 text-sm">
        <span>
          <span className="font-medium">{moduleNames[module]}</span>
          <span className="block text-xs text-muted-foreground">{about[module]}</span>
        </span>
        <Switch id={id} checked={value.enabled} onCheckedChange={(enabled) => onChange({ ...value, enabled })} />
      </label>
      {value.enabled && (
        <Field label={`${moduleNames[module]} price per cycle (KES)`} htmlFor={`${id}-price`} error={settingError(value) ?? error} hint="Added to the base price. Leave empty to include it at no charge.">
          <Input id={`${id}-price`} inputMode="decimal" className="sm:max-w-48" value={value.price} onChange={(e) => onChange({ ...value, price: typedPrice(e.target.value) })} />
        </Field>
      )}
    </div>
  )
}

/** Asked before an add-on is taken away from a school. */
export function RemoveModuleDialog({
  module,
  schoolName,
  open,
  onOpenChange,
  onConfirm,
}: {
  module: Module
  schoolName: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => Promise<unknown>
}) {
  const name = moduleNames[module]
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Remove ${name} from ${schoolName}?`}
      description={
        <>
          <p>Everyone at the school loses access to {name} at once.</p>
          <p>Nothing is deleted: adding it back restores everything. The price changes from the next renewal.</p>
        </>
      }
      confirmLabel={`Remove ${name}`}
      destructive
      onConfirm={onConfirm}
    />
  )
}

/** Base price, add-ons and the total a school pays per cycle. */
export function PriceBreakdown({ subscription }: { subscription: Pick<SubscriptionState, 'price_kes' | 'cycle_price_kes' | 'modules'> }) {
  const { base, addOns, total } = priceSummary(subscription)

  return (
    <dl className="grid gap-1.5 rounded-lg border bg-muted/40 p-3 text-sm" aria-label="Price per cycle">
      <Row label="Base price" value={base ? formatKes(base) : 'Not set yet'} />
      {addOns.map((addOn) => (
        <Row key={addOn.module} label={addOn.name} value={addOnPrice(addOn.price)} />
      ))}
      <div className="border-t pt-1.5 font-medium">
        <Row label="Total per cycle" value={total ? formatKes(total) : 'Not set yet'} />
      </div>
    </dl>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  )
}
