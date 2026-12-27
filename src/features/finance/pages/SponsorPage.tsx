import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/auth/useAuth'
import { ConfirmDialog } from '@/components/data/ConfirmDialog'
import { PageHeader } from '@/components/data/PageHeader'
import { EmptyState, QueryState } from '@/components/data/QueryState'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDate, formatKes } from '@/lib/format'
import { BackLink } from '../components/BackLink'
import { Figure, FigureGrid } from '../components/Figure'
import { HeldMoneyCard } from '../components/HeldMoneyCard'
import { PupilLink } from '../components/PupilLink'
import { SponsorDialog } from '../components/SponsorDialog'
import { useSponsor, useSponsorMutations } from '../ledgerApi'
import { formatCents, toCents } from '../money'
import type { SponsorDetail } from '../types'

export function SponsorPage() {
  const sponsor = useSponsor(Number(useParams().sponsorId))
  return (
    <>
      <BackLink to="/finance/scholarships/sponsors">Sponsors</BackLink>
      <QueryState query={sponsor}>{(data) => <SponsorView sponsor={data} />}</QueryState>
    </>
  )
}

function SponsorView({ sponsor }: { sponsor: SponsorDetail }) {
  const { can } = useAuth()
  const navigate = useNavigate()
  const { remove } = useSponsorMutations()
  const [editing, setEditing] = useState(false)
  const manage = can('manage_fee_awards')

  return (
    <>
      <PageHeader
        title={sponsor.name}
        description={[sponsor.contact_name, sponsor.phone, sponsor.email].filter(Boolean).join(' · ') || undefined}
        actions={
          <>
            {manage && !sponsor.in_use && (
              <ConfirmDialog
                trigger={
                  <Button variant="outline">
                    <Trash2Icon /> Delete
                  </Button>
                }
                title={`Delete ${sponsor.name}?`}
                description="They have no awards and no payments."
                confirmLabel="Delete"
                destructive
                onConfirm={async () => {
                  await remove.mutateAsync(sponsor.id)
                  toast.success(`${sponsor.name} deleted.`)
                  navigate('/finance/scholarships/sponsors', { replace: true })
                }}
              />
            )}
            {manage && (
              <Button variant="outline" onClick={() => setEditing(true)}>
                <PencilIcon /> Edit
              </Button>
            )}
            {can('record_fee_payments') && (
              <Button asChild>
                <Link to={`/finance/payments/new?sponsor=${sponsor.id}`}>
                  <PlusIcon /> Record a payment
                </Link>
              </Button>
            )}
          </>
        }
      />
      <div className="mb-4">
        <FigureGrid>
          <Figure label="Taken on" value={sponsor.owed} />
          <Figure label="Paid" value={sponsor.paid} />
          <Figure label="Still owes" value={sponsor.balance} strong />
          <Figure label="Held, paid ahead" value={sponsor.held} />
        </FigureGrid>
      </div>
      <HeldMoneyCard sponsor={sponsor} />
      {sponsor.applications.length === 0 ? (
        <EmptyState title="Nothing taken on yet" description="Fees move to the sponsor when an award naming them is approved and the pupil is invoiced." />
      ) : (
        <Card className="overflow-x-auto p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Pupil</TableHead>
                <TableHead className="hidden sm:table-cell">For</TableHead>
                <TableHead className="hidden text-right md:table-cell">Amount</TableHead>
                <TableHead className="hidden text-right md:table-cell">Paid</TableHead>
                <TableHead className="text-right">Owes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sponsor.applications.map((a) => {
                const what = [a.description, a.document_number, a.scheme, formatDate(a.applied_on)].filter(Boolean).join(' · ')
                return (
                  <TableRow key={a.id}>
                    <TableCell className="whitespace-normal">
                      <PupilLink student={a.student} />
                      <div className="text-xs text-muted-foreground sm:hidden">{what}</div>
                    </TableCell>
                    <TableCell className="hidden whitespace-normal sm:table-cell">{what}</TableCell>
                    <TableCell className="hidden text-right whitespace-nowrap tabular-nums md:table-cell">{formatKes(a.amount)}</TableCell>
                    <TableCell className="hidden text-right whitespace-nowrap tabular-nums md:table-cell">{formatKes(a.paid)}</TableCell>
                    <TableCell className="text-right whitespace-nowrap tabular-nums">{formatCents(toCents(a.amount) - toCents(a.paid))}</TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </Card>
      )}
      {editing && <SponsorDialog sponsor={sponsor} onClose={() => setEditing(false)} />}
    </>
  )
}
