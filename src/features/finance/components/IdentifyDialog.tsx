import { useState } from 'react'
import { toast } from 'sonner'
import { FormDialog } from '@/components/data/FormDialog'
import { ApiError, errorMessage } from '@/lib/api/errors'
import { usePaymentMutations } from '../ledgerApi'
import { formatCents, toCents } from '../money'
import { apiShareErrors, shareErrors, splitsInput, type ShareErrors } from '../shares'
import type { PaymentDetail } from '../types'
import { useShares } from '../useShares'
import { PupilShares } from './PupilShares'

/** Says whose unidentified money is. Some of it may stay unidentified. */
export function IdentifyDialog({ payment, onClose }: { payment: PaymentDetail; onClose: () => void }) {
  const { identify } = usePaymentMutations()
  const shares = useShares()
  const [errors, setErrors] = useState<ShareErrors>({})
  const cents = toCents(payment.unidentified)

  async function submit() {
    const found = shareErrors(cents, shares.pupils, shares.draft)
    const splits = Object.keys(found).length === 0 ? splitsInput(cents, shares.pupils, shares.draft) : []
    setErrors(splits.length === 0 && Object.keys(found).length === 0 ? { all: 'Add the pupil it is for, and an amount.' } : found)
    if (splits.length === 0) return
    try {
      await identify.mutateAsync({ id: payment.id, splits })
      toast.success('Identified. The pupils’ charges are paid from it.')
      onClose()
    } catch (error) {
      const placed = error instanceof ApiError && error.isValidation ? apiShareErrors(error.fieldErrors, splits) : {}
      setErrors(placed)
      if (Object.keys(placed).length === 0) toast.error(errorMessage(error))
    }
  }

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Whose is ${formatCents(cents)}?`}
      description={`${[payment.payer_name, payment.payer_phone, payment.reference].filter(Boolean).join(' · ') || payment.number}. It pays the pupils’ oldest charges from today.`}
      submitLabel="Save"
      busy={identify.isPending || !shares.ready}
      onSubmit={() => void submit()}
    >
      <PupilShares shares={shares} cents={cents} errors={errors} />
    </FormDialog>
  )
}
