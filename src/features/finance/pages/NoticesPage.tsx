import { useState } from 'react'
import { Link } from 'react-router'
import { CircleCheckIcon, MailIcon } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/auth/useAuth'
import { Field } from '@/components/data/Field'
import { FormDialog } from '@/components/data/FormDialog'
import { PageHeader } from '@/components/data/PageHeader'
import { EmptyState, QueryState } from '@/components/data/QueryState'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { useClasses } from '@/features/reference/api'
import { ApiError, errorMessage } from '@/lib/api/errors'
import { formatDate, formatKes } from '@/lib/format'
import { inPrints, MAX_PRINT } from '../arrears'
import { BackLink } from '../components/BackLink'
import { FilterSelect } from '../components/FilterSelect'
import { PrintBatchButton } from '../components/PrintBatchButton'
import { schoolToday } from '../dates'
import { parseCents } from '../money'
import { useArrears, useNoticePreview, useSendNotices } from '../reportsApi'
import { toggle } from '../runs'
import type { NoticeFamily } from '../types'
import { useUrlFilters } from '../useUrlFilters'

/** Tells families what they owe, by email or on paper. */
export function NoticesPage() {
  const { get, number, set } = useUrlFilters()
  const classes = useClasses()
  const overdueOnly = get('all') !== '1'
  const minimum = parseCents(get('min') ?? '')
  const filters = { class_id: number('class'), min_balance: minimum === null ? undefined : minimum / 100, overdue_only: overdueOnly }
  const families = useNoticePreview(filters)
  // The notices list leaves out pupils with nobody to write to; the arrears say how many there are.
  const byGuardian = useArrears({ group_by: 'guardian', as_of: schoolToday(), class_id: number('class') })
  const nobody = byGuardian.data?.rows.find((row) => row.key === null && row.outstanding > 0)

  return (
    <>
      <BackLink to="/finance/arrears">Arrears</BackLink>
      <PageHeader title="Balance notices" description="Choose families and email them what they owe, or print notices for those without an email. How to pay is set under Finance set-up → Settings." />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <FilterSelect label="Class" all="Every class" options={(classes.data ?? []).map((c) => ({ value: c.id, label: c.name }))} value={number('class')} onChange={(v) => set({ class: v })} />
        <Input className="w-44" inputMode="decimal" aria-label="Owing at least" placeholder="Owing at least (KES)" value={get('min') ?? ''} onChange={(e) => set({ min: e.target.value })} />
        <label htmlFor="overdue-only" className="flex items-center gap-2 text-sm">
          <Switch id="overdue-only" checked={overdueOnly} onCheckedChange={(on) => set({ all: on ? null : 1 })} /> Only overdue
        </label>
      </div>
      {nobody && (
        <p className="mb-4 rounded-lg border bg-muted/40 px-3 py-2 text-sm">
          {nobody.students} {nobody.students === 1 ? 'pupil who owes' : 'pupils who owe'} {formatKes(nobody.outstanding)} {nobody.students === 1 ? 'has' : 'have'} no guardian, so {nobody.students === 1 ? 'is' : 'are'} not listed.{' '}
          <Link to="/finance/setup/guardians" className="font-medium underline underline-offset-2">
            Add guardians
          </Link>
        </p>
      )}
      <QueryState query={families}>
        {(data) =>
          data.length === 0 ? (
            <EmptyState icon={<CircleCheckIcon />} title={overdueOnly ? 'No family is overdue' : 'No family owes anything'} />
          ) : (
            // Another list starts with nothing ticked.
            <FamilyList key={JSON.stringify(filters)} families={data} />
          )
        }
      </QueryState>
    </>
  )
}

