import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axios from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Dashboard from '@/app/dashboard/page'

vi.mock('axios')

const mockPush = vi.fn()
const mockRouter = { push: mockPush }

vi.mock('next/navigation', () => ({
  useRouter: () => mockRouter,
}))

// Stable object identity, matching real NextAuth's useSession() — a fresh object
// literal here would make the page's `useEffect(..., [session])` re-fire every
// render (since it triggers its own setState), exhausting mockResolvedValueOnce queues.
const mockSession = {
  accessToken: 'test-access-token',
  user: { email: 'test@example.com' },
}

vi.mock('next-auth/react', () => ({
  useSession: () => ({ data: mockSession, status: 'authenticated' }),
}))

// SectionCard fetches its own stats independently — tested separately in
// section-card.test.tsx. Here we only care about the dashboard's filtering logic.
vi.mock('@/app/components/SectionCard', () => ({
  default: (connection: { id: number, platform: string, username: string }) => (
    <div data-testid="section-card">{connection.platform} — {connection.username}</div>
  ),
}))

const connections = [
  { id: 1, external_user_id: 'a', platform: 'youtube', username: 'My Channel', profile_url: '', avatar_url: '', token_expiration: '', created_at: '', updated_at: '' },
  { id: 2, external_user_id: 'b', platform: 'tiktok', username: 'Another Account', profile_url: '', avatar_url: '', token_expiration: '', created_at: '', updated_at: '' },
]

describe('Dashboard page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders all connections when the search is empty', async () => {
    vi.mocked(axios.get).mockResolvedValueOnce({ data: connections })

    render(<Dashboard />)

    expect(await screen.findAllByTestId('section-card')).toHaveLength(2)
  })

  it('filters connections by platform as you type', async () => {
    vi.mocked(axios.get).mockResolvedValueOnce({ data: connections })

    const user = userEvent.setup()
    render(<Dashboard />)
    await screen.findAllByTestId('section-card')

    await user.type(screen.getByPlaceholderText(/search your connected accounts/i), 'tiktok')

    const cards = screen.getAllByTestId('section-card')
    expect(cards).toHaveLength(1)
    expect(cards[0]).toHaveTextContent('Another Account')
  })

  it('filters connections by username as you type', async () => {
    vi.mocked(axios.get).mockResolvedValueOnce({ data: connections })

    const user = userEvent.setup()
    render(<Dashboard />)
    await screen.findAllByTestId('section-card')

    await user.type(screen.getByPlaceholderText(/search your connected accounts/i), 'my channel')

    const cards = screen.getAllByTestId('section-card')
    expect(cards).toHaveLength(1)
    expect(cards[0]).toHaveTextContent('My Channel')
  })

  it('shows a distinct message when a search has no matches', async () => {
    vi.mocked(axios.get).mockResolvedValueOnce({ data: connections })

    const user = userEvent.setup()
    render(<Dashboard />)
    await screen.findAllByTestId('section-card')

    await user.type(screen.getByPlaceholderText(/search your connected accounts/i), 'nonexistent')

    expect(screen.getByText(/no accounts match/i)).toBeInTheDocument()
    expect(screen.queryByTestId('section-card')).not.toBeInTheDocument()
  })

  it('shows the connect-to-get-started state when there are zero connections, not the search bar', async () => {
    vi.mocked(axios.get).mockResolvedValueOnce({ data: [] })

    render(<Dashboard />)

    expect(await screen.findByText(/connect your accounts to get started/i)).toBeInTheDocument()
    expect(screen.queryByPlaceholderText(/search your connected accounts/i)).not.toBeInTheDocument()
  })
})
