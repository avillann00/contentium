'use client'

import { useState, useEffect } from 'react'
import axios from 'axios'
import { getUserFromCookie } from '@/utils/cookies'

type ExtendedUser = {
  name?: string | null
  email?: string | null
  first_name?: string | null
  last_name?: string | null
  username?: string | null
  is_pro?: boolean | null
}

export default function DeleteAccount(){
  const [email, setEmail] = useState('')
  const [confirmed, setConfirmed] = useState(false)

  const [cookieUser, setCookieUser] = useState<ExtendedUser | null>(null)

  useEffect(() => {
    if(typeof window === 'undefined') return

    setCookieUser(getUserFromCookie())
  }, [])

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
  }

  const handleEmailCheck = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()

    if(email === cookieUser?.email){
      setConfirmed(true)
    }
    else{
      alert('Email does not match: ', cookieUser?.email)
    }
  }

  if(confirmed){
    return(
      <div className='w-screen h-screen bg-blue-50 text-black flex flex-col items-center'>
        <h1 className='mt-15 text-3xl'>Are you absolutely sure?</h1>
        <button className='mt-10 text-red-500 hover:text-red-700' onClick={handleSubmit}>Delete</button>
      </div>
    )
  }

  return(
    <div className='w-screen h-screen bg-blue-50'>
      <h1 className='text-3xl text-black mt-15 text-center'>Enter the email associated with your account to continue</h1>
      <form className='mt-15 flex flex-col items-center gap-6' onSubmit={handleEmailCheck}>
        <input 
          placeholder='Enter your email here'
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className='text-black text-center w-full'
        />
        <button className='text-red-500 hover:text-red-700' type='submit'>Confirm</button>
      </form>
    </div>
  )
}
