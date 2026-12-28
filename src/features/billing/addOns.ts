import type { SubscriptionState } from '@/lib/api/types'
import { formatKes } from '@/lib/format'
import { moduleName, type Module } from '@/lib/modules'

/** What one cycle is made of. Total is null until the base price is agreed, whatever the add-ons cost. */
export interface PriceSummary {
  base: number | null
  addOns: { module: string; name: string; price: number | null }[]
  total: number | null
}

export function priceSummary(subscription: Pick<SubscriptionState, 'price_kes' | 'cycle_price_kes' | 'modules'>): PriceSummary {
  return {
    base: subscription.price_kes,
    addOns: (subscription.modules ?? []).map((m) => ({ module: m.module, name: m.name, price: m.price_kes })),
    // An API older than add-ons sends no cycle price: the base is all there is.
    total: subscription.cycle_price_kes === undefined ? subscription.price_kes : subscription.cycle_price_kes,
  }
}

/** A null price means the add-on is included at no charge. */
export const addOnPrice = (price: number | null) => (price === null ? 'Included' : formatKes(price))

/** Keeps what was typed readable. The point and the minus stay, to be refused: dropping them would turn 1500.50 into 150050, and -5 into 5. */
export const typedPrice = (text: string) => text.replace(/[^\d.,-]/g, '')

/** Subscriptions are priced in whole shillings. Null when empty or not a whole number. */
export function wholeShillings(text: string): number | null {
  const clean = text.replace(/,/g, '')
  return /^\d+$/.test(clean) ? Number(clean) : null
}

/** What is wrong with a typed price; empty is allowed, and means what the field's hint says. */
export function priceError(text: string, whenZero: string): string | undefined {
  if (text === '') return undefined
  const price = wholeShillings(text)
  if (price === null) return 'Enter whole shillings, for example 1500.'
  return price === 0 ? whenZero : undefined
}

/** An add-on as the forms hold it: the price as typed. */
export interface ModuleSetting {
  enabled: boolean
  price: string
}

export const NO_MODULE: ModuleSetting = { enabled: false, price: '' }

export function moduleSetting(subscription: Pick<SubscriptionState, 'modules'>, module: Module): ModuleSetting {
  const found = subscription.modules?.find((m) => m.module === module)
  return found ? { enabled: true, price: found.price_kes?.toString() ?? '' } : NO_MODULE
}

export const settingPrice = ({ enabled, price }: ModuleSetting): number | null => (enabled ? wholeShillings(price) : null)

export const settingError = ({ enabled, price }: ModuleSetting) => (enabled ? priceError(price, 'Leave empty for free.') : undefined)

/** Whether saving would change anything. The price of an add-on that is off does not count. */
export function settingChanged(before: ModuleSetting, after: ModuleSetting): boolean {
  return before.enabled !== after.enabled || settingPrice(before) !== settingPrice(after) || settingError(after) !== undefined
}

/** What a cycle would cost with this setting; null while there is no base price. */
export function priceWith(subscription: Pick<SubscriptionState, 'price_kes' | 'modules'>, module: Module, setting: ModuleSetting): number | null {
  if (!subscription.price_kes) return null
  const others = (subscription.modules ?? []).filter((m) => m.module !== module).reduce((sum, m) => sum + (m.price_kes ?? 0), 0)
  return subscription.price_kes + others + (settingPrice(setting) ?? 0)
}

/** A 'modules' history entry in words. */
export function describeModuleChange(before: Record<string, unknown> | null, after: Record<string, unknown> | null): string {
  const name = moduleName(String(after?.module ?? before?.module ?? 'Add-on'))
  const price = (side: Record<string, unknown> | null) => addOnPrice((side?.module_price_kes as number | null | undefined) ?? null)

  if (!after?.enabled) return `${name} removed`
  if (!before?.enabled) return `${name} added: ${price(after)}`
  return `${name} price: ${price(before)} → ${price(after)}`
}
