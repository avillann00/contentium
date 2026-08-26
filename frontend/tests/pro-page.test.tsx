import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axios from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Pro from '@/app/dashboard/profile/pro/page'

vi.mock('axios')

const mockPush = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}))

// Stable object identity, matching real NextAuth's useSession() — see dashboard-page.test.tsx.
// is_pro is mutated per-test (before render, not during).
let mockSessionData: { accessToken: string, user: { is_pro: boolean } } | null = {
  accessToken: 'test-access-token',
  user: { is_pro: false },
}

vi.mock('next-auth/react', () => ({
  useSession: () => ({ data: mockSessionData, status: mockSessionData ? 'authenticated' : 'unauthenticated' }),
}))

describe('Pro page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockSessionData = { accessToken: 'test-access-token', user: { is_pro: false } }
    window.location.href = ''
  })

  it('shows the upgrade button and description for a non-Pro user', () => {
    render(<Pro />)
    expect(screen.getByText(/become a pro for \$4\.99\/mo/i)).toBeInTheDocument()
  })

  it('renders "already a pro" synchronously for a Pro user — no stale state', () => {
    mockSessionData!.user.is_pro = true
    render(<Pro />)
    // Synchronous assertion (no findBy/waitFor): this is the regression test for the
    // fixed bug where isPro was mirrored into a useEffect(..., []) and could be stale.
    expect(screen.getByText(/you are already a pro/i)).toBeInTheDocument()
  })

  it('redirects to the returned checkout url on success', async () => {
    vi.mocked(axios.post).mockResolvedValueOnce({ data: { url: 'https://checkout.stripe.com/c/pay/cs_test_123' } })

    const user = userEvent.setup()
    render(<Pro />)
    await user.click(screen.getByText(/become a pro for \$4\.99\/mo/i))

    await waitFor(() => expect(window.location.href).toBe('https://checkout.stripe.com/c/pay/cs_test_123'))
    expect(axios.post).toHaveBeenCalledWith(
      'http://localhost:8000/payments/stripe/create-checkout-session/',
      {},
      { headers: { Authorization: 'Bearer test-access-token' } },
    )
  })

  it('shows an inline error (no alert()) if checkout creation fails, and re-enables the button', async () => {
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {})
    vi.mocked(axios.post).mockRejectedValueOnce(new Error('network error'))

    const user = userEvent.setup()
    render(<Pro />)
    await user.click(screen.getByText(/become a pro for \$4\.99\/mo/i))

    expect(await screen.findByText(/unable to start checkout/i)).toBeInTheDocument()
    expect(alertSpy).not.toHaveBeenCalled()
    expect(window.location.href).toBe('')
    expect(screen.getByText(/become a pro for \$4\.99\/mo/i)).toBeEnabled()
  })

  it('shows a sign-in button when there is no session', () => {
    mockSessionData = null
    render(<Pro />)
    expect(screen.getByText(/sign in/i)).toBeInTheDocument()
  })
})
