import { useState } from 'react'
import { useStudentAccounts } from './ledgerApi'
import { automatic, pupilCharges, type PupilCharges, type ShareDraft } from './shares'

/** The pupils a payment is for, their charges, and how it is shared between them. */
export function useShares(initialIds: number[] = []) {
  const [ids, setIds] = useState(initialIds)
  const [draft, setDraft] = useState<ShareDraft>(automatic)
  const accounts = useStudentAccounts(ids)

  const choose = (next: number[]) => setIds([...new Set(next)])
  /** For another payer: nothing typed for the last one carries over. */
  const restart = (next: number[]) => {
    choose(next)
    setDraft(automatic)
  }

  return {
    ids,
    choose,
    restart,
    draft,
    setDraft,
    accounts: accounts.flatMap((a) => (a.data ? [a.data] : [])),
    pupils: accounts.flatMap((a): PupilCharges[] => (a.data ? [pupilCharges(a.data)] : [])),
    ready: accounts.every((a) => a.isSuccess),
    failed: accounts.find((a) => a.isError),
  }
}
