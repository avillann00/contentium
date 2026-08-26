'use client'

import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter, useSearchParams } from 'next/navigation'
import axios from 'axios'
import { SiX } from 'react-icons/si'
import { FaYoutube } from 'react-icons/fa'
import { SiTiktok } from 'react-icons/si'
import { FaInstagram } from 'react-icons/fa'
import { FaFacebook } from 'react-icons/fa'

export default function Connections(){
  const { data: session } = useSession()
  const router = useRouter()
  const searchParams = useSearchParams()

  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null)

  useEffect(() => {
    const connected = searchParams.get('connected')
    const error = searchParams.get('error')

    if (connected) {
      setMessage({ type: 'success', text: `${connected} connected successfully!` })
      router.replace('/dashboard/profile/connections')
    } else if (error) {
      setMessage({ type: 'error', text: 'Something went wrong connecting your account. Please try again.' })
      router.replace('/dashboard/profile/connections')
    }
  }, [searchParams, router])

  const handleTikTokConnect = async () => {
    if (!session?.accessToken) return

    try {
      const { data } = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/socials/connect/tiktok/initiate/`, {
        headers: {
          Authorization: `Bearer ${session.accessToken}`
        }
      })
      window.location.href = data.authorize_url
    } catch (error) {
      console.error('Error initiating TikTok connection: ', error)
      setMessage({ type: 'error', text: 'Unable to start TikTok connection. Please try again.' })
    }
  }

  const handleYouTubeConnect = async () => {
    if (!session?.accessToken) return

    try {
      const { data } = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/socials/connect/youtube/initiate/`, {
        headers: {
          Authorization: `Bearer ${session.accessToken}`
        }
      })
      window.location.href = data.authorize_url
    } catch (error) {
      console.error('Error initiating YouTube connection: ', error)
      setMessage({ type: 'error', text: 'Unable to start YouTube connection. Please try again.' })
    }
  }

  // TikTok is fully wired up (see handleTikTokConnect) but disabled for now — this
  // proof-of-concept phase is YouTube-only. Re-enable by adding onClick back below.
  const connections = [
    { name: 'Youtube', icon: <FaYoutube />, onClick: handleYouTubeConnect },
    { name: 'TikTok', icon: <SiTiktok /> },
    { name: 'X', icon: <SiX /> },
    { name: 'Instagram', icon: <FaInstagram /> },
    { name: 'Facebook', icon: <FaFacebook /> }
  ]

  const mappedConnections = connections.map((connection) => (
    <button
      className={`text-base font-semibold border rounded-md px-6 py-5 flex items-center gap-3 w-full max-w-sm transition-colors ${
        connection.onClick
          ? 'bg-signal border-signal text-signal-ink hover:bg-[#c9822f]'
          : 'bg-paper-raised border-line text-ink opacity-40 cursor-not-allowed'
      }`}
      key={connection.name}
      onClick={connection.onClick}
      disabled={!connection.onClick}
    >
      <span className='text-xl'>{connection.icon}</span>
      {connection.name}
    </button>
  ))

  return(
    <div className='px-8 py-8'>
      <h1 className='font-display text-2xl text-ink mb-1.5'>Connections</h1>
      <div className='text-sm text-ink-soft mb-7'>
        Sign in with the social media platform of your choosing to get started
      </div>
      {message && (
        <div className={`text-sm mb-6 ${message.type === 'success' ? 'text-live' : 'text-alert'}`}>
          {message.text}
        </div>
      )}
      <div className='flex flex-col items-start gap-3'>
        {mappedConnections}
      </div>
    </div>
  )
}
