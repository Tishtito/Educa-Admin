import { Link, useNavigate, useSearchParams } from 'react-router'
import { PlusIcon, ReceiptTextIcon } from 'lucide-react'
import { useAuth } from '@/auth/useAuth'
import { PageHeader } from '@/components/data/PageHeader'
import { EmptyState, ErrorPanel, QueryState } from '@/components/data/QueryState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAcademicYears } from '@/features/reference/api'
import { formatDate, formatKes } from '@/lib/format'
import { useFeeStructures } from '../api'
import { YearSelect } from '../components/YearSelect'
import { structureStatus } from '../labels'
import { targetsLabel } from '../structure'
import type { StructureStatus } from '../types'

const ALL = 'all'

/** What each grade or class pays in a year, and where each structure is in its approval. */
export function FeeStructuresPage() {
  const { can } = useAuth()
  const navigate = useNavigate()
  const years = useAcademicYears()
  const [params, setParams] = useSearchParams()
  const yearId = Number(params.get('year')) || (years.data?.find((y) => y.is_current) ?? years.data?.[0])?.id || null
  const status = (Object.keys(structureStatus) as StructureStatus[]).find((s) => s === params.get('status'))
  const structures = useFeeStructures({ academic_year_id: yearId ?? undefined, status }, yearId !== null)
  const manage = can('manage_fee_structures')

  const set = (name: string, value: string | null) =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p)
        if (value === null) next.delete(name)
        else next.set(name, value)
        return next
      },
      { replace: true },
    )

  const newButton = manage && yearId !== null && (
    <Button asChild>
      <Link to={`/finance/structures/new?year=${yearId}`}>
        <PlusIcon /> New structure
      </Link>
    </Button>
  )

  return (
    <>
      <PageHeader title="Fee structures" description="What each grade or class pays in a year. Invoices are made from approved structures." actions={newButton || undefined} />
      {years.isError ? (
        <ErrorPanel error={years.error} onRetry={() => void years.refetch()} />
      ) : years.data?.length === 0 ? (
        <EmptyState title="No academic year" description="Create an academic year under School set-up → Calendar first." />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            <YearSelect years={years.data ?? []} value={yearId} onChange={(id) => set('year', String(id))} />
            <Select value={status ?? ALL} onValueChange={(v) => set('status', v === ALL ? null : v)}>
              <SelectTrigger className="w-48" aria-label="Status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Any status</SelectItem>
                {(Object.keys(structureStatus) as StructureStatus[]).map((s) => (
                  <SelectItem key={s} value={s}>
                    {structureStatus[s].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <QueryState query={structures}>
            {(data) =>
              data.length === 0 ? (
                <EmptyState
                  icon={<ReceiptTextIcon />}
                  title={status ? 'No structures with this status' : 'No fee structures for this year'}
                  description={status ? 'Choose another status.' : 'Make one for each group of classes that pays the same, or open one from another year and copy it.'}
                  action={!status && newButton ? newButton : undefined}
                />
              ) : (
                <Card className="overflow-x-auto p-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Structure</TableHead>
                        <TableHead className="hidden md:table-cell">For</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="hidden text-right sm:table-cell">Items</TableHead>
                        <TableHead className="hidden text-right sm:table-cell">Sum of items</TableHead>
                        <TableHead className="hidden lg:table-cell">Updated</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.map((s) => (
                        <TableRow key={s.id} className="cursor-pointer" onClick={() => navigate(`/finance/structures/${s.id}`)}>
                          <TableCell className="whitespace-normal">
                            <Link to={`/finance/structures/${s.id}`} className="font-medium" onClick={(e) => e.stopPropagation()}>
                              {s.name}
                            </Link>{' '}
                            {s.version > 1 && <span className="text-xs text-muted-foreground">version {s.version}</span>}
                            <div className="text-xs text-muted-foreground md:hidden">{targetsLabel(s.targets)}</div>
                            <div className="text-xs text-muted-foreground sm:hidden">
                              {s.items_count} {s.items_count === 1 ? 'item' : 'items'}, {formatKes(s.total)}
                            </div>
                          </TableCell>
                          <TableCell className="hidden max-w-64 whitespace-normal md:table-cell">{targetsLabel(s.targets)}</TableCell>
                          <TableCell>
                            <Badge variant={structureStatus[s.status].variant}>{structureStatus[s.status].label}</Badge>
                          </TableCell>
                          <TableCell className="hidden text-right tabular-nums sm:table-cell">{s.items_count}</TableCell>
                          <TableCell className="hidden text-right whitespace-nowrap tabular-nums sm:table-cell">{formatKes(s.total)}</TableCell>
                          <TableCell className="hidden whitespace-nowrap lg:table-cell">
                            {formatDate(s.updated_at)}
                            {s.created_by && <div className="text-xs text-muted-foreground">by {s.created_by}</div>}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Card>
              )
            }
          </QueryState>
        </>
      )}
    </>
  )
}
