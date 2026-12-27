import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatKes } from '@/lib/format'
import { totalsTable, type FeeTotals, type ItemAmount } from '../structure'

/** What a family pays each term. Amounts not everybody pays have their own column. */
export function TotalsCard({ items, terms }: { items: ItemAmount[]; terms: { id: number; name: string }[] }) {
  const table = totalsTable(items, terms)
  const columns: { label: string; value: (totals: FeeTotals) => number }[] = [
    ...(table.splitsResidence
      ? [
          { label: 'Day pupil', value: (t: FeeTotals) => t.day },
          { label: 'Boarder', value: (t: FeeTotals) => t.boarding },
        ]
      : [{ label: 'Every pupil', value: (t: FeeTotals) => t.day }]),
    ...(table.hasCategory ? [{ label: 'Some categories', value: (t: FeeTotals) => t.category }] : []),
    ...(table.hasOptional ? [{ label: 'Optional', value: (t: FeeTotals) => t.optional }] : []),
  ]

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Term totals</CardTitle>
        {(table.hasCategory || table.hasOptional) && <CardDescription>Optional items and items for some pupil categories are on top, and only for the pupils they apply to.</CardDescription>}
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Term</TableHead>
              {columns.map((column) => (
                <TableHead key={column.label} className="text-right">
                  {column.label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {table.rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell>{row.name}</TableCell>
                {columns.map((column) => (
                  <TableCell key={column.label} className="text-right whitespace-nowrap tabular-nums">
                    {formatKes(column.value(row.totals))}
                  </TableCell>
                ))}
              </TableRow>
            ))}
            <TableRow className="font-medium">
              <TableCell>Year</TableCell>
              {columns.map((column) => (
                <TableCell key={column.label} className="text-right whitespace-nowrap tabular-nums">
                  {formatKes(column.value(table.year))}
                </TableCell>
              ))}
            </TableRow>
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
