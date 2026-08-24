'use client'

import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { useParams, useRouter } from 'next/navigation'
import axios from 'axios'
import { PLATFORM_LABELS } from '../../../lib/platforms'
import ConnectionHistoryChart from '../../../components/ConnectionHistoryChart'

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

type ConnectionStatSnapshot = {
  snapshot_date: string,
  stats: Record<string, number | null>,
}

type InsightItem = {
  id: string,
  tone: 'positive' | 'neutral' | 'info',
  message: string,
}

type ForecastPoint = {
  snapshot_date: string,
  value: number,
  tier: 'naive' | 'model',
  confidence: number | null,
}

type MetricForecast = {
  metric: string,
  points: ForecastPoint[],
}

type ExtendedUser = {
  is_pro?: boolean | null
}

export default function AccountDetail(){
  const { data: session, status } = useSession()
  const params = useParams<{ id: string }>()
  const router = useRouter()

  const [connection, setConnection] = useState<Connection | null>(null)
  const [stats, setStats] = useState<ConnectionStats | null>(null)
  const [history, setHistory] = useState<ConnectionStatSnapshot[]>([])
  const [insights, setInsights] = useState<InsightItem[] | null>(null)
  const [forecasts, setForecasts] = useState<MetricForecast[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)

  const isPro = !!(session?.user as ExtendedUser | undefined)?.is_pro

  useEffect(() => {
    if (status !== 'authenticated') return

    let cancelled = false

    const load = async () => {
      try {
        const requests: [
          Promise<{ data: Connection[] }>,
          Promise<{ data: ConnectionStats }>,
          Promise<{ data: ConnectionStatSnapshot[] }>,
        ] = [
          axios.get<Connection[]>(`${process.env.NEXT_PUBLIC_API_URL}/socials/connections/`, {
            headers: { Authorization: `Bearer ${session.accessToken}` }
          }),
          axios.get<ConnectionStats>(`${process.env.NEXT_PUBLIC_API_URL}/socials/connections/${params.id}/stats/`, {
            headers: { Authorization: `Bearer ${session.accessToken}` }
          }),
          axios.get<ConnectionStatSnapshot[]>(`${process.env.NEXT_PUBLIC_API_URL}/socials/connections/${params.id}/history/`, {
            headers: { Authorization: `Bearer ${session.accessToken}` }
          }),
        ]

        const [connectionsRes, statsRes, historyRes] = await Promise.all(requests)

        const match = connectionsRes.data.find((c) => String(c.id) === params.id)

        if (cancelled) return

        if (!match) {
          setNotFound(true)
        } else {
          setConnection(match)
          setStats(statsRes.data)
          setHistory(historyRes.data)
        }
      } catch (error) {
        console.error('Error loading account detail: ', error)
        if (!cancelled) setNotFound(true)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()

    return () => {
      cancelled = true
    }
  }, [status, session, params.id])

  useEffect(() => {
    if (status !== 'authenticated' || !isPro) return

    let cancelled = false

    const loadProData = async () => {
      try {
        const [insightsRes, forecastRes] = await Promise.all([
          axios.get<InsightItem[]>(
            `${process.env.NEXT_PUBLIC_API_URL}/socials/connections/${params.id}/insights/`,
            { headers: { Authorization: `Bearer ${session!.accessToken}` } }
          ),
          axios.get<MetricForecast[]>(
            `${process.env.NEXT_PUBLIC_API_URL}/socials/connections/${params.id}/forecast/`,
            { headers: { Authorization: `Bearer ${session!.accessToken}` } }
          ),
        ])
        if (!cancelled) {
          setInsights(insightsRes.data)
          setForecasts(forecastRes.data)
        }
      } catch (error) {
        console.error('Error loading insights/forecast: ', error)
      }
    }

    loadProData()

    return () => {
      cancelled = true
    }
  }, [status, session, params.id, isPro])

  if (loading) {
    return <div className='px-8 py-8 text-ink-soft text-sm'>Loading…</div>
  }

  if (notFound || !connection) {
    return (
      <div className='px-8 py-8'>
        <div className='text-ink-soft text-sm'>Account not found.</div>
        <button onClick={() => router.push('/dashboard')} className='text-signal font-semibold text-sm mt-2'>
          &larr; Back to dashboard
        </button>
      </div>
    )
  }

  const displayName = stats?.display_name ?? connection.username ?? connection.platform
  const initials = connection.platform.slice(0, 2).toUpperCase()
  const platformLabel = PLATFORM_LABELS[connection.platform] ?? connection.platform
  const connectedDate = new Date(connection.created_at).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric'
  })

  const toneClass = { positive: 'text-live', neutral: 'text-ink', info: 'text-ink-soft' }

  return(
    <div className='px-8 py-8 max-w-3xl'>
      <button onClick={() => router.push('/dashboard')} className='font-mono text-xs text-ink-soft mb-6 block'>
        &larr; Back to dashboard
      </button>

      <div className='flex items-center gap-5 mb-8'>
        {stats?.avatar_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={stats.avatar_url} alt={displayName} className='w-19 h-19 rounded-lg object-cover shrink-0' />
        ) : (
          <div className='w-19 h-19 rounded-lg shrink-0 flex items-center justify-center font-display text-2xl text-signal-ink bg-gradient-to-br from-signal to-[#c96f1e]'>
            {initials}
          </div>
        )}

        <div>
          <h1 className='font-display text-2xl text-ink mb-1'>{displayName}</h1>
          <div className='flex items-center gap-2.5 text-sm text-ink-soft'>
            <span className='font-mono text-[0.6875rem] tracking-wider uppercase bg-paper-raised border border-line rounded px-2 py-0.5'>
              {platformLabel}
            </span>
            {stats?.supported && (
              <span className='w-1.5 h-1.5 rounded-full bg-live shadow-[0_0_0_3px_rgba(75,156,109,0.18)]' />
            )}
            <span>Connected {connectedDate}</span>
          </div>
        </div>
      </div>

      {stats?.supported && stats.stats ? (
        <div className='flex gap-10 py-6 border-t border-b border-line mb-8'>
          {Object.entries(stats.stats).map(([key, value]) => (
            <div key={key}>
              <div className='font-mono tabular-nums text-2xl font-semibold text-ink'>{value ?? '—'}</div>
              <div className='font-mono text-[0.6875rem] tracking-wider uppercase text-ink-soft mt-1'>{key}</div>
            </div>
          ))}
        </div>
      ) : (
        <div className='text-ink-soft text-sm py-6 border-t border-b border-line mb-8'>
          No live stats available for this platform yet.
        </div>
      )}

      <div className='font-mono text-[0.6875rem] tracking-wider uppercase text-ink-soft mb-3'>Trends</div>
      <ConnectionHistoryChart history={history} forecasts={isPro ? forecasts : null} />

      <div className='font-mono text-[0.6875rem] tracking-wider uppercase text-ink-soft mt-8 mb-3'>Insights</div>
      {isPro ? (
        <div className='border border-line rounded-lg bg-paper-raised px-6 py-6 max-w-lg flex flex-col gap-3'>
          {insights === null ? (
            <div className='text-sm text-ink-soft'>Loading…</div>
          ) : (
            insights.map((insight) => (
              <div key={insight.id} className={`text-sm ${toneClass[insight.tone]}`}>{insight.message}</div>
            ))
          )}
        </div>
      ) : (
        <div className='border border-line rounded-lg bg-paper-raised px-8 py-8 text-center max-w-lg'>
          <div className='text-2xl mb-3 opacity-60'>◐</div>
          <h2 className='font-display text-lg text-ink mb-1.5'>Unlock performance insights</h2>
          <p className='text-sm text-ink-soft max-w-sm mx-auto mb-4'>
            Pro members get plain-language insights on subscriber growth, upload pace, and reach — based on your account&apos;s real stats.
          </p>
          <button
            onClick={() => router.push('/dashboard/profile/pro')}
            className='border border-signal rounded-md px-4 py-2 bg-signal text-signal-ink font-semibold text-sm'
          >
            Go Pro
          </button>
        </div>
      )}
    </div>
  )
}
