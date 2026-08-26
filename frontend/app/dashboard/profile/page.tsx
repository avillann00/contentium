'use client'

import { useEffect, useState } from 'react'
import { useSession, signOut } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import axios from 'axios'

type ExtendedUser = {
  name?: string | null
  email?: string | null
  first_name?: string | null
  last_name?: string | null
  username?: string | null
  is_pro?: boolean | null
}

export default function Profile(){
  const { data: session, status } = useSession()
  const router = useRouter()

  const user = session?.user as ExtendedUser | undefined

  const [memberSince, setMemberSince] = useState<string | null>(null)

  useEffect(() => {
    if (!session?.accessToken) return

    let cancelled = false

    const fetchMe = async () => {
      try {
        const { data } = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/users/me/`, {
          headers: { Authorization: `Bearer ${session.accessToken}` }
        })
        if (!cancelled) setMemberSince(data.created_at)
      } catch (error) {
        console.error('Error fetching user profile: ', error)
      }
    }

    fetchMe()

    return () => {
      cancelled = true
    }
  }, [session?.accessToken])

  if(!session){
    return(
      <div className='flex items-center justify-center h-full'>
        <button
          onClick={() => router.push('/login')}
          className='border border-line px-4 py-2 bg-signal text-signal-ink rounded-md font-semibold text-sm'
        >
          Login
        </button>
      </div>
    )
  }

  if(!user){
    return(
      <div className='flex items-center justify-center h-full text-ink'>
        <h1>User info not available</h1>
      </div>
    )
  }

  return(
    <div className='px-8 py-8'>
      <h1 className='font-display text-2xl text-ink mb-6'>Profile</h1>

      <div className='text-ink flex flex-col gap-6 max-w-sm'>
        {((user.first_name && user.last_name) || user.name) && (
          <div>
            <div className='font-mono text-xs tracking-wider uppercase text-ink-soft'>Name</div>
            <div className='text-lg'>{user.first_name && user.last_name ? `${user.first_name} ${user.last_name}` : user.name}</div>
          </div>
        )}

        {user.email && (
          <div>
            <div className='font-mono text-xs tracking-wider uppercase text-ink-soft'>Email</div>
            <div className='text-lg'>{user.email}</div>
          </div>
        )}

        {user.username && (
          <div>
            <div className='font-mono text-xs tracking-wider uppercase text-ink-soft'>Username</div>
            <div className='text-lg'>{user.username}</div>
          </div>
        )}

        <div>
          <div className='font-mono text-xs tracking-wider uppercase text-ink-soft'>Plan</div>
          <div className='text-lg'>{user.is_pro ? 'Pro' : 'Free'}</div>
        </div>

        {memberSince && (
          <div>
            <div className='font-mono text-xs tracking-wider uppercase text-ink-soft'>Member since</div>
            <div className='text-lg'>
              {new Date(memberSince).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
            </div>
          </div>
        )}
      </div>

      <button
        onClick={() => signOut({ callbackUrl: '/' })}
        className='border border-line rounded-md bg-paper-raised text-ink text-sm font-semibold py-2 px-4 mt-8 hover:bg-alert hover:border-alert hover:text-white transition-colors'
      >
        Logout
      </button>
    </div>
  )
}
