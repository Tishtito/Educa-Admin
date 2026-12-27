import { useRef, type ReactNode } from 'react'
import { DownloadIcon, UploadIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Field } from '@/components/data/Field'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { saveBlob } from '@/lib/download'
import { readTable, type ColumnMap, type CsvTable, type ImportField } from '../imports'
import type { RowError } from '../types'
import { FilterSelect } from './FilterSelect'

export interface ImportFile extends CsvTable {
  name: string
}

/** Reads a CSV on this device. Nothing is sent yet. */
export function CsvFileButtons({ aliases, template, templateName, onFile, disabled }: { aliases: Record<string, string>; template: string; templateName: string; onFile: (file: ImportFile) => void; disabled?: boolean }) {
  const input = useRef<HTMLInputElement>(null)

  async function choose(file: File) {
    if (file.size > 2 * 1024 * 1024) return toast.error('That file is too large. Split it into smaller ones.')
    const table = readTable(await file.text(), aliases)
    if (!table) return toast.error('No rows found in that file. Is it a CSV with column headings?')
    onFile({ ...table, name: file.name })
  }

  return (
    <>
      <input
        ref={input}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        aria-label="CSV file"
        onChange={(e) => {
          const selected = e.target.files?.[0]
          if (selected) void choose(selected)
          e.target.value = ''
        }}
      />
      <Button onClick={() => input.current?.click()} disabled={disabled}>
        <UploadIcon /> Choose CSV file
      </Button>
      <Button variant="outline" onClick={() => void saveBlob(new Blob([template], { type: 'text/csv' }), templateName)}>
        <DownloadIcon /> Download a template
      </Button>
      <p className="text-xs text-muted-foreground">In Excel or Google Sheets use File → Save as / Download → CSV.</p>
    </>
  )
}

/** Which column holds what. Guessed from the headings; any can be changed. */
export function ColumnMatcher({ table, fields, map, onChange, disabled }: { table: CsvTable; fields: ImportField[]; map: ColumnMap; onChange: (map: ColumnMap) => void; disabled?: boolean }) {
  const options = table.header.map((heading, index) => ({ value: index + 1, label: heading }))
  return (
    <fieldset className="grid gap-3 sm:grid-cols-2">
      <legend className="mb-2 text-sm font-medium">Columns in your file</legend>
      {fields.map(({ field, label, required }) => {
        const column = map[field]
        const example = column === null ? undefined : table.body.find((cells) => cells[column]?.trim())?.[column]
        return (
          <Field key={field} label={required ? label : `${label} (optional)`} htmlFor={`column-${field}`} hint={example && `e.g. ${example}`}>
            <FilterSelect
              id={`column-${field}`}
              label={label}
              all={required ? 'Choose the column' : 'Not in the file'}
              className="w-full"
              options={options}
              value={column === null ? null : column + 1}
              onChange={(v) => onChange({ ...map, [field]: v === null ? null : Number(v) - 1 })}
              disabled={disabled}
            />
          </Field>
        )
      })}
    </fieldset>
  )
}

export function ImportErrors({ errors, total, valid, lines, fields }: { errors: RowError[]; total: number; valid: number; lines: number[]; fields: ImportField[] }) {
  const byRow = new Map<number, RowError[]>()
  for (const error of errors) byRow.set(error.row, [...(byRow.get(error.row) ?? []), error])
  const labels = Object.fromEntries(fields.map((f) => [f.field, f.label]))
  return (
    <>
      <Alert variant="destructive">
        <AlertTitle>
          {total - valid} of {total} rows need fixing
        </AlertTitle>
        <AlertDescription>Fix them in the spreadsheet and choose the file again. Nothing has been saved.</AlertDescription>
      </Alert>
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-20">Row</TableHead>
              <TableHead>Problems</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {[...byRow.entries()].slice(0, 100).map(([row, problems]) => (
              <TableRow key={row}>
                <TableCell className="tabular-nums">{lines[row - 1] ?? row}</TableCell>
                <TableCell className="text-sm whitespace-normal">
                  {problems.map((e) => (
                    <div key={e.field + e.message}>
                      <Badge variant="outline" className="mr-1.5">
                        {labels[e.field] ?? e.field}
                      </Badge>
                      {e.message}
                    </div>
                  ))}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {byRow.size > 100 && <p className="border-t px-3 py-2 text-xs text-muted-foreground">…and {byRow.size - 100} more rows.</p>}
      </div>
    </>
  )
}

export function PreviewTable({ headings, rows, total }: { headings: string[]; rows: ReactNode[][]; total: number }) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            {headings.map((h) => (
              <TableHead key={h}>{h}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((cells, i) => (
            <TableRow key={i}>
              {cells.map((cell, j) => (
                <TableCell key={headings[j]}>{cell}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {total > rows.length && <p className="border-t px-3 py-2 text-xs text-muted-foreground">…and {total - rows.length} more.</p>}
    </div>
  )
}
