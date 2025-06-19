'use client'

import { useSession, signOut } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useState, useEffect } from 'react'
import axios from 'axios'
import SectionCard  from '../components/SectionCard'

type Connection = {
  id: number,
  external_user_id: string,
  platform: string,
  username: string,
  profile_url: string,
  avatar_url: string,
  access_token: string,
  refresh_token: string,
  token_expiration: string,
  created_at: string,
  updated_at: string,
}

type User = {
  name: string
  email: string
  image: string
  id: number
  first_name: string
  last_name: string
  username: string
  is_pro: boolean
}

export default function Dashboard(){
  const { data: session, status } = useSession()
  const [connections, setConnections] = useState<Connection[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  const [user, setUser] = useState<User>({
    name: '',
    email: '',
    image: '',
    id: 0,
    first_name: '',
    last_name: '',
    username: '',
    is_pro: false
  })

  useEffect(() => {
    if(status !== 'authenticated'){
      setLoading(false)
      return
    }

    const setTheUser = async () => {
      setUser({
        name: session?.user?.name,
        email: session?.user?.email,
        image: session?.user?.image,
        id: session?.user?.id,
        first_name: session?.user?.first_name,
        last_name: session?.user?.last_name,
        username: session?.user?.username,
        is_pro: session?.user?.is_pro
      })
    }

    const getConnections = async () => {
      try{
        const response = await axios.get('/api/django/socials/connections')
        setConnections(response.data)
        setError(null)
      }
      catch(error){
        console.error('Failed to fetch connections:', error)
        if (axios.isAxiosError(error)) {
          console.error('Error status:', error.response?.status);
          console.error('Error data:', error.response?.data);
          
          if (error.response?.status === 401) {
            setError('Authentication failed. Please try logging in again.');
          }
          else {
            setError('Failed to load connections. Please try again.');
          }
        }
        else {
          setError('An unexpected error occurred.');
        }
      }
      finally {
        setLoading(false)
      }
    }

    getConnections()
    setTheUser()
  }, [status, session])

  const mappedConnections = connections?.map((connection) => (
    <section 
      className='w-3/4 h-3/4 border border-black text-black rounded-lg px-2 py-2 shadow-md bg-gray-200 shrink-0 mb-4' 
      key={connection.id}
    >
      <SectionCard {...connection} />
    </section>
  ))

  if (status === 'loading' || loading) {
    return (
      <div className='min-w-screen min-h-screen bg-blue-50 flex items-center justify-center'>
        <div className='text-black text-2xl'>Loading...</div>
      </div>
    )
  }

  return(
    <div className='min-w-screen min-h-screen bg-blue-50 flex flex-col'>
      {session ? (
        <div className='text-black flex flex-col items-center justify-center h-screen w-screen'>
          {error ? (
            <div className='text-red-600 text-xl mb-4 flex flex-col items-center'>
              {error}
              <button 
                onClick={() => window.location.reload()} 
                className='block mt-2 px-4 py-2 bg-blue-500 text-white rounded'
              >
                Retry
              </button>
            </div>
          ) : connections.length > 0 ? 
            (
              <div className='flex flex-col w-3/4 h-full items-center overflow-y-auto mt-30'>
                {mappedConnections}
              </div>
            ) : (
              <div className='text-black text-5xl cursor-pointer' onClick={() => router.push('/dashboard/profile/connections')}>
                Connect your accounts to get started!
              </div>
            )
          }
       </div>
      ) : (
        <div className='flex text-black justify-center items-center h-screen w-screen'>
          <button 
            onClick={() => router.push('/login')}
            className='border border-black rounded-lg shadow-md px-6 py-6 bg-white'
          >
            Sign in
          </button>
        </div>
      )}
    </div>
  )
}
