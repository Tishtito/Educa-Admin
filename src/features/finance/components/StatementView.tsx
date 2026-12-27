import { QueryState } from '@/components/data/QueryState'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDate, formatKes } from '@/lib/format'
import { statementPath, useStatement, type StatementOf } from '../reportsApi'
import type { Statement } from '../types'
import { PdfButton } from './PdfButton'

const money = 'text-right whitespace-nowrap tabular-nums'
/** A balance below zero is the family's money. */
const balance = (value: number) => (value < 0 ? `${formatKes(-value)} in advance` : formatKes(value))

export function StatementView({ of, yearId, termId }: { of: StatementOf; yearId: number | null; termId: number | null }) {
  const statement = useStatement(of, yearId, termId)
  return (
    <QueryState query={statement}>
      {(data) => (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{data.student?.full_name ?? data.guardian?.name}</CardTitle>
            <CardDescription>
              {data.student ? [data.student.assessment_no, data.student.class_name].filter(Boolean).join(' · ') : data.students?.map((s) => s.full_name).join(', ') || 'No pupils are billed to this guardian.'}
              <br />
              {[data.period.term_name, data.period.academic_year].filter(Boolean).join(', ')}: {formatDate(data.period.from)} to {formatDate(data.period.to)}
            </CardDescription>
            <div className="mt-2">
              <PdfButton size="sm" path={`${statementPath(of)}/pdf`} query={{ academic_year_id: yearId, term_id: termId }} filename="fee-statement.pdf">
                PDF
              </PdfButton>
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Entries statement={data} />
          </CardContent>
        </Card>
      )}
    </QueryState>
  )
}

function Entries({ statement }: { statement: Statement }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="hidden sm:table-cell">Date</TableHead>
          <TableHead>What</TableHead>
          <TableHead className="hidden text-right md:table-cell">Charged</TableHead>
          <TableHead className="hidden text-right md:table-cell">Paid or taken off</TableHead>
          <TableHead className="text-right md:hidden">Amount</TableHead>
          <TableHead className="text-right">Balance</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <Balance label="Balance before" value={statement.opening} />
        {statement.entries.map((e, i) => (
          <TableRow key={i}>
            <TableCell className="hidden whitespace-nowrap sm:table-cell">{formatDate(e.date)}</TableCell>
            <TableCell className="whitespace-normal">
              {e.description}
              <div className="text-xs text-muted-foreground">
                <span className="sm:hidden">{formatDate(e.date)} </span>
                {e.reference}
              </div>
            </TableCell>
            <TableCell className={`hidden md:table-cell ${money}`}>{e.debit > 0 ? formatKes(e.debit) : ''}</TableCell>
            <TableCell className={`hidden md:table-cell ${money}`}>{e.credit > 0 ? formatKes(e.credit) : ''}</TableCell>
            <TableCell className={`md:hidden ${money}`}>{e.debit > 0 ? formatKes(e.debit) : `−${formatKes(e.credit)}`}</TableCell>
            <TableCell className={money}>{balance(e.balance)}</TableCell>
          </TableRow>
        ))}
        <Balance label="Balance after" value={statement.closing} />
      </TableBody>
    </Table>
  )
}

const Balance = ({ label, value }: { label: string; value: number }) => (
  <TableRow className="font-medium">
    <TableCell className="hidden sm:table-cell" />
    <TableCell>{label}</TableCell>
    <TableCell className="hidden md:table-cell" />
    <TableCell className="hidden md:table-cell" />
    <TableCell className="md:hidden" />
    <TableCell className={money}>{balance(value)}</TableCell>
  </TableRow>
)
