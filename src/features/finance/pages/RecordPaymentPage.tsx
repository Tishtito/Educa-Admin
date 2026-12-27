import { useSearchParams } from 'react-router'
import { PageHeader } from '@/components/data/PageHeader'
import { QueryState } from '@/components/data/QueryState'
import { BackLink } from '../components/BackLink'
import { PaymentForm } from '../components/PaymentForm'
import { useGuardian, useStudentAccount } from '../ledgerApi'

/** ?student=, ?guardian= or ?sponsor= fills in who it is about. */
export function RecordPaymentPage() {
  const [params] = useSearchParams()
  const id = (name: string) => Number(params.get(name)) || null
  const [studentId, guardianId, sponsorId] = [id('student'), id('guardian'), id('sponsor')]

  return (
    <>
      <BackLink to="/finance/payments">Payments</BackLink>
      <PageHeader title="Record a payment" description="Money received in cash, by M-Pesa, at the bank or by cheque." />
      {studentId ? <ForPupil studentId={studentId} /> : guardianId ? <ForGuardian guardianId={guardianId} /> : <PaymentForm sponsorId={sponsorId} />}
    </>
  )
}

/** For this pupil only; their guardian is filled in and the other pupils are one tap away. */
function ForPupil({ studentId }: { studentId: number }) {
  const account = useStudentAccount(studentId)
  return <QueryState query={account}>{(data) => (data.guardian ? <ForGuardian guardianId={data.guardian.id} pupilIds={[studentId]} /> : <PaymentForm pupilIds={[studentId]} />)}</QueryState>
}

function ForGuardian({ guardianId, pupilIds }: { guardianId: number; pupilIds?: number[] }) {
  const guardian = useGuardian(guardianId)
  return <QueryState query={guardian}>{(data) => <PaymentForm guardian={data} pupilIds={pupilIds} />}</QueryState>
}
