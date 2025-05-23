'use client'
import { useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter, useSearchParams } from 'next/navigation'
import axios from 'axios'

export default function Link() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const searchParams = useSearchParams()
  const platform = searchParams.get('platform')

  useEffect(() => {
    const linkConnection = async () => {
      if (status !== 'authenticated' || !session?.accessToken || !platform) return

      try {
        // Only call Twitter API if this is a Twitter OAuth session
        if (session.provider === 'twitter') {
          const response = await axios.get('https://api.twitter.com/2/users/me', {
            headers: {
              Authorization: `Bearer ${session.accessToken}`,
            },
          })

          const profile = response.data.data 
          
          // Get your app's JWT token for backend auth
          const appTokenResponse = await axios.post('/api/auth/app-token', {
            userId: session.userId
          })
          
          await axios.post(
            `${process.env.NEXT_PUBLIC_API_URL}/connections/`,
            {
              platform: platform,
              external_user_id: profile.id,
              username: profile.username,
              profile_url: `https://twitter.com/${profile.username}`,
              avatar_url: profile.profile_image_url || '',
              access_token: session.accessToken,
              refresh_token: session.refreshToken ?? '',
              token_expiration: new Date(Date.now() + 3600 * 1000).toISOString(),
            },
            {
              headers: {
                Authorization: `Bearer ${appTokenResponse.data.token}`,
                'Content-Type': 'application/json',
              },
            }
          )
          
          console.log('Twitter connection linked successfully')
          router.push('/dashboard')
        } else {
          console.error('Invalid provider for this flow')
          router.push('/dashboard/profile/connections')
        }
      } 
      catch(error){
        console.error('Failed to link connection:', error)
        router.push('/dashboard/profile/connections')
      }
    }

    linkConnection()
  }, [session, status, router, platform])

  return (
    <div className="w-screen h-screen flex justify-center items-center">
      <h1 className="text-xl text-gray-700">Linking your {platform} account...</h1>
    </div>
  )
}
