import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axios from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import AccountDetail from '@/app/dashboard/accounts/[id]/page'

vi.mock('axios')

const mockPush = vi.fn()
let mockParams = { id: '1' }

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  useParams: () => mockParams,
}))

// Stable object identity, matching real NextAuth's useSession() — see dashboard-page.test.tsx.
const mockSession = {
  accessToken: 'test-access-token',
  user: { email: 'test@example.com' },
}

vi.mock('next-auth/react', () => ({
  useSession: () => ({ data: mockSession, status: 'authenticated' }),
}))

const connections = [
  {
    id: 1, external_user_id: 'channel-1', platform: 'youtube', username: 'My Channel',
    profile_url: '', avatar_url: '', token_expiration: '', created_at: '2026-08-20T00:00:00Z', updated_at: '',
  },
]

const stats = {
  supported: true,
  display_name: 'My Channel',
  avatar_url: 'https://example.com/avatar.jpg',
  stats: { subscribers: 12480, videos: 96, views: 1204873 },
}

function mockEndpoints({ connectionsData = connections, statsData = stats } = {}) {
  vi.mocked(axios.get).mockImplementation((url: string) => {
    if (url.includes('/stats/')) return Promise.resolve({ data: statsData })
    return Promise.resolve({ data: connectionsData })
  })
}

describe('Account detail page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockParams = { id: '1' }
  })

  it('renders the channel name, platform badge, stats, and insights placeholder', async () => {
    mockEndpoints()

    render(<AccountDetail />)

    expect(await screen.findByText('My Channel')).toBeInTheDocument()
    expect(screen.getByText('YouTube')).toBeInTheDocument()
    expect(screen.getByText('12480')).toBeInTheDocument()
    expect(screen.getByText('96')).toBeInTheDocument()
    expect(screen.getByText('1204873')).toBeInTheDocument()
    expect(screen.getByText(/insights coming soon/i)).toBeInTheDocument()
  })

  it('shows an account-not-found state when the id has no matching connection', async () => {
    mockParams = { id: '999' }
    mockEndpoints()

    render(<AccountDetail />)

    expect(await screen.findByText(/account not found/i)).toBeInTheDocument()
  })

  it('the back link navigates to the dashboard', async () => {
    mockEndpoints()

    const user = userEvent.setup()
    render(<AccountDetail />)

    await screen.findByText('My Channel')
    await user.click(screen.getByText(/back to dashboard/i))

    expect(mockPush).toHaveBeenCalledWith('/dashboard')
  })
})
