import type { ReactNode } from 'react'
import { PageHeader } from '@/components/data/PageHeader'
import { QueryState } from '@/components/data/QueryState'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDate, formatKes } from '@/lib/format'
import { Figure, FigureGrid } from '../components/Figure'
import { receiptMethodLabel } from '../labels'
import { fromCents, sum, toCents } from '../money'
import { useRevenue } from '../reportsApi'
import type { Revenue } from '../types'
import { useUrlFilters } from '../useUrlFilters'

const add = (values: number[]) => fromCents(sum(values.map(toCents)))

/** What was earned and what came in between two days. Money held but not earned stands apart. */
export function RevenuePage() {
  const { get, set } = useUrlFilters()
  const revenue = useRevenue(get('from') ?? null, get('to') ?? null)

  return (
    <>
      <PageHeader title="Revenue" description="What was billed and what came in between two days. Something undone in the period, such as a reversed payment, is taken off in it." />
      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        <Input type="date" className="w-36" aria-label="From" value={get('from') ?? revenue.data?.from ?? ''} onChange={(e) => set({ from: e.target.value })} />
        to
        <Input type="date" className="w-36" aria-label="To" value={get('to') ?? revenue.data?.to ?? ''} onChange={(e) => set({ to: e.target.value })} />
      </div>
      <QueryState query={revenue}>{(data) => <Report revenue={data} />}</QueryState>
    </>
  )
}

function Report({ revenue }: { revenue: Revenue }) {
  const { billed_by_category: billed, collected_by_method: methods, collected_by_category: collected, liabilities } = revenue
  const received = add(methods.map((m) => m.amount))

  return (
    <div className="grid gap-4">
      <FigureGrid>
        <Figure label="Revenue" value={add(billed.map((b) => b.net))} hint="Billed, less credits and school aid" strong />
        <Figure label="Money received" value={received} strong />
        <Figure label="Paid back" value={revenue.refunds} />
        <Figure label="Deposits used for fees" value={revenue.deposits_used_for_fees} hint="Not new money: it was already held" />
      </FigureGrid>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Billed by fee type</CardTitle>
          <CardDescription>Balances brought forward were earned before, so they are not here. What sponsors took on is still revenue; only who owes it changed.</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fee type</TableHead>
                <TableHead className="hidden text-right md:table-cell">Billed</TableHead>
                <TableHead className="hidden text-right md:table-cell">Credits</TableHead>
                <TableHead className="hidden text-right md:table-cell">School aid</TableHead>
                <TableHead className="text-right">Revenue</TableHead>
                <TableHead className="hidden text-right lg:table-cell">Owed by sponsors, of this</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {billed.map((b) => (
                <BilledRow key={b.id} {...b} />
              ))}
              {billed.length === 0 ? (
                <Empty span={6}>Nothing was billed in this period.</Empty>
              ) : (
                <BilledRow
                  total
                  name="Total"
                  billed={add(billed.map((b) => b.billed))}
                  credited={add(billed.map((b) => b.credited))}
                  aid={add(billed.map((b) => b.aid))}
                  sponsored={add(billed.map((b) => b.sponsored))}
                  net={add(billed.map((b) => b.net))}
                />
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <AmountsCard
          title="Money received, by method"
          description="Everything that came in, deposits and unidentified money included."
          rows={methods.map((m) => ({ name: receiptMethodLabel[m.method], amount: m.amount }))}
        />
        <AmountsCard
          title="Money put to fees, by type"
          description="Smaller than what was received when some was for deposits, paid in advance or unidentified."
          rows={collected.map((c) => ({ name: c.name, amount: c.collected }))}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Held, not earned</CardTitle>
          <CardDescription>What the school held on {formatDate(revenue.to)} and may have to give back. None of it is revenue.</CardDescription>
        </CardHeader>
        <CardContent>
          <FigureGrid>
            <Figure label="Paid in advance" value={liabilities.prepaid} />
            <Figure label="Unidentified" value={liabilities.unidentified} />
            <Figure label="Deposits" value={liabilities.deposits_held} />
          </FigureGrid>
        </CardContent>
      </Card>
    </div>
  )
}

const money = 'text-right whitespace-nowrap tabular-nums'

function BilledRow({ name, total, ...b }: { name: string; total?: boolean; billed: number; credited: number; aid: number; sponsored: number; net: number }) {
  return (
    <TableRow className={total ? 'font-medium' : undefined}>
      <TableCell className="whitespace-normal">
        {name}
        <div className="text-xs font-normal text-muted-foreground md:hidden">
          {[`billed ${formatKes(b.billed)}`, b.credited !== 0 && `credits ${formatKes(b.credited)}`, b.aid !== 0 && `aid ${formatKes(b.aid)}`].filter(Boolean).join(', ')}
        </div>
      </TableCell>
      <TableCell className={`hidden md:table-cell ${money}`}>{formatKes(b.billed)}</TableCell>
      <TableCell className={`hidden md:table-cell ${money}`}>{formatKes(b.credited)}</TableCell>
      <TableCell className={`hidden md:table-cell ${money}`}>{formatKes(b.aid)}</TableCell>
      <TableCell className={money}>{formatKes(b.net)}</TableCell>
      <TableCell className={`hidden lg:table-cell ${money}`}>{formatKes(b.sponsored)}</TableCell>
    </TableRow>
  )
}

const Empty = ({ span, children }: { span: number; children: ReactNode }) => (
  <TableRow>
    <TableCell colSpan={span} className="text-muted-foreground">
      {children}
    </TableCell>
  </TableRow>
)

function AmountsCard({ title, description, rows }: { title: string; description: string; rows: { name: string; amount: number }[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.name}>
                <TableCell className="whitespace-normal">{row.name}</TableCell>
                <TableCell className={money}>{formatKes(row.amount)}</TableCell>
              </TableRow>
            ))}
            {rows.length === 0 ? (
              <Empty span={2}>Nothing in this period.</Empty>
            ) : (
              <TableRow className="font-medium">
                <TableCell>Total</TableCell>
                <TableCell className={money}>{formatKes(add(rows.map((r) => r.amount)))}</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
