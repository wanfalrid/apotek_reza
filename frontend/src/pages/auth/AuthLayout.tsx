import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Logo, LogoMark } from '../../components/Icons'

type AuthLayoutProps = {
  title: string
  subtitle?: ReactNode
  children: ReactNode
  footer?: ReactNode
}

export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className="grid min-h-svh bg-surface lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="relative hidden overflow-hidden bg-primary p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <Link to="/" className="inline-flex items-center gap-3 self-start rounded-full">
          <LogoMark className="size-11" />
          <span className="font-display text-xl font-semibold tracking-[-0.02em]">Apotek Reza</span>
        </Link>
        <div className="max-w-sm">
          <p className="font-display text-[2.4rem] leading-[1.02] font-semibold tracking-[-0.03em]">
            Apotek yang sudah Anda kenal, kini bisa{' '}
            <em className="font-serif font-normal tracking-normal">dipesan dari rumah.</em>
          </p>
          <p className="mt-5 leading-relaxed text-white/80">Sindangkasih, Purwakarta, Jawa Barat</p>
        </div>
        {/* Decorative capsule outline, echoing the 3D hero. */}
        <svg
          viewBox="0 0 200 420"
          className="pointer-events-none absolute -right-16 -bottom-24 h-[30rem] rotate-[28deg] text-white/10"
          aria-hidden="true"
        >
          <rect x="10" y="10" width="180" height="400" rx="90" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M10 210h180" stroke="currentColor" strokeWidth="2" />
        </svg>
      </aside>

      <main className="flex flex-col px-5 py-6 sm:px-10">
        <Link to="/" className="self-start rounded-full lg:hidden">
          <Logo />
        </Link>
        <div className="mx-auto flex w-full max-w-[26rem] flex-1 flex-col justify-center py-10">
          <h1 className="text-[2rem] leading-tight font-semibold tracking-[-0.03em] text-ink">{title}</h1>
          {subtitle && <p className="mt-2 leading-relaxed text-ink-soft">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-[0.95rem] text-ink-soft">{footer}</div>}
        </div>
      </main>
    </div>
  )
}
