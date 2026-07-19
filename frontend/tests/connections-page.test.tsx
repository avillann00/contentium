import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axios from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Connections from '@/app/dashboard/profile/connections/page'

vi.mock('axios')

const mockPush = vi.fn()
const mockReplace = vi.fn()
// Stable object identity, matching real Next.js's useRouter() — a fresh object
// literal here would make the page's `useEffect(..., [router])` re-fire every
// render and loop forever whenever the effect also calls setState.
const mockRouter = { push: mockPush, replace: mockReplace }
let mockSearchParams = new URLSearchParams()

vi.mock('next/navigation', () => ({
  useRouter: () => mockRouter,
  useSearchParams: () => mockSearchParams,
}))

vi.mock('next-auth/react', () => ({
  useSession: () => ({
    data: { accessToken: 'test-access-token', user: { email: 'test@example.com' } },
    status: 'authenticated',
  }),
}))

describe('Connections page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockSearchParams = new URLSearchParams()
    window.location.href = ''
  })

  it('renders all five platform buttons', () => {
    render(<Connections />)
    expect(screen.getByText('Youtube')).toBeInTheDocument()
    expect(screen.getByText('TikTok')).toBeInTheDocument()
    expect(screen.getByText('X')).toBeInTheDocument()
    expect(screen.getByText('Instagram')).toBeInTheDocument()
    expect(screen.getByText('Facebook')).toBeInTheDocument()
  })

  it('only enables the TikTok and Youtube buttons — the rest are not built yet', () => {
    render(<Connections />)
    expect(screen.getByText('TikTok').closest('button')).toBeEnabled()
    expect(screen.getByText('Youtube').closest('button')).toBeEnabled()
    expect(screen.getByText('X').closest('button')).toBeDisabled()
    expect(screen.getByText('Instagram').closest('button')).toBeDisabled()
    expect(screen.getByText('Facebook').closest('button')).toBeDisabled()
  })

  it('clicking TikTok calls the initiate endpoint with the bearer token and redirects to the authorize URL', async () => {
    vi.mocked(axios.get).mockResolvedValueOnce({
      data: { authorize_url: 'https://www.tiktok.com/v2/auth/authorize/?state=abc' },
    })

    const user = userEvent.setup()
    render(<Connections />)
    await user.click(screen.getByText('TikTok').closest('button')!)

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledWith(
        'http://localhost:8000/socials/connect/tiktok/initiate/',
        { headers: { Authorization: 'Bearer test-access-token' } },
      )
    })
    expect(window.location.href).toBe('https://www.tiktok.com/v2/auth/authorize/?state=abc')
  })

  it('shows an error message if the initiate call fails, without navigating away', async () => {
    vi.mocked(axios.get).mockRejectedValueOnce(new Error('network error'))

    const user = userEvent.setup()
    render(<Connections />)
    await user.click(screen.getByText('TikTok').closest('button')!)

    expect(screen.getByText(/unable to start tiktok connection/i)).toBeInTheDocument()
    expect(window.location.href).toBe('')
  })

  it('shows a success message when redirected back with ?connected=tiktok', () => {
    mockSearchParams = new URLSearchParams('connected=tiktok')
    render(<Connections />)
    expect(screen.getByText(/tiktok connected successfully/i)).toBeInTheDocument()
    expect(mockReplace).toHaveBeenCalledWith('/dashboard/profile/connections')
  })

  it('shows an error message when redirected back with ?error=...', () => {
    mockSearchParams = new URLSearchParams('error=tiktok_failed')
    render(<Connections />)
    expect(screen.getByText(/something went wrong/i)).toBeInTheDocument()
  })

  it('clicking Youtube calls the initiate endpoint with the bearer token and redirects to the authorize URL', async () => {
    vi.mocked(axios.get).mockResolvedValueOnce({
      data: { authorize_url: 'https://accounts.google.com/o/oauth2/v2/auth?state=abc' },
    })

    const user = userEvent.setup()
    render(<Connections />)
    await user.click(screen.getByText('Youtube').closest('button')!)

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledWith(
        'http://localhost:8000/socials/connect/youtube/initiate/',
        { headers: { Authorization: 'Bearer test-access-token' } },
      )
    })
    expect(window.location.href).toBe('https://accounts.google.com/o/oauth2/v2/auth?state=abc')
  })

  it('shows an error message if the Youtube initiate call fails, without navigating away', async () => {
    vi.mocked(axios.get).mockRejectedValueOnce(new Error('network error'))

    const user = userEvent.setup()
    render(<Connections />)
    await user.click(screen.getByText('Youtube').closest('button')!)

    expect(screen.getByText(/unable to start youtube connection/i)).toBeInTheDocument()
    expect(window.location.href).toBe('')
  })

  it('shows a success message when redirected back with ?connected=youtube', () => {
    mockSearchParams = new URLSearchParams('connected=youtube')
    render(<Connections />)
    expect(screen.getByText(/youtube connected successfully/i)).toBeInTheDocument()
    expect(mockReplace).toHaveBeenCalledWith('/dashboard/profile/connections')
  })
})
