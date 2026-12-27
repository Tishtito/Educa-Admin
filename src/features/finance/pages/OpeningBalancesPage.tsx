import { useState } from 'react'
import { useNavigate } from 'react-router'
import { CheckCircle2Icon, Loader2Icon, UploadIcon } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/data/ConfirmDialog'
import { Field } from '@/components/data/Field'
import { PageHeader } from '@/components/data/PageHeader'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useAcademicYears } from '@/features/reference/api'
import { formatKes } from '@/lib/format'
import { BackLink } from '../components/BackLink'
import { ColumnMatcher, CsvFileButtons, ImportErrors, PreviewTable, type ImportFile } from '../components/ImportParts'
import { YearSelect } from '../components/YearSelect'
import { schoolToday } from '../dates'
import { moneyError, placeErrors } from '../formErrors'
import { ApiError } from '@/lib/api/errors'
import { guessColumns, MAX_OPENING_ROWS, missingColumns, openingAliases, openingFields, openingRows, tooManyRows, type ColumnMap } from '../imports'
import { useImportOpeningBalances } from '../ledgerApi'
import type { ImportAnswer, OpeningBalancePreview } from '../types'

const TEMPLATE = 'Assessment No,Balance\r\nGAT-101,12500\r\nGAT-102,-300\r\n'

/** What pupils owed before the school used this module. */
export function OpeningBalancesPage() {
  const navigate = useNavigate()
  const years = useAcademicYears()
  const importRows = useImportOpeningBalances()
  const [file, setFile] = useState<ImportFile | null>(null)
  const [map, setMap] = useState<ColumnMap>({})
  const [chosenYear, setYear] = useState<number | null>(null)
  const [asOf, setAsOf] = useState(schoolToday())
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [answer, setAnswer] = useState<ImportAnswer<OpeningBalancePreview> | null>(null)
  const yearId = chosenYear ?? (years.data?.find((y) => y.is_current) ?? years.data?.[0])?.id ?? null

  const sent = file ? openingRows(file, map) : null
  const missing = file ? missingColumns(map, openingFields) : []
  const tooMany = sent && tooManyRows(sent.rows.length, MAX_OPENING_ROWS)
  const ready = sent !== null && missing.length === 0 && !tooMany && yearId !== null
  const clean = answer !== null && answer.errors.length === 0 && answer.total > 0

  async function send(dryRun: boolean) {
    if (!ready || !sent || yearId === null) return
    setErrors({})
    try {
      const result = await importRows.mutateAsync({ academic_year_id: yearId, as_of: asOf, dry_run: dryRun, rows: sent.rows })
      setAnswer(result)
      if (result.committed) {
        toast.success(`${result.created} balances brought forward.`)
        navigate('/finance/invoices?type=opening_balance', { replace: true })
      } else if (!dryRun) toast.error('Something changed since the check. Nothing was saved.')
    } catch (error) {
      if (error instanceof ApiError && error.isValidation) setErrors(placeErrors(error, ['academic_year_id', 'as_of']))
      else toast.error(dryRun && error instanceof Error ? error.message : moneyError(error, 'the invoices list'))
    }
  }

  return (
    <>
      <BackLink to="/finance/invoices">Invoices</BackLink>
      <PageHeader title="Balances brought forward" description="What pupils owed, or had paid ahead, before you started using finance here. Once for each pupil and year." />
      <div className="grid gap-4 lg:grid-cols-[22rem_1fr]">
        <Card className="self-start">
          <CardHeader>
            <CardTitle className="text-base">1. Choose a file</CardTitle>
            <CardDescription>Two columns: the pupil’s assessment number and their balance. A negative balance means the family has paid ahead. Pupils with no balance can be left out.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            <Field label="Academic year" htmlFor="opening-year" error={errors.academic_year_id}>
              <YearSelect id="opening-year" className="w-full" years={years.data ?? []} value={yearId} onChange={(id) => (setYear(id), setAnswer(null))} />
            </Field>
            <Field label="As of" htmlFor="opening-date" error={errors.as_of} hint="The day the balances were taken. They count as due from this day.">
              <Input id="opening-date" type="date" max={schoolToday()} value={asOf} onChange={(e) => (setAsOf(e.target.value), setAnswer(null))} />
            </Field>
            <CsvFileButtons
              aliases={openingAliases}
              template={TEMPLATE}
              templateName="elimupass-balances-template.csv"
              disabled={importRows.isPending}
              onFile={(chosen) => {
                setFile(chosen)
                setMap(guessColumns(chosen.header, openingFields, openingAliases))
                setAnswer(null)
              }}
            />
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="text-base">2. Check and import</CardTitle>
            <CardDescription>{file && sent ? `${file.name} · ${sent.rows.length} rows` : 'Nothing is saved until every row is correct and you press Import.'}</CardDescription>
          </CardHeader>
          {file && sent && (
            <CardContent className="grid gap-4">
              <ColumnMatcher table={file} fields={openingFields} map={map} onChange={(next) => (setMap(next), setAnswer(null))} disabled={importRows.isPending} />
              {missing.length > 0 && <p className="text-sm text-muted-foreground">Choose the column for: {missing.join(', ')}.</p>}
              {tooMany && (
                <Alert variant="destructive">
                  <AlertTitle>Too many rows for one file</AlertTitle>
                  <AlertDescription>{tooMany}</AlertDescription>
                </Alert>
              )}
              {importRows.isPending && (
                <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
                  <Loader2Icon className="size-4 animate-spin" /> {clean ? 'Importing…' : 'Checking…'}
                </p>
              )}
              {answer && answer.errors.length > 0 && <ImportErrors errors={answer.errors} total={answer.total} valid={answer.valid} lines={sent.lines} fields={openingFields} />}
              {clean && (
                <>
                  <Alert>
                    <CheckCircle2Icon />
                    <AlertTitle>All {answer.total} rows look right</AlertTitle>
                    <AlertDescription>Check the preview, then import.</AlertDescription>
                  </Alert>
                  <PreviewTable
                    headings={['Assessment no.', 'Pupil', 'Class', 'Balance']}
                    rows={answer.preview.map((r) => [r.assessment_no, r.student?.full_name ?? '—', r.student?.class_name ?? '—', r.amount !== null && r.amount < 0 ? `${formatKes(-r.amount)} paid ahead` : formatKes(r.amount)])}
                    total={answer.total}
                  />
                </>
              )}
            </CardContent>
          )}
          {file && (
            <CardFooter className="justify-end">
              {clean ? (
                <ConfirmDialog
                  trigger={
                    <Button disabled={importRows.isPending}>
                      <UploadIcon /> Import {answer.total} balances
                    </Button>
                  }
                  title={`Bring forward ${answer.total} balances?`}
                  description="They cannot be edited afterwards. A wrong one is corrected with a debit or credit note."
                  confirmLabel="Import"
                  onConfirm={() => send(false)}
                />
              ) : (
                <Button onClick={() => void send(true)} disabled={!ready || importRows.isPending}>
                  Check the file
                </Button>
              )}
            </CardFooter>
          )}
        </Card>
      </div>
    </>
  )
}
