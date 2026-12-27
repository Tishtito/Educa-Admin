import { useState } from 'react'
import { DownloadIcon, FileStackIcon, Loader2Icon, TriangleAlertIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { requestBlob } from '@/lib/api/client'
import { errorMessage } from '@/lib/api/errors'
import { saveBlob } from '@/lib/download'
import { useCreatePrintBatch, usePrintBatch, type PrintInput } from '../ledgerApi'

/** Many pages as one PDF, built by a queue worker: starts the batch, polls it, then offers the download. */
export function PrintBatchButton({ input, label, filename, disabled }: { input: PrintInput | null; label: string; filename: string; disabled?: boolean }) {
  const [batchId, setBatchId] = useState<number | null>(null)
  const [downloading, setDownloading] = useState(false)
  const create = useCreatePrintBatch()
  const batch = usePrintBatch(batchId)
  const status = batch.data?.status

  // A batch belongs to what was chosen when it was made.
  const key = JSON.stringify(input)
  const [batchFor, setBatchFor] = useState(key)
  if (batchFor !== key) {
    setBatchFor(key)
    setBatchId(null)
  }

  async function start() {
    if (!input) return
    try {
      setBatchId((await create.mutateAsync(input)).id)
    } catch (error) {
      toast.error(errorMessage(error))
    }
  }

  async function download() {
    setDownloading(true)
    try {
      const { blob } = await requestBlob(`/finance/print-batches/${batchId}/download`)
      await saveBlob(blob, filename)
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setDownloading(false)
    }
  }

  if (status === 'completed') {
    return (
      <Button type="button" onClick={() => void download()} disabled={downloading}>
        {downloading ? <Loader2Icon className="animate-spin" /> : <DownloadIcon />} Download {batch.data?.documents_count ?? ''} as PDF
      </Button>
    )
  }

  if (create.isPending || status === 'queued' || status === 'running') {
    return (
      <Button type="button" disabled>
        <Loader2Icon className="animate-spin" /> {status === 'running' ? 'Building PDF…' : 'Queued…'}
      </Button>
    )
  }

  const failure = status === 'failed' ? (batch.data?.error ?? 'It could not be made.') : batch.isError ? errorMessage(batch.error) : null
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" variant="outline" disabled={disabled || !input} onClick={() => void start()}>
        <FileStackIcon /> {failure ? 'Try again' : label}
      </Button>
      {failure && (
        <span className="inline-flex items-center gap-1 text-xs text-destructive" role="alert">
          <TriangleAlertIcon className="size-3.5 shrink-0" /> {failure}
        </span>
      )}
    </div>
  )
}
