import { render, screen, waitFor } from '@testing-library/react'
import axios from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Profile from '@/app/dashboard/profile/page'

vi.mock('axios')

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}))

// Stable object identity, matching real NextAuth's useSession() — see connections-page.test.tsx.
const mockSession = {
  accessToken: 'test-access-token',
  user: {
    email: 'austin@example.com',
    first_name: 'Austin',
    last_name: 'V',
    username: 'austinv',
    is_pro: false,
  },
}

vi.mock('next-auth/react', () => ({
  useSession: () => ({ data: mockSession, status: 'authenticated' }),
  signOut: vi.fn(),
}))

describe('Profile page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows the plan and, once fetched, the member-since date', async () => {
    // Noon UTC, not midnight — keeps the formatted date stable regardless of the
    // test runner's local timezone (midnight UTC would roll back a day west of UTC).
    vi.mocked(axios.get).mockResolvedValueOnce({
      data: { id: 1, username: 'austinv', email: 'austin@example.com', first_name: 'Austin', last_name: 'V', is_pro: false, created_at: '2026-08-20T12:00:00Z' },
    })

    render(<Profile />)

    expect(screen.getByText('Free')).toBeInTheDocument()
    expect(await screen.findByText('Aug 20, 2026')).toBeInTheDocument()
    expect(axios.get).toHaveBeenCalledWith(
      'http://localhost:8000/users/me/',
      { headers: { Authorization: 'Bearer test-access-token' } },
    )
  })

  it('does not show a member-since field if the fetch fails', async () => {
    vi.mocked(axios.get).mockRejectedValueOnce(new Error('network error'))

    render(<Profile />)

    await waitFor(() => expect(axios.get).toHaveBeenCalled())
    expect(screen.queryByText(/member since/i)).not.toBeInTheDocument()
  })
})
