'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { FaGoogle } from 'react-icons/fa'
import { signIn } from 'next-auth/react'
import SiteNav from '../components/SiteNav'

export default function Login(){
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')

  const router = useRouter()

  const handleGoogleLogin = async () => {
    await signIn('google', { callbackUrl: '/dashboard' })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const response = await signIn('credentials', {
      redirect: false,
      username: username,
      password: password
    })

    if(response?.ok){
      router.push('/dashboard')
    }
    else{
      alert('Login error.')
    }
  }

  return (
    <div className='bg-paper min-h-screen w-screen pt-28 px-10 pb-10'>
      <SiteNav />

      <div className='text-ink text-center mx-auto'>
        <h1 className='font-display text-2xl'>Welcome</h1>
        <h3 className='text-ink-soft text-sm mt-1'>Login with your credentials or with Google.</h3>
      </div>

      <div className='flex flex-col items-center text-ink max-w-md mx-auto p-10 gap-4'>
        <form className='w-full flex flex-col bg-paper-raised p-6 border border-line rounded-lg gap-3' onSubmit={handleSubmit}>
          <input
            type='text'
            placeholder='username'
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className='text-center border border-line rounded-md py-2 text-sm bg-paper'
          />
          <input
            type='password'
            placeholder='password'
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className='text-center border border-line rounded-md py-2 text-sm bg-paper'
          />
          <button type='submit' className='rounded-md py-2 bg-signal text-signal-ink font-semibold text-sm'>Login</button>
        </form>

        <button
          className='flex mx-auto border border-line rounded-md px-6 py-3 bg-paper-raised hover:border-signal transition-colors'
          onClick={handleGoogleLogin}
        >
          <FaGoogle />
        </button>

        <button className='text-sm text-ink-soft hover:text-signal' onClick={() => router.push('/register')}>Need an account?</button>
      </div>
    </div>
  )
}
