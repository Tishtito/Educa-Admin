import { Link, useNavigate } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDate, formatKes } from '@/lib/format'
import { paymentMethodLabel } from '../labels'
import type { Payment } from '../types'

/** The overview's recent payments come without reversal_pending. */
type Row = Pick<Payment, 'id' | 'number' | 'payer_name' | 'method' | 'amount' | 'received_on' | 'status' | 'unidentified' | 'students'> & { reversal_pending?: boolean }

export function PaymentsTable({ payments }: { payments: Row[] }) {
  const navigate = useNavigate()
  return (
    <Card className="overflow-x-auto p-0">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Receipt</TableHead>
            <TableHead className="hidden sm:table-cell">Received</TableHead>
            <TableHead className="hidden md:table-cell">From</TableHead>
            <TableHead className="hidden lg:table-cell">For</TableHead>
            <TableHead className="text-right">Amount</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {payments.map((p) => (
            <TableRow key={p.id} className="cursor-pointer" onClick={() => navigate(`/finance/payments/${p.id}`)}>
              <TableCell className="whitespace-normal">
                <Link to={`/finance/payments/${p.id}`} className="font-medium" onClick={(e) => e.stopPropagation()}>
                  {p.number}
                </Link>{' '}
                {p.status === 'reversed' && <Badge variant="destructive">Reversed</Badge>}
                {p.reversal_pending && <Badge variant="outline">Reversal asked for</Badge>}
                <div className="text-xs text-muted-foreground">
                  {paymentMethodLabel[p.method]}
                  <span className="sm:hidden"> · {formatDate(p.received_on)}</span>
                </div>
                <div className="text-xs text-muted-foreground md:hidden">{p.payer_name}</div>
                <div className="text-xs text-muted-foreground lg:hidden">{p.students.join(', ')}</div>
              </TableCell>
              <TableCell className="hidden whitespace-nowrap sm:table-cell">{formatDate(p.received_on)}</TableCell>
              <TableCell className="hidden whitespace-normal md:table-cell">{p.payer_name ?? '—'}</TableCell>
              <TableCell className="hidden max-w-64 whitespace-normal lg:table-cell">{p.students.join(', ') || '—'}</TableCell>
              <TableCell className="text-right whitespace-nowrap tabular-nums">
                {formatKes(p.amount)}
                {p.unidentified > 0 && <div className="text-xs text-muted-foreground">{formatKes(p.unidentified)} unidentified</div>}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  )
}