function FamilyList({ families }: { families: NoticeFamily[] }) {
  const { can } = useAuth()
  const [ticked, setTicked] = useState<number[]>([])
  const [sending, setSending] = useState(false)
  // A family that has paid since is no longer listed, and must not be sent to unseen.
  const chosen = families.filter((f) => ticked.includes(f.guardian_id))
  const ids = chosen.map((f) => f.guardian_id)
  const withEmail = families.filter((f) => f.email)
  const prints = inPrints(ids)

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => setTicked(ids.length === families.length ? [] : families.map((f) => f.guardian_id))}>
          {ids.length === families.length ? 'Untick all' : 'Tick all'}
        </Button>
        <Button variant="outline" size="sm" onClick={() => setTicked(withEmail.map((f) => f.guardian_id))} disabled={withEmail.length === 0}>
          With an email
        </Button>
        <Button variant="outline" size="sm" onClick={() => setTicked(families.filter((f) => !f.email).map((f) => f.guardian_id))} disabled={withEmail.length === families.length}>
          Without an email
        </Button>
        <span className="text-sm text-muted-foreground">
          {ids.length} of {families.length} chosen
        </span>
        <div className="flex flex-wrap gap-2 sm:ml-auto">
          {prints.length === 0 && <PrintBatchButton input={null} label="Print notices" filename="" />}
          {prints.map((group, i) => (
            <PrintBatchButton
              key={i}
              input={{ kind: 'notices', params: { guardian_ids: group } }}
              label={prints.length === 1 ? 'Print notices' : `Print ${i * MAX_PRINT + 1} to ${i * MAX_PRINT + group.length}`}
              filename={`fee-notices-${schoolToday()}${prints.length > 1 ? `-${i + 1}` : ''}.pdf`}
            />
          ))}
          {can('issue_fee_invoices') && (
            <Button onClick={() => setSending(true)} disabled={ids.length === 0}>
              <MailIcon /> Email notices
            </Button>
          )}
        </div>
      </div>
      {prints.length > 1 && <p className="mb-3 text-xs text-muted-foreground">One PDF holds {MAX_PRINT} notices, so these are printed in {prints.length} parts.</p>}
      <Card className="overflow-x-auto p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10" />
              <TableHead>Guardian</TableHead>
              <TableHead className="hidden md:table-cell">Last told</TableHead>
              <TableHead className="hidden text-right sm:table-cell">Overdue</TableHead>
              <TableHead className="text-right">Owes</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {families.map((f) => (
              <TableRow key={f.guardian_id}>
                <TableCell>
                  <Checkbox aria-label={`Choose ${f.name}`} checked={ticked.includes(f.guardian_id)} onCheckedChange={() => setTicked((all) => toggle(all, f.guardian_id))} />
                </TableCell>
                <TableCell className="whitespace-normal">
                  <span className="font-medium">{f.name}</span>
                  <div className="text-xs break-words text-muted-foreground">{[f.phone, f.email ?? 'No email'].filter(Boolean).join(' · ')}</div>
                  <div className="text-xs text-muted-foreground">{f.students.map((s) => `${s.full_name}: ${s.balance < 0 ? `${formatKes(-s.balance)} in advance` : formatKes(s.balance)}`).join(' · ')}</div>
                  {f.last_sent_on && <div className="text-xs text-muted-foreground md:hidden">Told on {formatDate(f.last_sent_on)}</div>}
                </TableCell>
                <TableCell className="hidden whitespace-nowrap md:table-cell">{f.last_sent_on ? formatDate(f.last_sent_on) : 'Never'}</TableCell>
                <TableCell className="hidden text-right whitespace-nowrap tabular-nums sm:table-cell">{formatKes(f.overdue)}</TableCell>
                <TableCell className="text-right font-medium whitespace-nowrap tabular-nums">{formatKes(f.balance)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      {sending && <SendDialog families={chosen} onSent={() => setTicked([])} onClose={() => setSending(false)} />}
    </>
  )
}

function SendDialog({ families, onSent, onClose }: { families: NoticeFamily[]; onSent: () => void; onClose: () => void }) {
  const send = useSendNotices()
  const [message, setMessage] = useState('')
  const [error, setError] = useState<string>()
  const reachable = families.filter((f) => f.email).length
  const without = families.length - reachable

  async function submit() {
    setError(undefined)
    if (reachable === 0) return setError('None of these families has an email. Print their notices instead.')
    try {
      const result = await send.mutateAsync({ guardian_ids: families.map((f) => f.guardian_id), message: message.trim() || null })
      toast.success(`${result.sent} ${result.sent === 1 ? 'notice' : 'notices'} sent.${result.no_email > 0 ? ` ${result.no_email} had no usable email.` : ''}`)
      onSent()
      onClose()
    } catch (e) {
      if (e instanceof ApiError && e.field('message')) setError(e.field('message'))
      else toast.error(e instanceof ApiError && e.isNetwork ? `${e.message} Some may have been sent: check “Last told” before you try again.` : errorMessage(e))
    }
  }

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Email ${reachable} ${reachable === 1 ? 'family' : 'families'}?`}
      description={`Each gets their pupils’ balances and how to pay. Emails cannot be called back.${without > 0 ? ` ${without} chosen without an email will be left out.` : ''}`}
      submitLabel="Send"
      busy={send.isPending}
      onSubmit={() => void submit()}
    >
      <Field label="Message (optional)" htmlFor="notice-message" error={error} hint="Added to every notice.">
        <Textarea id="notice-message" maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} />
      </Field>
    </FormDialog>
  )
}
