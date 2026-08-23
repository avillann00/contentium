'use client'

import { useState } from 'react'
import { useSession } from 'next-auth/react'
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

export default function Pro(){
  const { data: session } = useSession()
  const router = useRouter()

  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const user = session?.user as ExtendedUser | undefined
  const isPro = !!user?.is_pro

  const handleSubmit = async () => {
    if(!session?.accessToken){
      return
    }

    setError(null)
    setSubmitting(true)

    try {
      const { data } = await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/payments/stripe/create-checkout-session/`, {}, {
        headers: {
          Authorization: `Bearer ${session.accessToken}`
        }
      })

      window.location.href = data.url
    } catch (err) {
      console.error('Error creating checkout session: ', err)
      setError('Unable to start checkout. Please try again.')
      setSubmitting(false)
    }
  }

  return(
    <div className='px-8 py-8'>
      {session ? (
        <>
          <h1 className='font-display text-2xl text-ink mb-6'>Pro</h1>
          <div className='flex flex-col text-ink max-w-md'>
            {isPro ? (
              <h1>You are already a pro!</h1>
            ) : (
              <div className='flex flex-col items-start gap-4'>
                <div className='text-sm text-ink-soft'>
                  With the pro tier you will have access to advanced features such as performance insights based on your account&apos;s stats.
                </div>
                {error && (
                  <div className='text-sm text-alert'>{error}</div>
                )}
                <button
                  onClick={handleSubmit}
                  disabled={submitting}
                  className='border border-signal rounded-md px-4 py-2 bg-signal text-signal-ink font-semibold text-sm disabled:opacity-50 disabled:cursor-not-allowed'
                >
                  {submitting ? 'Redirecting…' : 'Become a pro for $4.99/mo!'}
                </button>
              </div>
            )}
          </div>
        </>
      ) : (
        <button
          onClick={() => router.push('/login')}
          className='py-2 px-4 rounded-md bg-paper-raised border border-line text-ink text-sm font-semibold'
        >
          Sign in
        </button>
      )}
    </div>
  )
}
