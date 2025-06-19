'use client'

import { useRouter } from 'next/navigation'

export default function Settings(){
  const router = useRouter()

  return(
    <div className='w-screen h-screen bg-blue-50'>
      <div className='flex flex-col items-center gap-6'>
        <h1 className='text-black text-center text-3xl mt-15'>Settings</h1>
        <button className='text-red-500 hover:text-red-700' onClick={() => router.push('/dashboard/profile/settings/delete-account')}>Delete Account</button>
      </div>
    </div>
  )
}
