'use client'

import { SiX } from 'react-icons/si'
import { FaYoutube } from 'react-icons/fa'
import { SiTiktok } from 'react-icons/si'
import { FaInstagram } from 'react-icons/fa'
import { FaFacebook } from 'react-icons/fa'
import { signIn, useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

export default function Connections(){
  const { data: session, status } = useSession()
  const router = useRouter()

  // Check if user just signed in and redirect to link page
  useEffect(() => {
    if (status === 'authenticated' && session) {
      // Check if we have a pending connection to link
      const pendingPlatform = sessionStorage.getItem('pendingConnection')
      if (pendingPlatform) {
        sessionStorage.removeItem('pendingConnection')
        router.push(`/dashboard/profile/connections/link?platform=${pendingPlatform}`)
      }
    }
  }, [session, status, router])

  const connections = [
    { name: 'Youtube', icon: <FaYoutube />, provider: 'google' },
    { name: 'TikTok', icon: <SiTiktok />, provider: 'tiktok' },
    { name: 'X', icon: <SiX />, provider: 'twitter' },
    { name: 'Instagram', icon: <FaInstagram />, provider: 'instagram' },
    { name: 'Facebook', icon: <FaFacebook />, provider: 'facebook' }
  ]

  const handleConnection = async (provider: string, platformName: string) => {
    try {
      console.log(`Attempting to sign in with ${provider}`)
      
      // Store which platform we're trying to connect
      const platformParam = provider === 'twitter' ? 'twitter' : platformName.toLowerCase()
      sessionStorage.setItem('pendingConnection', platformParam)
      
      // Sign in without callbackUrl, let useEffect handle redirect
      await signIn(provider, { redirect: true })
      
    } catch (error) {
      console.error('SignIn error:', error)
      sessionStorage.removeItem('pendingConnection')
    }
  }

  const mappedConnections = connections.map((connection) => (
    <button 
      className='text-black hover:bg-gray-200 rounded-lg shadow-md px-4 py-4 flex flex-col items-center bg-white min-h-1/4 min-w-1/4' 
      key={connection.name}
      onClick={() => handleConnection(connection.provider, connection.name)}
      disabled={connection.provider !== 'twitter'} // Only enable Twitter for now
    >
      {connection.name}
      {connection.icon}
      {connection.provider !== 'twitter' && (
        <span className="text-xs text-gray-500 mt-1">Coming Soon</span>
      )}
    </button>
  ))

  return(
    <div className='w-screen h-screen bg-blue-50'>
      <h1 className='text-black text-center text-3xl mt-15'>Connections</h1>
      <div className='text-black text-center text-xl'>
        Sign in with the social media platform of your choosing to get started
      </div>
      <div className='flex flex-col items-center gap-4 mt-10'>
        {mappedConnections}
      </div>
    </div>
  )
}
