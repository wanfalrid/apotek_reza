import { NotificationBell } from '../NotificationBell'
import { useEffect, useState } from 'react'
import { Link, NavLink } from 'react-router'
import { useMe } from '../../lib/auth'
import { useCart } from '../../lib/shop'
import { IconClose, IconMenu, Logo } from '../Icons'

const NAV = [
  { to: '/produk', label: 'Produk' },
  { to: '/konsultasi', label: 'Konsultasi' },
  { to: '/#layanan', label: 'Layanan', plain: true },
  { to: '/#kunjungi', label: 'Kunjungi', plain: true },
]

export function CartIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M3.5 4.5h2l2.2 10.2a1.5 1.5 0 0 0 1.5 1.2h7.9a1.5 1.5 0 0 0 1.5-1.1l1.4-6.3H6.6" />
      <circle cx="9.5" cy="19.5" r="1.3" />
      <circle cx="17" cy="19.5" r="1.3" />
    </svg>
  )
}

/** Cart button with item count; only customers have a cart. */
export function CartLink() {
  const { data: user } = useMe()
  const { data: cart } = useCart()
  if (user && user.role !== 'customer') return null
  const count = cart?.meta.items_count ?? 0
  return (
    <Link
      to={user ? '/keranjang' : '/masuk?next=%2Fkeranjang'}
      className="relative grid size-10 place-items-center rounded-full text-ink transition-colors hover:bg-primary-50"
      aria-label={count ? `Keranjang, ${count} barang` : 'Keranjang'}
    >
      <CartIcon className="size-[1.35rem]" />
      {count > 0 && (
        <span className="absolute -top-0.5 -right-0.5 grid min-w-5 place-items-center rounded-full bg-accent-700 px-1 text-[0.7rem] leading-5 font-bold text-white tabular-nums">
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  )
}

/** Header for the shop pages (catalogue, product, cart, checkout, order). */
export function SiteHeader() {
  const { data: user } = useMe()
  const [open, setOpen] = useState(false)
  const account = user ? { to: user.home_path, label: 'Akun' } : { to: '/masuk', label: 'Masuk' }

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex min-h-11 items-center rounded-full px-4 text-[0.93rem] font-medium transition-colors ${
      isActive ? 'text-primary' : 'text-ink-soft hover:text-ink'
    }`

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface-2/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6">
        <Link to="/" className="rounded-full" aria-label="Apotek Reza, ke beranda">
          <Logo />
        </Link>
        <nav aria-label="Navigasi utama" className="ml-6 hidden md:block">
          <ul className="flex items-center gap-1">
            {NAV.map((item) => (
              <li key={item.to}>
                {item.plain ? (
                  <a href={item.to} className={linkClass({ isActive: false })}>
                    {item.label}
                  </a>
                ) : (
                  <NavLink to={item.to} className={linkClass}>
                    {item.label}
                  </NavLink>
                )}
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <NotificationBell />
          <CartLink />
          <Link to={account.to} className="btn btn-ghost hidden min-h-10 px-4 text-[0.88rem] sm:inline-flex">
            {account.label}
          </Link>
          <button
            type="button"
            className="grid size-10 place-items-center rounded-full md:hidden"
            aria-expanded={open}
            aria-controls="site-menu"
            aria-label={open ? 'Tutup menu' : 'Buka menu'}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <IconClose className="size-5" /> : <IconMenu className="size-5" />}
          </button>
        </div>
      </div>
      <nav id="site-menu" hidden={!open} aria-label="Navigasi utama" className="border-t border-line px-4 py-2 md:hidden">
        <ul>
          {NAV.map((item) => (
            <li key={item.to}>
              {item.plain ? (
                <a href={item.to} onClick={() => setOpen(false)} className="flex min-h-12 items-center px-2 text-base font-medium text-ink">
                  {item.label}
                </a>
              ) : (
                <Link to={item.to} onClick={() => setOpen(false)} className="flex min-h-12 items-center px-2 text-base font-medium text-ink">
                  {item.label}
                </Link>
              )}
            </li>
          ))}
          <li className="border-t border-line">
            <Link to={account.to} onClick={() => setOpen(false)} className="flex min-h-12 items-center px-2 text-base font-semibold text-primary">
              {account.label}
            </Link>
          </li>
        </ul>
      </nav>
    </header>
  )
}

export function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-svh bg-surface">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">{children}</main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-wrap gap-x-5 gap-y-1 px-4 py-6 text-[0.85rem] text-ink-mute sm:px-6">
          <span>© {new Date().getFullYear()} Apotek Reza</span>
          <Link to="/kebijakan-privasi" className="hover:text-ink">
            Kebijakan Privasi
          </Link>
          <Link to="/syarat-layanan" className="hover:text-ink">
            Syarat Layanan
          </Link>
        </div>
      </footer>
    </div>
  )
}
