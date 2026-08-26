'use client'

import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import axios from 'axios'
import { PLATFORM_LABELS } from '../lib/platforms'

type Connection = {
  id: number,
  external_user_id: string,
  platform: string,
  username: string,
  profile_url: string,
  avatar_url: string,
  token_expiration: string,
  created_at: string,
  updated_at: string,
}

type ConnectionStats = {
  supported: boolean,
  display_name: string | null,
  avatar_url: string | null,
  stats: Record<string, number | null> | null,
}

export default function SectionCard(connection: Connection){
  const { data: session } = useSession()
  const [stats, setStats] = useState<ConnectionStats | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!session?.accessToken) return

    let cancelled = false

    const fetchStats = async () => {
      try {
        const { data } = await axios.get<ConnectionStats>(
          `${process.env.NEXT_PUBLIC_API_URL}/socials/connections/${connection.id}/stats/`,
          { headers: { Authorization: `Bearer ${session.accessToken}` } }
        )
        if (!cancelled) setStats(data)
      } catch (error) {
        console.error('Error fetching connection stats: ', error)
        if (!cancelled) setStats(null)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    fetchStats()

    return () => {
      cancelled = true
    }
  }, [connection.id, session?.accessToken])

  const displayName = stats?.display_name ?? connection.username ?? connection.platform
  const initials = connection.platform.slice(0, 2).toUpperCase()
  const platformLabel = PLATFORM_LABELS[connection.platform] ?? connection.platform

  return(
    <Link
      href={`/dashboard/accounts/${connection.id}`}
      className='group flex items-center gap-4 rounded-md border border-line bg-paper-raised px-5 py-4 hover:border-signal transition-colors'
    >
      {stats?.avatar_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={stats.avatar_url} alt={displayName} className='w-11 h-11 rounded-md object-cover shrink-0' />
      ) : (
        <div className='w-11 h-11 rounded-md shrink-0 flex items-center justify-center font-display text-sm text-signal-ink bg-gradient-to-br from-signal to-[#c96f1e]'>
          {initials}
        </div>
      )}

      <div className='flex-1 min-w-0'>
        <div className='flex items-center gap-2'>
          <span className='font-semibold text-sm text-ink'>{displayName}</span>
          {stats?.supported && (
            <span className='w-1.5 h-1.5 rounded-full bg-live shadow-[0_0_0_3px_rgba(75,156,109,0.18)]' />
          )}
        </div>
        <span className='font-mono text-[0.625rem] tracking-wider uppercase text-ink-soft bg-paper border border-line rounded px-1.5 py-0.5 inline-block mt-1'>
          {platformLabel}
        </span>

        {loading ? (
          <div className='text-xs text-ink-soft mt-1'>Loading…</div>
        ) : stats?.supported && stats.stats ? (
          <div className='flex gap-5 mt-1'>
            {Object.entries(stats.stats).map(([key, value]) => (
              <div key={key}>
                <div className='font-mono tabular-nums text-sm font-semibold text-ink'>{value ?? '—'}</div>
                <div className='font-mono text-[0.625rem] tracking-wider uppercase text-ink-soft'>{key}</div>
              </div>
            ))}
          </div>
        ) : (
          <div className='text-xs text-ink-soft mt-1'>Other information.</div>
        )}
      </div>

      <svg
        className='w-4 h-4 shrink-0 text-ink-soft opacity-40 group-hover:opacity-80 transition-opacity'
        viewBox='0 0 16 16' fill='none'
      >
        <path d='M6 3l5 5-5 5' stroke='currentColor' strokeWidth='1.6' strokeLinecap='round' strokeLinejoin='round' />
      </svg>
    </Link>
  )
}
