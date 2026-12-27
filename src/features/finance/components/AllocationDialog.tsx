import { useState } from 'react'
import { toast } from 'sonner'
import { FormDialog } from '@/components/data/FormDialog'
import { ErrorPanel, QueryState } from '@/components/data/QueryState'
import { Button } from '@/components/ui/button'
import { ApiError, errorMessage } from '@/lib/api/errors'
import { allocationChoices } from '../allocation'
import { usePaymentMutations, useSponsor, useStudentAccount } from '../ledgerApi'
import { formatCents } from '../money'
import { apiPickErrors, applicationsInput, linesInput, pickErrors } from '../shares'
import type { PaymentSplit } from '../types'
import { ChargePicker } from './ChargePicker'

/** Changes what one share of a payment pays. */
export function AllocationDialog({ split, onClose }: { split: PaymentSplit; onClose: () => void }) {
  const account = useStudentAccount(split.student?.id ?? null)
  const sponsor = useSponsor(split.sponsor?.id ?? null)

  if (split.sponsor) return <QueryState query={sponsor} loading={null}>{(data) => <Editor split={split} choices={allocationChoices(split, { applications: data.applications })} onClose={onClose} />}</QueryState>
  if (account.isError) return <ErrorPanel error={account.error} />
  return <QueryState query={account} loading={null}>{(data) => <Editor split={split} choices={allocationChoices(split, { lines: data.open_lines })} onClose={onClose} />}</QueryState>
}

function Editor({ split, choices, onClose }: { split: PaymentSplit; choices: ReturnType<typeof allocationChoices>; onClose: () => void }) {
  const { allocate } = usePaymentMutations()
  // Kept from when it opened, so a refetch does not move the figures being typed against.
  const [{ charges, available, picks: before }] = useState(choices)
  const [picks, setPicks] = useState(before)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const sponsor = split.sponsor !== null

  async function submit() {
    const found = pickErrors(picks, charges, available, 'this share')
    setErrors(found)
    if (Object.keys(found).length > 0) return
    const allocations = sponsor ? applicationsInput(picks, charges) : linesInput(picks, charges)
    try {
      await allocate.mutateAsync({ splitId: split.id, allocations })
      toast.success('Changed.')
      onClose()
    } catch (error) {
      const sent = allocations.map((a) => ('line_id' in a ? a.line_id : a.application_id))
      const placed = error instanceof ApiError && error.isValidation ? apiPickErrors('allocations', error.fieldErrors, sent) : {}
      setErrors(placed)
      if (Object.keys(placed).length === 0) toast.error(errorMessage(error))
    }
  }

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`What ${split.student?.full_name ?? split.sponsor?.name}’s ${formatCents(available)} pays`}
      description={
        sponsor
          ? 'What you do not place is held for the sponsor. With nothing placed, their oldest amounts are paid.'
          : 'What you do not place pays the oldest charge. What is left after that is held in advance.'
      }
      busy={allocate.isPending}
      onSubmit={() => void submit()}
    >
      {charges.length === 0 ? (
        <p className="text-sm text-muted-foreground">There is nothing owed to place it on.</p>
      ) : (
        <>
          <ChargePicker charges={charges} picks={picks} errors={errors} dateLabel={sponsor ? 'awarded' : 'due'} onPick={(id, text) => setPicks((all) => ({ ...all, [id]: text }))} />
          <Button type="button" variant="ghost" size="sm" className="justify-self-start" onClick={() => (setPicks({}), setErrors({}))}>
            Clear all
          </Button>
        </>
      )}
    </FormDialog>
  )
}
