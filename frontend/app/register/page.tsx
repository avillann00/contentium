'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import axios from 'axios'
import SiteNav from '../components/SiteNav'

export default function Register() {
  const router = useRouter()

  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')

  const [agreedToPrivacy, setAgreedToPrivacy] = useState(false)
  const [agreedToTerms, setAgreedToTerms] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if(password !== passwordConfirm){
      alert('Passwords do not match.')
      return
    }

    if(!agreedToPrivacy || !agreedToTerms){
      alert('You must agree to both the Privacy Policy and Terms of Service.')
      return
    }

    try{
      await axios.post(`${process.env.NEXT_PUBLIC_API_URL}/users/register/`, {
        username: username,
        email: email,
        first_name: firstName,
        last_name: lastName,
        password: password
      })

      alert('Registration successful.')
      router.push('/login')
    }
    catch(error){
      alert('Registration error.')
      console.error('Error registering user: ', error)
    }
  }

  return(
    <div className='w-screen min-h-screen bg-paper pt-28 px-10 pb-10 flex flex-col items-center gap-4'>
      <SiteNav />

      <h1 className='mx-auto font-display text-2xl text-ink text-center'>Register with your information then login.</h1>

      <form
        className='mx-auto border border-line max-w-md w-full text-ink flex flex-col rounded-lg gap-3 bg-paper-raised p-8'
        onSubmit={handleSubmit}
      >
        <input
          type='text'
          className='text-center border border-line rounded-md py-2 text-sm bg-paper'
          placeholder='username'
          value={username}
          onChange={e => setUsername(e.target.value)}
          required
        />
        <input
          type='email'
          className='text-center border border-line rounded-md py-2 text-sm bg-paper'
          placeholder='email'
          value={email}
          onChange={e => setEmail(e.target.value)}
          required
        />
        <input
          type='text'
          className='text-center border border-line rounded-md py-2 text-sm bg-paper'
          placeholder='first name'
          value={firstName}
          onChange={e => setFirstName(e.target.value)}
          required
        />
        <input
          type='text'
          className='text-center border border-line rounded-md py-2 text-sm bg-paper'
          placeholder='last name'
          value={lastName}
          onChange={e => setLastName(e.target.value)}
          required
        />
        <input
          type='password'
          className='text-center border border-line rounded-md py-2 text-sm bg-paper'
          placeholder='password'
          value={password}
          onChange={e => setPassword(e.target.value)}
          required
        />
        <input
          type='password'
          className='text-center border border-line rounded-md py-2 text-sm bg-paper'
          placeholder='confirm password'
          value={passwordConfirm}
          onChange={e => setPasswordConfirm(e.target.value)}
          required
        />

        <label className="flex items-center text-sm text-ink-soft gap-2">
          <input
            type="checkbox"
            checked={agreedToPrivacy}
            onChange={(e) => setAgreedToPrivacy(e.target.checked)}
            required
          />
          <span>
            I agree to the{' '}
            <a href="/privacy" target="_blank" className="underline text-signal">
              Privacy Policy
            </a>.
          </span>
        </label>

        <label className="flex items-center text-sm text-ink-soft gap-2">
          <input
            type="checkbox"
            checked={agreedToTerms}
            onChange={(e) => setAgreedToTerms(e.target.checked)}
            required
          />
          <span>
            I agree to the{' '}
            <a href="/terms" target="_blank" className="underline text-signal">
              Terms of Service
            </a>.
          </span>
        </label>

        <button className='rounded-md py-2 bg-signal text-signal-ink font-semibold text-sm' type='submit'>Register</button>
      </form>

      <button className='mx-auto text-sm text-ink-soft hover:text-signal' onClick={() => router.push('/login')}>
        Have an account?
      </button>
    </div>
  )
}
