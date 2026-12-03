import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router'
import { useLogout, useMe } from '../lib/auth'
import { IconClose, IconMenu, Logo } from './Icons'
import { NotificationBell } from './NotificationBell'

export type ShellNavItem = { to: string; label: string; end?: boolean }

type AppShellProps = {
  area: string
  nav: ShellNavItem[]
  children: ReactNode
}

/** Layout for every signed-in panel (pelanggan, apoteker, kurir, admin). */
export function AppShell({ area, nav, children }: AppShellProps) {
  const { data: user } = useMe()
  const logout = useLogout()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const signOut = () => logout.mutate(undefined, { onSettled: () => navigate('/masuk', { replace: true }) })

  // Long menus (admin) get their own scrollable row under the header instead of crowding it.
  const wide = nav.length > 4

  const links = (
    <ul className="flex flex-col gap-1 md:flex-row md:items-center">
      {nav.map((item) => (
        <li key={item.to}>
          <NavLink
            to={item.to}
            end={item.end}
            onClick={() => setOpen(false)}
            className={({ isActive }) =>
              `flex min-h-11 items-center rounded-full px-4 text-[0.93rem] font-medium transition-colors ${
                isActive ? 'bg-primary-50 text-primary' : 'text-ink-soft hover:text-ink'
              }`
            }
          >
            {item.label}
          </NavLink>
        </li>
      ))}
    </ul>
  )

  return (
    <div className="min-h-svh bg-surface">
      <header className="sticky top-0 z-40 border-b border-line bg-surface-2/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
          <Link to="/" className="rounded-full" aria-label="Apotek Reza, ke beranda">
            <Logo />
          </Link>
          <span className="hidden rounded-full bg-primary-100 px-3 py-1 text-[0.78rem] font-semibold text-primary sm:inline">
            {area}
          </span>
          {!wide && (
            <nav aria-label={`Navigasi ${area}`} className="ml-4 hidden md:block">
              {links}
            </nav>
          )}
          <div className="ml-auto flex items-center gap-2">
            <NotificationBell />
            <span className="hidden max-w-[14rem] truncate text-[0.9rem] text-ink-soft lg:inline">{user?.name}</span>
            <button
              type="button"
              onClick={signOut}
              disabled={logout.isPending}
              className="btn btn-ghost min-h-10 px-4 text-[0.88rem]"
            >
              Keluar
            </button>
            <button
              type="button"
              className="grid size-10 place-items-center rounded-full md:hidden"
              aria-expanded={open}
              aria-controls="panel-menu"
              aria-label={open ? 'Tutup menu' : 'Buka menu'}
              onClick={() => setOpen((v) => !v)}
            >
              {open ? <IconClose className="size-5" /> : <IconMenu className="size-5" />}
            </button>
          </div>
        </div>
        {wide && (
          <nav aria-label={`Navigasi ${area}`} className="hidden border-t border-line md:block">
            <div className="mx-auto max-w-7xl overflow-x-auto px-4 py-1.5 sm:px-6 [&_ul]:w-max">{links}</div>
          </nav>
        )}
        <nav id="panel-menu" hidden={!open} aria-label={`Navigasi ${area}`} className="border-t border-line px-4 py-2 md:hidden">
          {links}
        </nav>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">{children}</main>
    </div>
  )
}

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[1.9rem] leading-tight font-semibold tracking-[-0.03em] text-ink">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl leading-relaxed text-ink-soft">{description}</p>}
      </div>
      {actions}
    </div>
  )
}

/** Empty state for a list that has nothing in it yet. */
export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-surface-2 px-6 py-10 text-center">
      <p className="font-semibold text-ink">{title}</p>
      {children && <p className="mx-auto mt-1.5 max-w-md text-[0.93rem] leading-relaxed text-ink-soft">{children}</p>}
    </div>
  )
}
