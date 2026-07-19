import { render, screen } from '@testing-library/react'
import axios from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import SectionCard from '@/app/components/SectionCard'

vi.mock('axios')

vi.mock('next-auth/react', () => ({
  useSession: () => ({
    data: { accessToken: 'test-access-token', user: { email: 'test@example.com' } },
    status: 'authenticated',
  }),
}))

const baseConnection = {
  id: 1,
  external_user_id: 'channel-1',
  platform: 'youtube',
  username: 'My Channel',
  profile_url: '',
  avatar_url: '',
  token_expiration: '',
  created_at: '',
  updated_at: '',
}

describe('SectionCard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows a loading state before the stats request resolves', () => {
    vi.mocked(axios.get).mockReturnValue(new Promise(() => {})) // never resolves
    render(<SectionCard {...baseConnection} />)
    expect(screen.getByText('Loading...')).toBeInTheDocument()
  })

  it('renders live stats when the platform is supported', async () => {
    vi.mocked(axios.get).mockResolvedValueOnce({
      data: {
        supported: true,
        display_name: 'My Channel',
        avatar_url: 'https://example.com/avatar.jpg',
        stats: { subscribers: 100, videos: 10, views: 5000 },
      },
    })

    render(<SectionCard {...baseConnection} />)

    expect(await screen.findByText('My Channel')).toBeInTheDocument()
    expect(screen.getByText(/subscribers: 100/i)).toBeInTheDocument()
    expect(screen.getByText(/videos: 10/i)).toBeInTheDocument()
    expect(screen.getByText(/views: 5000/i)).toBeInTheDocument()
    expect(axios.get).toHaveBeenCalledWith(
      'http://localhost:8000/socials/connections/1/stats/',
      { headers: { Authorization: 'Bearer test-access-token' } },
    )
  })

  it('falls back to placeholder text when the platform is not supported', async () => {
    vi.mocked(axios.get).mockResolvedValueOnce({
      data: { supported: false, display_name: null, avatar_url: null, stats: null },
    })

    render(<SectionCard {...baseConnection} platform="tiktok" />)

    expect(await screen.findByText('Other Information.')).toBeInTheDocument()
  })

  it('falls back to placeholder text if the stats request fails', async () => {
    vi.mocked(axios.get).mockRejectedValueOnce(new Error('network error'))

    render(<SectionCard {...baseConnection} />)

    expect(await screen.findByText('Other Information.')).toBeInTheDocument()
  })
})
