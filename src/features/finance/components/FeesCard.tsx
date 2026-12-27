import { Link } from 'react-router'
import { useAuth } from '@/auth/useAuth'
import { QueryState } from '@/components/data/QueryState'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useSubscription } from '@/features/billing/SubscriptionLock'
import { hasModule } from '@/lib/modules'
import { useStudentAccount } from '../ledgerApi'
import { BalanceLine, OpenCharges, RecordPaymentLink, StudentAwards } from './AccountParts'

/**
 * A pupil's fees on their page. Nothing without the Finance add-on and
 * view_finance, and nothing while the subscription has lapsed: that page is
 * outside the lock, and the API would refuse.
 */
export function FeesCard({ studentId }: { studentId: number }) {
  const { can, school } = useAuth()
  const subscription = useSubscription()
  if (!hasModule(school, 'finance') || !can('view_finance') || subscription?.status === 'overdue') return null
  return <Fees studentId={studentId} />
}

function Fees({ studentId }: { studentId: number }) {
  const account = useStudentAccount(studentId)
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Fees</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3">
        <QueryState query={account}>
          {(data) => (
            <>
              <BalanceLine account={data} />
              <OpenCharges account={data} />
            </>
          )}
        </QueryState>
        <StudentAwards studentId={studentId} activeOnly />
        <div className="flex flex-wrap gap-2">
          <RecordPaymentLink studentId={studentId} size="sm" />
          <Button variant="outline" size="sm" asChild>
            <Link to={`/finance/statements?student=${studentId}`}>Statement</Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link to={`/finance/pupils/${studentId}`}>All fees</Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
