import type { ComponentType } from 'react'
import { useNavigate, useParams } from 'react-router'
import { PageHeader } from '@/components/data/PageHeader'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { AwardsPanel } from '../components/AwardsPanel'
import { SchemesPanel } from '../components/SchemesPanel'
import { SponsorsPanel } from '../components/SponsorsPanel'

const tabs: { value: string; label: string; panel: ComponentType }[] = [
  { value: 'awards', label: 'Awards', panel: AwardsPanel },
  { value: 'schemes', label: 'Schemes', panel: SchemesPanel },
  { value: 'sponsors', label: 'Sponsors', panel: SponsorsPanel },
]

export function ScholarshipsPage() {
  const { tab } = useParams()
  const navigate = useNavigate()
  const active = tabs.find((t) => t.value === tab) ?? tabs[0]
  const Panel = active.panel

  return (
    <>
      <PageHeader title="Scholarships" description="Scholarships, bursaries and concessions: which pupils have them, and who pays." />
      <Tabs value={active.value} onValueChange={(value) => navigate(`/finance/scholarships/${value}`)} className="mb-4">
        <TabsList>
          {tabs.map((t) => (
            <TabsTrigger key={t.value} value={t.value}>
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <Panel />
    </>
  )
}
