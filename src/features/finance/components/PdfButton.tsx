import { useState, type ComponentProps } from 'react'
import { Loader2Icon, PrinterIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { requestBlob } from '@/lib/api/client'
import { errorMessage } from '@/lib/api/errors'
import { openBlob } from '@/lib/download'

/** Fetches a PDF with the bearer token and opens it (shares it in the phone apps). */
export function PdfButton({
  path,
  query,
  filename,
  children,
  ...button
}: { path: string; query?: Record<string, number | string | null | undefined>; filename: string } & Pick<ComponentProps<typeof Button>, 'variant' | 'size' | 'children' | 'disabled'>) {
  const [busy, setBusy] = useState(false)

  async function open() {
    setBusy(true)
    try {
      const { blob, filename: named } = await requestBlob(path, { query })
      await openBlob(blob, named ?? filename)
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button type="button" variant="outline" {...button} disabled={busy || button.disabled} onClick={() => void open()}>
      {busy ? <Loader2Icon className="animate-spin" /> : <PrinterIcon />} {children}
    </Button>
  )
}
