import type { ReactNode } from 'react'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDate, formatKes } from '@/lib/format'
import { residenceLabel } from '../labels'
import type { Residence } from '../types'

export interface ItemRow {
  key: string
  term_id: number | null
  name: string
  description: string | null
  isDeposit: boolean
  amount: number
  due_on: string
  residence: Residence | null
  studentCategory: string | null
  is_optional: boolean
  errors?: string[]
}

/** A structure's items under their terms. On a phone the details sit under the name. */
export function ItemsTable({ rows, terms, actions }: { rows: ItemRow[]; terms: { id: number; name: string }[]; actions?: (row: ItemRow) => ReactNode }) {
  const span = actions ? 5 : 4

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Item</TableHead>
          <TableHead className="hidden md:table-cell">Who pays</TableHead>
          <TableHead className="hidden sm:table-cell">Due</TableHead>
          <TableHead className="text-right">Amount</TableHead>
          {actions && <TableHead className="w-20" />}
        </TableRow>
      </TableHeader>
      {terms.map((term) => {
        const inTerm = rows.filter((row) => row.term_id === term.id)
        return (
          <TableBody key={term.id} className="border-b last:border-0">
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead scope="rowgroup" colSpan={span} className="h-8 text-xs text-muted-foreground">
                {term.name}
              </TableHead>
            </TableRow>
            {inTerm.length === 0 && (
              <TableRow>
                <TableCell colSpan={span} className="text-sm text-muted-foreground">
                  Nothing charged this term.
                </TableCell>
              </TableRow>
            )}
            {inTerm.map((row) => (
              <TableRow key={row.key}>
                <TableCell className="whitespace-normal">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
                    {row.name}
                    {row.is_optional && <Badge variant="outline">Optional</Badge>}
                    {row.isDeposit && <Badge variant="outline">Refundable deposit</Badge>}
                  </div>
                  {row.description && <div className="text-xs text-muted-foreground">{row.description}</div>}
                  <div className="text-xs text-muted-foreground md:hidden">{whoPays(row)}</div>
                  <div className="text-xs text-muted-foreground sm:hidden">Due {formatDate(row.due_on)}</div>
                  {row.errors?.map((error) => (
                    <p key={error} className="text-xs text-destructive" role="alert">
                      {error}
                    </p>
                  ))}
                </TableCell>
                <TableCell className="hidden md:table-cell">{whoPays(row)}</TableCell>
                <TableCell className="hidden whitespace-nowrap sm:table-cell">{formatDate(row.due_on)}</TableCell>
                <TableCell className="text-right whitespace-nowrap tabular-nums">{formatKes(row.amount)}</TableCell>
                {actions && <TableCell className="text-right whitespace-nowrap">{actions(row)}</TableCell>}
              </TableRow>
            ))}
          </TableBody>
        )
      })}
    </Table>
  )
}

function whoPays(row: Pick<ItemRow, 'residence' | 'studentCategory'>): string {
  const parts = [row.residence && (row.residence === 'day' ? `${residenceLabel.day} pupils` : 'Boarders'), row.studentCategory].filter(Boolean)
  return parts.length === 0 ? 'Every pupil' : parts.join(', ')
}
