/**
 * Optional add-ons a school may have (Educa_Lara docs/billing.md, "Add-ons").
 * Typed like the permissions, so a misspelt module is a compile error. The API
 * enforces them (403 module_required); this only decides what to show.
 */
export type Module = 'finance'

export const moduleNames: Record<Module, string> = { finance: 'Finance' }

/** A module's name, also for one newer than this copy of the app. */
export const moduleName = (module: string): string => (moduleNames as Record<string, string>)[module] ?? module

/** No school, or a school we know no modules for, has none. */
export function hasModule(school: { modules?: string[] } | null | undefined, module: Module): boolean {
  return school?.modules?.includes(module) ?? false
}
