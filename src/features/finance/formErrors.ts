import { toast } from 'sonner'
import { ApiError, errorMessage } from '@/lib/api/errors'

/**
 * What to show beside the fields of a form kept in useState. Only the named
 * fields are placed; any other validation message, and every other failure, is
 * a toast, so nothing the API says is lost.
 */
export function placeErrors(error: unknown, fields: string[]): Record<string, string> {
  if (!(error instanceof ApiError) || !error.isValidation) {
    toast.error(errorMessage(error))
    return {}
  }
  const placed: Record<string, string> = {}
  const rest: string[] = []
  for (const [key, [message]] of Object.entries(error.fieldErrors)) {
    if (!message) continue
    if (fields.includes(key)) placed[key] = message
    else rest.push(message)
  }
  if (rest.length > 0) toast.error([...new Set(rest)].join(' '))
  else if (Object.keys(placed).length === 0) toast.error(error.message)
  return placed
}

/** Nobody knows whether a money request that got no answer was saved. */
export const moneyError = (error: unknown, where: string) =>
  error instanceof ApiError && (error.isNetwork || error.status >= 500) ? `${error.message} It may have been saved: check ${where} before you try again.` : errorMessage(error)
