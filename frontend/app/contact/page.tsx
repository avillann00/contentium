'use client'

import SiteNav from '../components/SiteNav'

export default function Contact(){
  return(
    <div className='w-screen min-h-screen bg-paper flex flex-col items-center pt-28 px-4'>
      <SiteNav />
      <section className='bg-paper-raised border border-line p-8 rounded-lg max-w-4xl mx-auto text-ink mt-10 w-full'>
        <h1 className='font-display text-2xl mb-6 text-center'>Contact</h1>
        <div className='grid sm:grid-cols-2 md:grid-cols-3 gap-6 justify-center text-center'>
          <div>
            <h2 className='font-mono text-xs tracking-wider uppercase text-ink-soft mb-1'>Email</h2>
            <a
              href='mailto:avillann00@gmail.com'
              target='_blank'
              rel='noopener noreferrer'
              className='text-signal hover:underline text-sm'
            >
              avillann00@gmail.com
            </a>
          </div>
          <div>
            <h2 className='font-mono text-xs tracking-wider uppercase text-ink-soft mb-1'>GitHub</h2>
            <a
              href='https://github.com/avillann00'
              target='_blank'
              rel='noopener noreferrer'
              className='text-signal hover:underline text-sm'
            >
              GitHub Profile
            </a>
          </div>
          <div>
            <h2 className='font-mono text-xs tracking-wider uppercase text-ink-soft mb-1'>LinkedIn</h2>
            <a
              href='https://www.linkedin.com/in/austin-villanueva-56abbb2b2'
              target='_blank'
              rel='noopener noreferrer'
              className='text-signal hover:underline text-sm'
            >
              LinkedIn Profile
            </a>
          </div>
        </div>
      </section>
    </div>
  )
}
