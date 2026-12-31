import { useState } from 'react'
import { Loader2Icon } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/data/ConfirmDialog'
import { Field } from '@/components/data/Field'
import { PageHeader } from '@/components/data/PageHeader'
import { QueryState } from '@/components/data/QueryState'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { useAcademicYears, useClasses, useGrades } from '@/features/reference/api'
import { ApiError, errorMessage } from '@/lib/api/errors'
import type { AcademicYear } from '@/lib/api/types'
import { formatDate, formatKes } from '@/lib/format'
import { BackLink } from '../components/BackLink'
import { Problem } from '../components/ChargePicker'
import { ChoiceSelect, FilterSelect } from '../components/FilterSelect'
import { Figure, FigureGrid } from '../components/Figure'
import { DifferencesCard, PreviewRows, ProblemsCard } from '../components/RunPreview'
import { EmailWarning } from '../components/RunEmails'
import { RunStatusCard } from '../components/RunStatusCard'
import { YearSelect } from '../components/YearSelect'
import { schoolToday } from '../dates'
import { placeErrors } from '../formErrors'
import { runStatus } from '../labels'
import { useInvoiceRuns, useRunPreview, useStartRun, type RunInput } from '../ledgerApi'
import { countOf, runErrors, runInput, toggle, type RunDraft, type ScopeKind } from '../runs'
import type { InvoicePreview } from '../types'
import { useUrlFilters } from '../useUrlFilters'

const scopes: Record<ScopeKind, string> = { school: 'The whole school', grades: 'Some grades', classes: 'Some classes' }

export function InvoiceTermPage() {
  const years = useAcademicYears()
  return (
    <>
      <BackLink to="/finance/invoices">Invoices</BackLink>
      <PageHeader title="Invoice a term" description="Makes one invoice for each pupil from the approved fees. Pupils already invoiced for the term are left alone." />
      <QueryState query={years}>{(data) => <InvoiceTerm years={data} />}</QueryState>
    </>
  )
}

