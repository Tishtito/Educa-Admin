import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatKes } from '@/lib/format'
import { drillDown, groupLabel, showsPrepaid } from '../arrears'
import { ageBuckets, ageLabel } from '../labels'
import type { Arrears, ArrearsRow } from '../types'

const money = 'text-right whitespace-nowrap tabular-nums'

/** Ages side by side on a wide screen; on a phone only what is overdue and owed, with the ages under the name. */
export function ArrearsTable({ arrears, onOpen }: { arrears: Arrears; onOpen: (filter: Record<string, string | null>) => void }) {
  const group = arrears.group_by
  const prepaid = showsPrepaid(group)
  const byAge = group === 'age'

  function name(row: ArrearsRow): ReactNode {
    if (group === 'student') {
      return (
        <Link to={`/finance/pupils/${row.key}`} className="font-medium hover:underline">
          {row.label}
        </Link>
      )
    }
    const filter = drillDown(group, row)
    if (!filter) return <span className="font-medium">{row.label}</span>
    return (
      <button type="button" className="text-left font-medium hover:underline" onClick={() => onOpen(filter)}>
        {row.label}
      </button>
    )
  }

  return (
    <Card className="overflow-x-auto p-0">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{groupLabel[group]}</TableHead>
            {group !== 'student' && <TableHead className="hidden text-right sm:table-cell">Pupils</TableHead>}
            {!byAge &&
              ageBuckets.map((bucket) => (
                <TableHead key={bucket} className="hidden text-right lg:table-cell">
                  {ageLabel[bucket]}
                </TableHead>
              ))}
            {!byAge && <TableHead className="text-right">Overdue</TableHead>}
            <TableHead className="text-right">Owed</TableHead>
            {prepaid && <TableHead className="hidden text-right md:table-cell">In advance</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {arrears.rows.map((row) => (
            <TableRow key={String(row.key)}>
              <TableCell className="whitespace-normal">
                {name(row)}
                {(row.detail || row.phone) && <div className="text-xs text-muted-foreground">{[row.detail, row.phone].filter(Boolean).join(' · ')}</div>}
                {!byAge && (
                  <div className="text-xs text-muted-foreground lg:hidden">
                    {ageBuckets
                      .filter((bucket) => row[bucket] !== 0)
                      .map((bucket) => `${ageLabel[bucket]}: ${formatKes(row[bucket])}`)
                      .join(' · ')}
                  </div>
                )}
              </TableCell>
              {group !== 'student' && <TableCell className="hidden text-right tabular-nums sm:table-cell">{row.students}</TableCell>}
              {!byAge &&
                ageBuckets.map((bucket) => (
                  <TableCell key={bucket} className={`hidden lg:table-cell ${money}`}>
                    {row[bucket] === 0 ? <span className="text-muted-foreground">—</span> : formatKes(row[bucket])}
                  </TableCell>
                ))}
              {!byAge && <TableCell className={money}>{formatKes(row.overdue)}</TableCell>}
              <TableCell className={`font-medium ${money}`}>{formatKes(row.outstanding)}</TableCell>
              {prepaid && <TableCell className={`hidden md:table-cell ${money}`}>{row.prepaid ? formatKes(row.prepaid) : <span className="text-muted-foreground">—</span>}</TableCell>}
            </TableRow>
          ))}
          <TableRow className="bg-muted/40 font-medium">
            <TableCell>Total{group === 'student' && `, ${arrears.totals.students} ${arrears.totals.students === 1 ? 'pupil' : 'pupils'}`}</TableCell>
            {group !== 'student' && <TableCell className="hidden text-right tabular-nums sm:table-cell">{arrears.totals.students}</TableCell>}
            {!byAge &&
              ageBuckets.map((bucket) => (
                <TableCell key={bucket} className={`hidden lg:table-cell ${money}`}>
                  {formatKes(arrears.totals[bucket])}
                </TableCell>
              ))}
            {!byAge && <TableCell className={money}>{formatKes(arrears.totals.overdue)}</TableCell>}
            <TableCell className={money}>{formatKes(arrears.totals.outstanding)}</TableCell>
            {prepaid && <TableCell className="hidden md:table-cell" />}
          </TableRow>
        </TableBody>
      </Table>
    </Card>
  )
}
