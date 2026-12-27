import { Link, useNavigate } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDate, formatKes } from '@/lib/format'
import { documentStatus, documentTypeLabel } from '../labels'
import type { FeeDocument } from '../types'

export function DocumentsTable({ documents }: { documents: FeeDocument[] }) {
  const navigate = useNavigate()
  return (
    <Card className="overflow-x-auto p-0">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Document</TableHead>
            <TableHead className="hidden sm:table-cell">Pupil</TableHead>
            <TableHead className="hidden lg:table-cell">Billed to</TableHead>
            <TableHead className="hidden md:table-cell">Issued</TableHead>
            <TableHead className="text-right">Total</TableHead>
            <TableHead className="hidden text-right sm:table-cell">Still owed</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {documents.map((d) => (
            <TableRow key={d.id} className="cursor-pointer" onClick={() => navigate(`/finance/invoices/${d.id}`)}>
              <TableCell className="whitespace-normal">
                <Link to={`/finance/invoices/${d.id}`} className="font-medium" onClick={(e) => e.stopPropagation()}>
                  {d.number ?? documentTypeLabel[d.type]}
                </Link>{' '}
                {d.status !== 'issued' && <Badge variant={documentStatus[d.status].variant}>{documentStatus[d.status].label}</Badge>}
                <div className="text-xs text-muted-foreground">{[d.number && documentTypeLabel[d.type], d.term_name].filter(Boolean).join(' · ')}</div>
                <div className="sm:hidden">{d.student.full_name}</div>
              </TableCell>
              <TableCell className="hidden whitespace-normal sm:table-cell">
                {d.student.full_name}
                <div className="text-xs text-muted-foreground">{[d.student.assessment_no, d.student.class_name].filter(Boolean).join(' · ')}</div>
              </TableCell>
              <TableCell className="hidden whitespace-normal lg:table-cell">{d.guardian_name ?? '—'}</TableCell>
              <TableCell className="hidden whitespace-nowrap md:table-cell">{formatDate(d.issued_on)}</TableCell>
              <TableCell className="text-right whitespace-nowrap tabular-nums">
                {d.type === 'credit_note' && '−'}
                {formatKes(d.total)}
                {d.outstanding > 0 && <div className="text-xs text-muted-foreground sm:hidden">{formatKes(d.outstanding)} owed</div>}
              </TableCell>
              <TableCell className="hidden text-right whitespace-nowrap tabular-nums sm:table-cell">{d.type === 'credit_note' || d.status !== 'issued' ? '—' : formatKes(d.outstanding)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  )
}
