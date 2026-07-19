'use client'

import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import axios from 'axios'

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

  return(
    <button className='w-full h-full flex flex-col items-center'>
      <h1 className='text-black text-3xl'>{connection.platform}</h1>
      <div className='w-full h-full text-black'>
        {loading ? (
          'Loading...'
        ) : stats?.supported ? (
          <div className='flex flex-col items-center'>
            {stats.avatar_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={stats.avatar_url} alt={stats.display_name ?? ''} className='w-12 h-12 rounded-full' />
            )}
            <div className='font-semibold'>{stats.display_name}</div>
            {stats.stats && (
              <div className='text-sm'>
                {Object.entries(stats.stats).map(([key, value]) => (
                  <span key={key} className='mr-2'>{key}: {value ?? '—'}</span>
                ))}
              </div>
            )}
          </div>
        ) : (
          'Other Information.'
        )}
      </div>
    </button>
  )
}
