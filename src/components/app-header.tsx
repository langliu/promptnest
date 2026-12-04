import { Link, useRouterState } from '@tanstack/react-router'

import { AppLogo } from '@/components/app-logo'
import { cn } from '@/lib/utils'

function NavLink({
  to,
  children,
  exact,
}: {
  to: string
  children: React.ReactNode
  exact?: boolean
}) {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })
  const isActive = exact ? pathname === to : pathname.startsWith(to)

  return (
    <Link
      to={to}
      className={cn(
        'px-3.5 py-2 text-sm font-medium transition-colors',
        isActive ? 'text-white' : 'text-white/55 hover:text-white/90',
      )}
    >
      {children}
    </Link>
  )
}

export function AppHeader() {
  return (
    <header className='pointer-events-none fixed inset-x-0 top-0 z-50'>
      <div className='relative flex justify-center px-3 pt-4 sm:px-5'>
        <nav
          className={cn(
            'pointer-events-auto relative isolate flex h-12 w-full max-w-160',
            'items-center justify-between gap-3 px-3.5',
            'rounded-[14px]',
            'shadow-[0_18px_44px_-24px_rgba(0,0,0,0.78)]',
          )}
        >
          <div
            aria-hidden='true'
            className='absolute inset-0 rounded-[14px] bg-[#17111f]/82 backdrop-blur-2xl backdrop-saturate-150'
          />
          <div
            aria-hidden='true'
            className={cn(
              'absolute inset-0 rounded-[14px] border border-white/8',
              'shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),inset_0_-10px_22px_-16px_rgba(0,0,0,0.38)]',
            )}
          />

          <div className='relative z-10 flex min-w-0 items-center gap-4'>
            <Link
              to='/'
              className='flex shrink-0 items-center gap-2 rounded-lg py-1.5 text-white transition-opacity hover:opacity-90'
            >
              <AppLogo className='size-5' />
              <span className='text-[0.9375rem] font-semibold tracking-tight'>PromptNest</span>
            </Link>
          </div>

          <div className='relative z-10 flex items-center gap-1'>
            <NavLink to='/' exact>
              首页
            </NavLink>
            <NavLink to='/gallery'>画廊</NavLink>
          </div>
        </nav>
      </div>
    </header>
  )
}
