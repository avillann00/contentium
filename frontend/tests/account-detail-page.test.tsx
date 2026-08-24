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
// user.is_pro is mutated per-test (before render, not during) to exercise both tiers.
const mockSession = {
  accessToken: 'test-access-token',
  user: { email: 'test@example.com', is_pro: false },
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

const insights = [
  { id: 'subscriber_change', tone: 'positive', message: '+10 subscribers since your last check-in (up 10.0%).' },
]

const forecasts = [
  { metric: 'subscribers', points: [{ snapshot_date: '2026-08-21', value: 130, tier: 'naive', confidence: null }] },
  { metric: 'videos', points: [] },
  { metric: 'views', points: [] },
]

function mockEndpoints({
  connectionsData = connections,
  statsData = stats,
  historyData = [] as unknown[],
  insightsData = insights as unknown[],
  forecastData = forecasts as unknown[],
} = {}) {
  vi.mocked(axios.get).mockImplementation((url: string) => {
    if (url.includes('/history/')) return Promise.resolve({ data: historyData })
    if (url.includes('/forecast/')) return Promise.resolve({ data: forecastData })
    if (url.includes('/insights/')) return Promise.resolve({ data: insightsData })
    if (url.includes('/stats/')) return Promise.resolve({ data: statsData })
    return Promise.resolve({ data: connectionsData })
  })
}

describe('Account detail page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockParams = { id: '1' }
    mockSession.user.is_pro = false
  })

  it('renders the channel name, platform badge, and stats', async () => {
    mockEndpoints()

    render(<AccountDetail />)

    expect(await screen.findByText('My Channel')).toBeInTheDocument()
    expect(screen.getByText('YouTube')).toBeInTheDocument()
    expect(screen.getByText('12480')).toBeInTheDocument()
    expect(screen.getByText('96')).toBeInTheDocument()
    expect(screen.getByText('1204873')).toBeInTheDocument()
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

  it('shows an upgrade CTA instead of insights for non-Pro users, and never calls /insights/ or /forecast/', async () => {
    mockSession.user.is_pro = false
    mockEndpoints()

    render(<AccountDetail />)

    expect(await screen.findByText(/unlock performance insights/i)).toBeInTheDocument()
    expect(screen.getByText('Go Pro')).toBeInTheDocument()
    expect(vi.mocked(axios.get).mock.calls.some(([url]) => String(url).includes('/insights/'))).toBe(false)
    expect(vi.mocked(axios.get).mock.calls.some(([url]) => String(url).includes('/forecast/'))).toBe(false)
  })

  it('fetches and renders real insight messages for Pro users', async () => {
    mockSession.user.is_pro = true
    mockEndpoints()

    render(<AccountDetail />)

    expect(await screen.findByText(/\+10 subscribers since your last check-in/i)).toBeInTheDocument()
    expect(screen.queryByText(/unlock performance insights/i)).not.toBeInTheDocument()
  })

  it('overlays forecast points on the trend chart for Pro users', async () => {
    mockSession.user.is_pro = true
    mockEndpoints({
      historyData: [
        { snapshot_date: '2026-08-20', stats: { subscribers: 100, videos: 5, views: 5000 } },
        { snapshot_date: '2026-08-21', stats: { subscribers: 110, videos: 5, views: 5500 } },
      ],
    })

    render(<AccountDetail />)

    expect(await screen.findByText(/dashed points are a forecast, not confirmed data/i)).toBeInTheDocument()
  })

  it('renders the empty-history state per chart without throwing when there are zero snapshots', async () => {
    mockEndpoints({ historyData: [] })

    render(<AccountDetail />)

    await screen.findByText('My Channel')
    expect(screen.getAllByText(/no history yet/i)).toHaveLength(3)
  })

  it('renders a real chart (not the empty/single-point state) with two or more snapshots', async () => {
    mockEndpoints({
      historyData: [
        { snapshot_date: '2026-08-20', stats: { subscribers: 100, videos: 5, views: 5000 } },
        { snapshot_date: '2026-08-21', stats: { subscribers: 110, videos: 5, views: 5500 } },
      ],
    })

    const { container } = render(<AccountDetail />)

    await screen.findByText('My Channel')
    expect(container.querySelectorAll('svg').length).toBeGreaterThan(0)
    expect(screen.queryByText(/no history yet/i)).not.toBeInTheDocument()
  })
})
