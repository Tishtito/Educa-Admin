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
import { formatDate, formatKes } from '@/lib/format'
import { BackLink } from '../components/BackLink'
import { ChoiceSelect } from '../components/FilterSelect'
import { ColumnMatcher, CsvFileButtons, ImportErrors, PreviewTable, type ImportFile } from '../components/ImportParts'
import { moneyError } from '../formErrors'
import { guessColumns, MAX_PAYMENT_ROWS, missingColumns, paymentAliases, paymentFields, paymentRows, tooManyRows, type ColumnMap } from '../imports'
import { receiptMethodLabel } from '../labels'
import { usePaymentMutations } from '../ledgerApi'
import type { PaymentImportAnswer, PaymentImportRow, ReceiptMethod } from '../types'

const TEMPLATE = 'Date,Amount,Reference,Assessment No,Payer,Phone\r\n2026-01-15,12500,SAB12CD345,GAT-101,Jane Test,0700000000\r\n'

export function PaymentImportPage() {
  const navigate = useNavigate()
  const { importRows } = usePaymentMutations()
  const [file, setFile] = useState<ImportFile | null>(null)
  const [map, setMap] = useState<ColumnMap>({})
  const [method, setMethod] = useState<ReceiptMethod | null>(null)
  const [answer, setAnswer] = useState<PaymentImportAnswer | null>(null)

  const sent = file ? paymentRows(file, map) : null
  const missing = file ? missingColumns(map, paymentFields) : []
  const tooMany = sent && tooManyRows(sent.rows.length, MAX_PAYMENT_ROWS)
  const ready = sent !== null && sent.rows.length > 0 && missing.length === 0 && !tooMany && method !== null
  const clean = answer !== null && answer.errors.length === 0 && answer.total > 0

  async function send(dryRun: boolean) {
    if (!ready || !sent || !method) return
    try {
      const result = await importRows.mutateAsync({ dry_run: dryRun, method, rows: sent.rows })
      setAnswer(result)
      if (result.committed) {
        toast.success(`${result.created} payments recorded.`)
        navigate(result.unidentified.length > 0 ? '/finance/payments?view=unidentified' : '/finance/payments', { replace: true })
      } else if (!dryRun) toast.error('Something changed since the check. Nothing was saved.')
    } catch (error) {
      toast.error(dryRun && error instanceof Error ? error.message : moneyError(error, 'the payments list'))
    }
  }

  return (
    <>
      <BackLink to="/finance/payments">Payments</BackLink>
      <PageHeader title="Import a statement" description="Record payments from an M-Pesa or bank statement saved as CSV. Nothing is saved until every row is correct and you press Import." />
      <div className="grid gap-4 lg:grid-cols-[22rem_1fr]">
        <Card className="self-start">
          <CardHeader>
            <CardTitle className="text-base">1. Choose a file</CardTitle>
            <CardDescription>
              Each payment needs a date, an amount and its own reference, at most {MAX_PAYMENT_ROWS} payments a file. A pupil’s assessment number puts the money on their fees. Without one, the payment is
              recorded as unidentified.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            <CsvFileButtons
              aliases={paymentAliases}
              template={TEMPLATE}
              templateName="elimupass-payments-template.csv"
              disabled={importRows.isPending}
              onFile={(chosen) => {
                setFile(chosen)
                setMap(guessColumns(chosen.header, paymentFields, paymentAliases))
                setAnswer(null)
              }}
            />
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="text-base">2. Check and import</CardTitle>
            <CardDescription>{file && sent ? `${file.name} · ${sent.rows.length} payments` : 'Choose a file first.'}</CardDescription>
          </CardHeader>
          {file && sent && (
            <CardContent className="grid gap-4">
              <Field label="How these were paid" htmlFor="import-method" className="grid max-w-64 gap-1.5">
                <ChoiceSelect id="import-method" options={receiptMethodLabel} value={method} onChange={(m) => (setMethod(m), setAnswer(null))} placeholder="Choose" />
              </Field>
              <ColumnMatcher table={file} fields={paymentFields} map={map} onChange={(next) => (setMap(next), setAnswer(null))} disabled={importRows.isPending} />
              {missing.length > 0 && <p className="text-sm text-muted-foreground">Choose the column for: {missing.join(', ')}.</p>}
              {map.amount !== null && sent.skipped > 0 && <p className="text-xs text-muted-foreground">{sent.skipped} lines with no money received are left out.</p>}
              {tooMany && (
                <Alert variant="destructive">
                  <AlertTitle>Too many payments for one file</AlertTitle>
                  <AlertDescription>{tooMany}</AlertDescription>
                </Alert>
              )}
              {importRows.isPending && (
                <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
                  <Loader2Icon className="size-4 animate-spin" /> {clean ? 'Importing…' : 'Checking…'}
                </p>
              )}
              {answer && answer.errors.length > 0 && <ImportErrors errors={answer.errors} total={answer.total} valid={answer.valid} lines={sent.lines} fields={paymentFields} />}
              {clean && (
                <>
                  <Alert>
                    <CheckCircle2Icon />
                    <AlertTitle>All {answer.total} payments look right</AlertTitle>
                    <AlertDescription>
                      {answer.unidentified.length === 0 ? 'Every one has its pupil.' : `${answer.unidentified.length} will be recorded as unidentified, because no pupil has the number given. You can name the pupil afterwards.`}
                    </AlertDescription>
                  </Alert>
                  {answer.unidentified.length > 0 && <Rows title="Will be unidentified" rows={answer.unidentified.slice(0, 100)} total={answer.unidentified.length} />}
                  <Rows title="All payments" rows={answer.preview} total={answer.total} />
                </>
              )}
            </CardContent>
          )}
          {file && (
            <CardFooter className="justify-end gap-2">
              {!clean && (
                <Button onClick={() => void send(true)} disabled={!ready || importRows.isPending}>
                  Check the file
                </Button>
              )}
              {clean && (
                <ConfirmDialog
                  trigger={
                    <Button disabled={importRows.isPending}>
                      <UploadIcon /> Import {answer.total} payments
                    </Button>
                  }
                  title={`Record ${answer.total} payments?`}
                  description="They pay the pupils’ oldest charges at once. A payment cannot be edited afterwards, only reversed with approval."
                  confirmLabel="Import"
                  onConfirm={() => send(false)}
                />
              )}
            </CardFooter>
          )}
        </Card>
      </div>
    </>
  )
}

const Rows = ({ title, rows, total }: { title: string; rows: PaymentImportRow[]; total: number }) => (
  <div className="grid gap-1.5">
    <h3 className="text-sm font-medium">{title}</h3>
    <PreviewTable
      headings={['Received', 'Amount', 'Reference', 'Pupil', 'Payer']}
      rows={rows.map((r) => [formatDate(r.received_on), formatKes(r.amount), r.reference, r.student?.full_name ?? (r.assessment_no ? `Not found: ${r.assessment_no}` : '—'), r.payer_name ?? '—'])}
      total={total}
    />
  </div>
)
