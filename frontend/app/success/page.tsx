'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'

export default function PaymentSuccess(){
  const router = useRouter()
  const { update } = useSession()

  useEffect(() => {
    // Refreshes is_pro from the backend so it's not stale on return from Stripe checkout.
    update()
  }, [update])

  return(
    <div className='w-screen h-screen bg-paper flex flex-col items-center justify-center gap-4'>
      <div className='text-ink text-xl text-center bg-paper-raised border border-line rounded-lg py-6 px-6 max-w-md'>
        <h1 className='font-display text-2xl mb-1'>Thank you</h1>
        <p className='text-ink-soft text-sm'>Payment of $4.99 successful</p>
      </div>

      <button
        onClick={() => router.push('/dashboard')}
        className='px-4 py-2 rounded-md border border-line text-ink bg-paper-raised hover:border-signal transition-colors text-sm font-semibold'
      >
        Go home
      </button>
    </div>
  )
}
