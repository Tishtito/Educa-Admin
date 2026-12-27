import { BackLink } from './BackLink'

export function BackToStructures({ yearId }: { yearId: number | null }) {
  return <BackLink to={`/finance/structures${yearId ? `?year=${yearId}` : ''}`}>Fee structures</BackLink>
}