function InvoiceTerm({ years }: { years: AcademicYear[] }) {
  const { number, set } = useUrlFilters()
  const runId = number('run') ?? null
  const current = years.find((y) => y.is_current) ?? years[0]
  const [draft, setDraft] = useState<RunDraft>({
    yearId: current?.id ?? null,
    termId: current?.terms.find((t) => t.is_current)?.id ?? null,
    kind: 'school',
    gradeIds: [],
    classIds: [],
    issuedOn: schoolToday(),
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  // The preview with what it was asked for, so what is issued is exactly what was shown.
  const [shown, setShown] = useState<{ at: number; input: RunInput; preview: InvoicePreview } | null>(null)
  const [started, setStarted] = useState<{ id: number; expected: number; termId: number } | null>(null)
  const preview = useRunPreview()
  const start = useStartRun()
  const terms = years.find((y) => y.id === draft.yearId)?.terms ?? []

  const change = (next: Partial<RunDraft>) => {
    setDraft((d) => ({ ...d, ...next }))
    setShown(null)
    setErrors({})
  }

  async function look() {
    const found = runErrors(draft)
    setErrors(found)
    if (Object.keys(found).length > 0) return
    const input = runInput(draft)
    try {
      const answer = await preview.mutateAsync(input)
      setShown({ at: Date.now(), input, preview: answer })
    } catch (error) {
      setErrors(placeErrors(error, ['term_id', 'issued_on']))
    }
  }

  async function issue(emailGuardians: boolean) {
    if (!shown) return
    try {
      const run = await start.mutateAsync({ ...shown.input, email_guardians: emailGuardians })
      setStarted({ id: run.id, expected: shown.preview.to_invoice, termId: shown.input.term_id })
      setShown(null)
      set({ run: run.id })
    } catch (error) {
      // An answer lost on the way: the run may be going, and the list below shows it.
      toast.error(error instanceof ApiError && error.isNetwork ? `${error.message} The run may have started: check the runs below.` : errorMessage(error))
    }
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[22rem_1fr]">
      <div className="grid gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">What to invoice</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            <Field label="Academic year" htmlFor="run-year">
              <YearSelect id="run-year" className="w-full" years={years} value={draft.yearId} onChange={(yearId) => change({ yearId, termId: null })} />
            </Field>
            <Field label="Term" htmlFor="run-term" error={errors.term_id}>
              <FilterSelect id="run-term" label="Term" all="Choose a term" className="w-full" options={terms.map((t) => ({ value: t.id, label: t.name }))} value={draft.termId} onChange={(v) => change({ termId: v ? Number(v) : null })} />
            </Field>
            <Field label="Who" htmlFor="run-scope">
              <ChoiceSelect id="run-scope" options={scopes} value={draft.kind} onChange={(kind) => change({ kind })} />
            </Field>
            <ScopeList draft={draft} onChange={change} error={errors.scope} />
            <Field label="Date on the invoices" htmlFor="run-date" error={errors.issued_on}>
              <Input id="run-date" type="date" max={schoolToday()} value={draft.issuedOn} onChange={(e) => change({ issuedOn: e.target.value })} />
            </Field>
            <Button onClick={() => void look()} disabled={preview.isPending}>
              {preview.isPending && <Loader2Icon className="animate-spin" />} Preview
            </Button>
          </CardContent>
        </Card>
        <RecentRuns current={runId} onOpen={(id) => (setShown(null), set({ run: id }))} />
      </div>

      <div className="grid min-w-0 gap-4">
        {shown ? (
          <PreviewResult
            // Another preview starts with its own ticks.
            key={shown.at}
            input={shown.input}
            preview={shown.preview}
            onIssue={issue}
            onAdjusted={() => void look()}
          />
        ) : runId !== null ? (
          <RunStatusCard key={runId} runId={runId} expected={started?.id === runId ? started.expected : null} termId={started?.id === runId ? started.termId : null} />
        ) : (
          <p className="rounded-xl border border-dashed px-6 py-12 text-center text-sm text-muted-foreground">Preview first. Nothing is issued until you confirm it.</p>
        )}
      </div>
    </div>
  )
}

function ScopeList({ draft, onChange, error }: { draft: RunDraft; onChange: (change: Partial<RunDraft>) => void; error?: string }) {
  const grades = useGrades()
  const classes = useClasses()
  if (draft.kind === 'school') return null
  const active = (classes.data ?? []).filter((c) => c.is_active)
  const list = draft.kind === 'grades' ? (grades.data ?? []).filter((g) => active.some((c) => c.grade_id === g.id)) : active
  const chosen = draft.kind === 'grades' ? draft.gradeIds : draft.classIds

  return (
    <fieldset className="grid gap-2">
      <legend className="sr-only">{scopes[draft.kind]}</legend>
      <div className="grid max-h-56 gap-2 overflow-y-auto rounded-lg border p-3">
        {list.map((item) => (
          <label key={item.id} className="flex items-center gap-2 text-sm">
            <Checkbox checked={chosen.includes(item.id)} onCheckedChange={() => onChange({ [draft.kind === 'grades' ? 'gradeIds' : 'classIds']: toggle(chosen, item.id) })} />
            {item.name}
          </label>
        ))}
      </div>
      <Problem>{error}</Problem>
    </fieldset>
  )
}

function PreviewResult({ input, preview, onIssue, onAdjusted }: { input: RunInput; preview: InvoicePreview; onIssue: (emailGuardians: boolean) => Promise<void>; onAdjusted: () => void }) {
  const count = countOf(preview.to_invoice, 'invoice')
  const [email, setEmail] = useState(false)
  return (
    <>
      <FigureGrid>
        <Figure label="New invoices" value={String(preview.to_invoice)} />
        <Figure label="Total" value={preview.total} />
        <Figure label="Already invoiced" value={String(preview.already_invoiced)} />
        <Figure label="Cannot be invoiced" value={String(preview.problems.length)} />
      </FigureGrid>
      {preview.to_invoice > 0 ? (
        <div className="grid justify-items-start gap-3">
          <label className="flex items-start gap-2 text-sm">
            <Checkbox className="mt-0.5" checked={email} disabled={preview.families_with_email === 0} onCheckedChange={(on) => setEmail(on === true)} />
            <span>
              Email invoices to guardians
              <span className="block text-muted-foreground">
                {preview.families_with_email} of {countOf(preview.families, 'family', 'families')} {preview.families_with_email === 1 ? 'has' : 'have'} an email address. You can also do this later.
              </span>
            </span>
          </label>
          <ConfirmDialog
            trigger={<Button size="lg">Issue {count}</Button>}
            title={`Issue ${count}?`}
            description={
              <>
                <p>
                  {formatKes(preview.total)} in all, dated {formatDate(input.issued_on)}. Each pupil owes it as soon as it is issued.
                </p>
                <p>Invoices cannot be withdrawn. A mistake is corrected with a credit note for each pupil.</p>
                {email && (
                  <>
                    <p className="font-medium text-foreground">{countOf(preview.families_with_email, 'family', 'families')} will be emailed.</p>
                    <EmailWarning />
                  </>
                )}
              </>
            }
            confirmLabel={email ? 'Issue and email' : 'Issue'}
            onConfirm={() => onIssue(email)}
          />
        </div>
      ) : (
        <Alert>
          <AlertTitle>Nobody to invoice</AlertTitle>
          <AlertDescription>{preview.already_invoiced > 0 ? 'Every pupil who can be invoiced already has been.' : 'See the problems below, or choose other classes.'}</AlertDescription>
        </Alert>
      )}
      <ProblemsCard problems={preview.problems} />
      <DifferencesCard differences={preview.differences} termId={input.term_id} onRaised={onAdjusted} />
      <PreviewRows rows={preview.rows} total={preview.to_invoice} />
    </>
  )
}

function RecentRuns({ current, onOpen }: { current: number | null; onOpen: (id: number) => void }) {
  const runs = useInvoiceRuns()
  if (!runs.data || runs.data.data.length === 0) return null
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Runs so far</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="divide-y text-sm">
          {runs.data.data.map((run) => (
            <li key={run.id}>
              <button type="button" className="flex w-full items-center justify-between gap-2 py-2 text-left hover:underline" aria-current={run.id === current || undefined} onClick={() => onOpen(run.id)}>
                <span>
                  {run.term_name}, {formatDate(run.created_at)}
                  <span className="block text-xs text-muted-foreground">
                    {run.invoices_count} invoices, {formatKes(run.total)}
                  </span>
                </span>
                <Badge variant={runStatus[run.status].variant}>{runStatus[run.status].label}</Badge>
              </button>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
