import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/lib/api/client'
import type { Student } from '@/lib/api/types'
import { StudentDialog } from './StudentDialog'

const student = {
  id: 7, assessment_no: 'A7', upi: null, first_name: 'Brian', middle_name: null, last_name: 'Kemboi', full_name: 'Brian Kemboi',
  gender: null, date_of_birth: null, guardian_name: 'Mary', guardian_phone: '0712000111', guardian_email: 'mary@example.test', status: 'active',
} as unknown as Student

describe('StudentDialog: guardian email', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(api, 'get').mockResolvedValue([])
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <StudentDialog open onOpenChange={() => {}} student={student} />
      </QueryClientProvider>,
    )
  })

  const save = (email: string) => {
    fireEvent.change(screen.getByLabelText('Guardian email'), { target: { value: email } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  }

  it('shows the one on record and sends a cleared one as null', async () => {
    const patch = vi.spyOn(api, 'patch').mockResolvedValue(student)
    expect(screen.getByLabelText('Guardian email')).toHaveValue('mary@example.test')

    save('')
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/students/7', expect.objectContaining({ guardian_email: null })))
  })

  it('refuses something that is not an email', async () => {
    const patch = vi.spyOn(api, 'patch').mockResolvedValue(student)
    save('mary at example')
    expect(await screen.findByText('Enter a valid email')).toBeInTheDocument()
    expect(patch).not.toHaveBeenCalled()
  })
})
