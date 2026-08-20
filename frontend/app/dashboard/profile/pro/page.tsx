'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { loadStripe } from '@stripe/stripe-js'
import axios from 'axios'

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLIC_KEY!)

type ExtendedUser = {
  name?: string | null
  email?: string | null
  first_name?: string | null
  last_name?: string | null
  username?: string | null
  is_pro?: boolean | null
}

export default function Pro(){
  const { data: session, status } = useSession()

  const router = useRouter()

  const [isPro, setIsPro] = useState(false)

  useEffect(() => {
    if(user?.is_pro){
      setIsPro(true)
    }
  }, [])

  const user = session?.user as ExtendedUser | undefined

  const handleSubmit = async () => {
    if(!session?.accessToken){
      return
    }

    const { data } = await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/payments/stripe/create-checkout-session/`, {}, {
      headers: {
        Authorization: `Bearer ${session?.accessToken}`
      }
    })

    if(data.error){
      console.error(data.error)
      return alert('Failed to create checkout session')
    }

    const stripe = await stripePromise
    const { error } = await stripe!.redirectToCheckout({
      sessionId: data.sessionId
    })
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
                  With the pro tier you will have access to advanced features such as AI and Machine Learning integration.
                </div>
                <button
                  onClick={handleSubmit}
                  className='border border-signal rounded-md px-4 py-2 bg-signal text-signal-ink font-semibold text-sm'
                >
                  Become a pro for $4.99/mo!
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
