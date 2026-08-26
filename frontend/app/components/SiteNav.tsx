'use client'

import { useRouter } from 'next/navigation'

export default function SiteNav(){
  const router = useRouter()

  return(
    <nav className='h-16 px-6 fixed top-0 z-50 w-full border-b border-line flex flex-row justify-between items-center bg-paper-raised'>
      <button onClick={() => router.push('/')} className='flex items-center gap-2 font-display text-lg text-ink'>
        <span className='w-2 h-2 rounded-full bg-signal shadow-[0_0_10px_1px_var(--color-signal)]' />
        Contentium
      </button>
      <div className='flex items-center gap-2'>
        <button
          className='rounded-md border border-line px-4 py-1.5 text-sm font-semibold text-ink bg-paper hover:border-signal transition-colors'
          onClick={() => router.push('/login')}
        >
          Login
        </button>
        <button
          className='rounded-md border border-signal px-4 py-1.5 text-sm font-semibold text-signal-ink bg-signal hover:opacity-90 transition-opacity'
          onClick={() => router.push('/register')}
        >
          Register
        </button>
      </div>
    </nav>
  )
}
