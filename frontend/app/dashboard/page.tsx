'use client'

import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useState, useEffect, useMemo } from 'react'
import axios from 'axios'
import SectionCard  from '../components/SectionCard'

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

export default function Dashboard(){
  const { data: session, status } = useSession()

  const [connections, setConnections] = useState<Connection[]>([])
  const [query, setQuery] = useState('')

  const router = useRouter()

  useEffect(() => {
    if(status !== 'authenticated'){
      return
    }

    const getConnections = async () => {
      try{
        const response = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/socials/connections/`, {
          headers: {
            Authorization: `Bearer ${session.accessToken}`
          }
        })
        setConnections(response.data)
      }
      catch(error){
        console.error(error)
      }
    }

    getConnections()
  }, [status, session])

  const filteredConnections = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    if (!normalized) return connections

    return connections.filter((connection) =>
      connection.platform?.toLowerCase().includes(normalized) ||
      connection.username?.toLowerCase().includes(normalized)
    )
  }, [connections, query])

  if (!session) {
    return (
      <div className='flex justify-center items-center h-full'>
        <button
          onClick={() => router.push('/login')}
          className='border border-line rounded-md px-6 py-6 bg-paper-raised text-ink'
        >
          Sign in
        </button>
      </div>
    )
  }

  return(
    <div className='px-8 py-8 max-w-3xl'>
      <h1 className='font-display text-2xl text-ink mb-6'>Dashboard</h1>

      {connections.length > 0 && (
        <div className='flex items-center gap-2.5 border border-line rounded-md px-3.5 py-2.5 bg-paper-raised mb-7 max-w-md'>
          <svg className='w-4 h-4 text-ink-soft shrink-0' viewBox='0 0 16 16' fill='none'>
            <circle cx='7' cy='7' r='5.5' stroke='currentColor' strokeWidth='1.4' />
            <path d='M11.5 11.5L15 15' stroke='currentColor' strokeWidth='1.4' strokeLinecap='round' />
          </svg>
          <input
            type='text'
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='Search your connected accounts…'
            className='w-full bg-transparent outline-none text-sm text-ink placeholder:text-ink-soft'
          />
        </div>
      )}

      {connections.length === 0 ? (
        <div className='border border-dashed border-line rounded-md px-7 py-7 max-w-md text-ink-soft'>
          <strong className='text-ink'>Connect your accounts to get started!</strong>
          <div className='mt-1'>
            Head to{' '}
            <button onClick={() => router.push('/dashboard/profile/connections')} className='text-signal font-semibold'>
              Connections
            </button>{' '}
            to link a platform.
          </div>
        </div>
      ) : filteredConnections.length === 0 ? (
        <div className='border border-dashed border-line rounded-md px-7 py-7 max-w-md text-ink-soft'>
          <strong className='text-ink'>No accounts match &ldquo;{query}&rdquo;.</strong>
          <div className='mt-1'>Try a different search.</div>
        </div>
      ) : (
        <div className='flex flex-col gap-3 max-w-xl'>
          {filteredConnections.map((connection) => (
            <SectionCard key={connection.id} {...connection} />
          ))}
        </div>
      )}
    </div>
  )
}
