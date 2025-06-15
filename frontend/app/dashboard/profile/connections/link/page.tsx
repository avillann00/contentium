'use client'

import { useEffect, useState, useRef } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter, useSearchParams } from 'next/navigation'
import axios from 'axios'

export default function Link(){
  const { data: session, status } = useSession()

  const router = useRouter()

  const searchParams = useSearchParams()
  const platform = searchParams.get('platform')

  const [isProcessing, setIsProcessing] = useState(true)
  const [isComplete, setIsComplete] = useState(false)

  useEffect(() => {
    if (status !== 'authenticated') return

    if(session.linkingError){
      alert(`Error linking account for ${platform}`)
      router.push('/dashboard')
      return
    }

    if(session.linked){
      setIsProcessing(false)
      setIsComplete(true)
      const timeout = setTimeout(() => {
        router.push('/dashboard')
      }, 2000) 
      return () => clearTimeout(timeout)
    }

    const fallbackTimeout = setTimeout(() => {
      router.push('/dashboard')
    }, 5000)

    return () => clearTimeout(fallbackTimeout)
  }, [session, status, platform, router])

  if(status === 'loading'){
    return(
      <div className="w-screen h-screen flex justify-center items-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <h1 className="text-xl text-gray-700">Loading...</h1>
        </div>
      </div>
    )
  }

  if(status === 'unauthenticated'){
    router.push('/login')
    return(
      <div className="w-screen h-screen flex justify-center items-center">
        <h1 className="text-xl text-red-600">Authentication required</h1>
      </div>
    )
  }

  return(
    <div className="w-screen h-screen flex justify-center items-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
        <h1 className="text-xl text-gray-700">
          {isProcessing ? `Linking your ${platform} account...` : 'Preparing to link account...'}
        </h1>
        {isComplete && (
          <p className="text-sm text-gray-500 mt-2">Processing complete, redirecting...</p>
        )}
      </div>
    </div>
  )
}
