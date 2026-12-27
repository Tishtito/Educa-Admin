import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { HeartHandshakeIcon, PlusIcon } from 'lucide-react'
import { useAuth } from '@/auth/useAuth'
import { EmptyState, QueryState } from '@/components/data/QueryState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatKes } from '@/lib/format'
import { useSponsors } from '../ledgerApi'
import { SponsorDialog } from './SponsorDialog'

export function SponsorsPanel() {
  const { can } = useAuth()
  const navigate = useNavigate()
  const sponsors = useSponsors()
  const [adding, setAdding] = useState(false)
  const add = can('manage_fee_awards') && (
    <Button onClick={() => setAdding(true)}>
      <PlusIcon /> New sponsor
    </Button>
  )

  return (
    <>
      <QueryState query={sponsors}>
        {(data) =>
          data.length === 0 ? (
            <EmptyState icon={<HeartHandshakeIcon />} title="No sponsors yet" description="Somebody outside the school who pays part of pupils’ fees. What they take on is owed by them, not by the family." action={add || undefined} />
          ) : (
            <div className="grid gap-4">
              {add && <div className="flex justify-end">{add}</div>}
              <Card className="overflow-x-auto p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Sponsor</TableHead>
                      <TableHead className="hidden text-right sm:table-cell">Taken on</TableHead>
                      <TableHead className="hidden text-right sm:table-cell">Paid</TableHead>
                      <TableHead className="text-right">Owes</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.map((s) => (
                      <TableRow key={s.id} className="cursor-pointer" onClick={() => navigate(`/finance/scholarships/sponsors/${s.id}`)}>
                        <TableCell className="whitespace-normal">
                          <Link to={`/finance/scholarships/sponsors/${s.id}`} className="font-medium" onClick={(e) => e.stopPropagation()}>
                            {s.name}
                          </Link>{' '}
                          {!s.is_active && <Badge variant="outline">Not in use</Badge>}
                          <div className="text-xs text-muted-foreground">{[s.contact_name, s.phone].filter(Boolean).join(' · ')}</div>
                        </TableCell>
                        <TableCell className="hidden text-right whitespace-nowrap tabular-nums sm:table-cell">{formatKes(s.owed)}</TableCell>
                        <TableCell className="hidden text-right whitespace-nowrap tabular-nums sm:table-cell">{formatKes(s.paid)}</TableCell>
                        <TableCell className="text-right font-medium whitespace-nowrap tabular-nums">
                          {formatKes(s.balance)}
                          {s.held > 0 && <div className="text-xs font-normal text-muted-foreground">{formatKes(s.held)} held</div>}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>
            </div>
          )
        }
      </QueryState>
      {adding && <SponsorDialog sponsor={null} onClose={() => setAdding(false)} />}
    </>
  )
}
