'use client'

import { useRouter } from 'next/navigation'
import SiteNav from './components/SiteNav'

export default function Home(){
  const router = useRouter()

  return(
    <div className='w-screen min-h-screen bg-paper flex flex-col items-center pt-28 px-4 pb-10'>
      <SiteNav />

      <section className='bg-paper-raised border border-line p-10 rounded-lg max-w-4xl mx-auto text-ink'>
        <h1 className='font-display text-3xl mb-5'>About</h1>
        <p>
          This app aims to enable content creators.
          It allows you to connect all of your social media accounts so that you can manage them all in one place.
        </p>
        <p className='mt-5'>
          We plan to use machine learning and artificial intelligence in order to help content creators maximize your growth.
          We will also include features to see how well you are doing with advanced graphs and statistics.
        </p>
        <p className='mt-5 text-ink-soft text-sm'>
          This app uses Next.js for the front end, deployed on Vercel.
          The backend is built with FastAPI, deployed on Heroku.
          The database is PostgreSQL, hosted on Supabase.
        </p>
      </section>

      <button
        className='bg-paper-raised border border-line p-6 rounded-lg max-w-4xl w-full mx-auto text-ink mt-6 text-left hover:border-signal transition-colors'
        onClick={() => router.push('/pricing')}
      >
        View pricing
      </button>

      <button
        className='bg-paper-raised border border-line p-6 rounded-lg max-w-4xl w-full mx-auto text-ink mt-6 text-left hover:border-signal transition-colors'
        onClick={() => router.push('/contact')}
      >
        Contact
      </button>
    </div>
  )
}
