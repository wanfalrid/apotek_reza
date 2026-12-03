import { useEffect, useState, type MouseEvent } from 'react'
import { Link } from 'react-router'
import { messages, useSiteInfo } from '../lib/siteInfo'
import { scrollToChapter } from '../lib/scroll'
import type { ChapterId } from '../lib/store'
import { useMe } from '../lib/auth'
import { IconChat, IconClose, IconMenu, Logo } from './Icons'
import { CartLink } from './shop/SiteHeader'

const LINKS: { label: string; chapter: ChapterId }[] = [
  { label: 'Katalog', chapter: 'katalog' },
  { label: 'Layanan', chapter: 'layanan' },
  { label: 'Cara Pesan', chapter: 'cara-pesan' },
  { label: 'Kunjungi', chapter: 'kunjungi' },
]

export function Navbar() {
  const { waLink } = useSiteInfo()
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const { data: user } = useMe()
  const account = user ? { to: user.home_path, label: 'Akun' } : { to: '/masuk', label: 'Masuk' }

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const go = (chapter: ChapterId | 'top') => (e: MouseEvent) => {
    e.preventDefault()
    setOpen(false)
    scrollToChapter(chapter)
  }

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-5 sm:pt-4">
      <nav
        aria-label="Navigasi utama"
        className={`mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 rounded-full pr-2 pl-4 transition-[background-color,box-shadow,border-color] duration-300 sm:pl-5 ${
          scrolled || open ? 'panel' : 'border border-transparent'
        }`}
      >
        <a href="#hero" onClick={go('top')} className="rounded-full" aria-label="Apotek Reza, ke atas">
          <Logo />
        </a>

        <ul className="hidden items-center gap-1 lg:flex">
          <li>
            <Link to="/produk" className="rounded-full px-3.5 py-2 text-[0.92rem] font-semibold text-primary transition-colors hover:text-primary-600">
              Produk
            </Link>
          </li>
          <li>
            <Link to="/konsultasi" className="rounded-full px-3.5 py-2 text-[0.92rem] font-semibold text-primary transition-colors hover:text-primary-600">
              Konsultasi
            </Link>
          </li>
          {LINKS.map((l) => (
            <li key={l.chapter}>
              <a
                href={`#${l.chapter}`}
                onClick={go(l.chapter)}
                className="rounded-full px-3.5 py-2 text-[0.92rem] font-medium text-ink-soft transition-colors hover:text-ink"
              >
                {l.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-1.5">
          <CartLink />
          <Link
            to={account.to}
            className="hidden min-h-10 items-center rounded-full px-4 text-[0.92rem] font-semibold text-ink transition-colors hover:text-primary sm:inline-flex"
          >
            {account.label}
          </Link>
          <a
            href={waLink(messages.general)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary min-h-10 px-4 text-[0.88rem] max-xl:size-10 max-xl:px-0"
          >
            <IconChat className="size-[1.1rem]" />
            <span className="max-xl:sr-only">Pesan via WhatsApp</span>
          </a>
          <button
            type="button"
            className="grid size-10 place-items-center rounded-full text-ink lg:hidden"
            aria-expanded={open}
            aria-controls="menu-seluler"
            aria-label={open ? 'Tutup menu' : 'Buka menu'}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <IconClose className="size-5" /> : <IconMenu className="size-5" />}
          </button>
        </div>
      </nav>

      <div
        id="menu-seluler"
        hidden={!open}
        className="panel mx-auto mt-2 max-w-7xl rounded-3xl p-2 lg:hidden"
      >
        <ul>
          <li>
            <Link
              to="/produk"
              onClick={() => setOpen(false)}
              className="flex min-h-12 items-center rounded-2xl px-4 text-base font-semibold text-primary active:bg-white/60"
            >
              Produk
            </Link>
          </li>
          <li>
            <Link
              to="/konsultasi"
              onClick={() => setOpen(false)}
              className="flex min-h-12 items-center rounded-2xl px-4 text-base font-semibold text-primary active:bg-white/60"
            >
              Konsultasi
            </Link>
          </li>
          {LINKS.map((l) => (
            <li key={l.chapter}>
              <a
                href={`#${l.chapter}`}
                onClick={go(l.chapter)}
                className="flex min-h-12 items-center rounded-2xl px-4 text-base font-medium text-ink active:bg-white/60"
              >
                {l.label}
              </a>
            </li>
          ))}
          <li className="border-t border-line pt-1 sm:hidden">
            <Link
              to={account.to}
              onClick={() => setOpen(false)}
              className="flex min-h-12 items-center rounded-2xl px-4 text-base font-semibold text-primary active:bg-white/60"
            >
              {account.label}
            </Link>
          </li>
        </ul>
      </div>
    </header>
  )
}
