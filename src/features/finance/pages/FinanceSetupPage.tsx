import type { ComponentType } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { PageHeader } from '@/components/data/PageHeader'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { FeeTypesPanel } from '../components/FeeTypesPanel'
import { GuardiansPanel } from '../components/GuardiansPanel'
import { OptionalItemsPanel } from '../components/OptionalItemsPanel'
import { PupilCategoriesPanel } from '../components/PupilCategoriesPanel'
import { PupilsPanel } from '../components/PupilsPanel'
import { SettingsPanel } from '../components/SettingsPanel'

/** Add a tab by adding a line. Its value is the last part of the address. */
const tabs: { value: string; label: string; panel: ComponentType }[] = [
  { value: 'fee-types', label: 'Fee types', panel: FeeTypesPanel },
  { value: 'pupil-categories', label: 'Pupil categories', panel: PupilCategoriesPanel },
  { value: 'pupils', label: 'Pupils', panel: PupilsPanel },
  { value: 'optional-items', label: 'Optional items', panel: OptionalItemsPanel },
  { value: 'guardians', label: 'Guardians', panel: GuardiansPanel },
  { value: 'settings', label: 'Settings', panel: SettingsPanel },
]

/**
 * What fees are built from. The tab is in the path, not the query, so leaving
 * one with unsaved changes asks first (useUnsavedChangesGuard compares paths).
 */
export function FinanceSetupPage() {
  const { tab } = useParams()
  const navigate = useNavigate()
  const { search } = useLocation()
  const active = tabs.find((t) => t.value === tab) ?? tabs[0]
  const Panel = active.panel

  return (
    <>
      <PageHeader title="Finance set-up" description="The fee types you charge, which pupils board or belong to a category, who takes optional items, who is billed, and how to pay." />
      <Tabs value={active.value} onValueChange={(value) => navigate({ pathname: `/finance/setup/${value}`, search })} className="mb-4">
        <TabsList className="max-w-full flex-wrap justify-start group-data-horizontal/tabs:h-auto">
          {tabs.map((t) => (
            <TabsTrigger key={t.value} value={t.value} className="h-7 flex-none">
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <Panel />
    </>
  )
}
