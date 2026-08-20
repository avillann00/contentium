'use client'

import SiteNav from '../components/SiteNav'

export default function Pricing(){
  return(
    <div className='w-screen min-h-screen bg-paper flex flex-col items-center pt-28 px-4 pb-10'>
      <SiteNav />

      <h1 className='font-display text-3xl text-ink mb-6'>Pricing</h1>

      <section className='w-full max-w-4xl bg-paper-raised border border-line rounded-lg flex flex-row text-ink'>
        <div className='w-1/2 flex flex-col items-center gap-2 border-r border-line px-6 py-8'>
          <h2 className='font-display text-xl'>Free tier</h2>
          <div className='text-signal font-mono text-sm mb-4'>Free</div>
          <ul className='text-sm text-ink-soft flex flex-col gap-1 text-center'>
            <li>Content management</li>
            <li>Social media integration</li>
            <li>Use of graphs</li>
          </ul>
        </div>

        <div className='w-1/2 flex flex-col items-center gap-2 px-6 py-8'>
          <h2 className='font-display text-xl'>Pro tier</h2>
          <div className='text-signal font-mono text-sm mb-4'>$4.99/month</div>
          <ul className='text-sm text-ink-soft flex flex-col gap-1 text-center'>
            <li>Content management</li>
            <li>Social media integration</li>
            <li>Use of graphs</li>
            <li>Access to AI</li>
            <li>Machine learning insights</li>
          </ul>
        </div>
      </section>
    </div>
  )
}
