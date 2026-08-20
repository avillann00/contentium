'use client'

import { ReactNode } from 'react'
import { useSession } from 'next-auth/react'
import { usePathname, useRouter } from 'next/navigation'

type ExtendedUser = {
  name?: string | null
  email?: string | null
  first_name?: string | null
  last_name?: string | null
}

const NAV_ITEMS = [
  { label: 'Dashboard', href: '/dashboard', isActive: (path: string) => path === '/dashboard' || path.startsWith('/dashboard/accounts') },
  { label: 'Connections', href: '/dashboard/profile/connections', isActive: (path: string) => path === '/dashboard/profile/connections' },
  { label: 'Profile', href: '/dashboard/profile', isActive: (path: string) => path === '/dashboard/profile' },
  { label: 'Pro', href: '/dashboard/profile/pro', isActive: (path: string) => path === '/dashboard/profile/pro' },
  { label: 'Settings', href: '/dashboard/profile/settings', isActive: (path: string) => path === '/dashboard/profile/settings' },
]

export default function Layout({ children }: { children: ReactNode }){
  const router = useRouter()
  const pathname = usePathname()
  const { data: session } = useSession()
  const user = session?.user as ExtendedUser | undefined

  const displayName = user?.first_name && user?.last_name
    ? `${user.first_name} ${user.last_name}`
    : user?.name ?? null

  return(
    <div className='w-screen h-screen flex'>
      {/* Rail */}
      <div className='w-60 h-full shrink-0 bg-deep border-r border-rail-line flex flex-col px-5 py-6'>
        <button
          onClick={() => router.push('/dashboard')}
          className='flex items-center gap-2 font-display text-cream text-xl'
        >
          <span className='w-2 h-2 rounded-full bg-signal shadow-[0_0_10px_1px_var(--color-signal)]' />
          Contentium
        </button>

        <nav className='mt-10 flex flex-col gap-1'>
          {NAV_ITEMS.map((item) => {
            const active = item.isActive(pathname)
            return (
              <button
                key={item.href}
                onClick={() => router.push(item.href)}
                className={`text-left text-sm px-2.5 py-2 rounded ${
                  active
                    ? 'text-cream bg-signal/15 border-l-2 border-signal pl-2'
                    : 'text-cream-soft hover:text-cream'
                }`}
              >
                {item.label}
              </button>
            )
          })}
        </nav>

        <div className='flex-1' />

        {(displayName || user?.email) && (
          <div className='text-xs text-cream-soft border-t border-rail-line pt-4'>
            {displayName && <div>{displayName}</div>}
            {user?.email && <div>{user.email}</div>}
          </div>
        )}
      </div>

      {/* Page content */}
      <div className='flex-1 h-full overflow-auto bg-paper'>
        {children}
      </div>
    </div>
  )
}
