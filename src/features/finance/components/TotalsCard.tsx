import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatKes } from '@/lib/format'
import { totalsColumns, type ItemAmount } from '../structure'

/** What a family pays each term. Pupils who pay differently have their own column. */
export function TotalsCard({ items, terms, categoryName }: { items: ItemAmount[]; terms: { id: number; name: string }[]; categoryName: (id: number) => string }) {
  const columns = totalsColumns(items, categoryName)
  const hasOptional = items.some((item) => item.is_optional)
  const rows = terms.map((term) => ({ id: term.id, name: term.name, items: items.filter((item) => item.term_id === term.id) }))

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Term totals</CardTitle>
        {hasOptional && <CardDescription>Optional items are on top, only for the pupils who take them.</CardDescription>}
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
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell>{row.name}</TableCell>
                {columns.map((column) => (
                  <TableCell key={column.label} className="text-right whitespace-nowrap tabular-nums">
                    {formatKes(column.total(row.items))}
                  </TableCell>
                ))}
              </TableRow>
            ))}
            <TableRow className="font-medium">
              <TableCell>Year</TableCell>
              {columns.map((column) => (
                <TableCell key={column.label} className="text-right whitespace-nowrap tabular-nums">
                  {formatKes(column.total(items))}
                </TableCell>
              ))}
            </TableRow>
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
