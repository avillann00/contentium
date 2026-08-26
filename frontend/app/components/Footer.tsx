'use client'

import { useRouter } from 'next/navigation'

export default function Footer(){
  const router = useRouter()

  return(
    <footer className='w-full p-4 border-t border-line text-center text-sm text-ink-soft bg-paper'>
      <p>
        <button onClick={() => router.push('/privacy')} className='mx-2 underline hover:text-signal'>
          Privacy Policy
        </button>
        ·
        <button onClick={() => router.push('/terms')} className='mx-2 underline hover:text-signal'>
          Terms of Service
        </button>
        ·
        <button onClick={() => router.push('/contact')} className='mx-2 underline hover:text-signal'>
          Contact
        </button>
      </p>
    </footer>
  )
}
