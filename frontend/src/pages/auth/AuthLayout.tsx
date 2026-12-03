import { Suspense, lazy, useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { IconChat, IconClock, IconUpload, Logo, LogoMark } from '../../components/Icons'
import { ViewerBoundary } from '../../components/shop/ViewerBoundary'
import { hasWebGL, isWeakDevice } from '../../lib/weakDevice'

// The panel capsule (and the WebGL bundle) loads after the form, and only where the panel shows.
const AuthCapsule = lazy(() => import('../../components/auth/AuthCapsule'))

const BENEFITS = [
  { icon: IconClock, text: 'Riwayat pesanan' },
  { icon: IconUpload, text: 'Unggah resep' },
  { icon: IconChat, text: 'Tanya apoteker' },
]

/**
 * True while the panel is visible (`lg`) and tall enough for the capsule; on shorter screens the
 * capsule area is left out so the page does not scroll.
 */
const ROOMY = '(min-width: 1024px) and (min-height: 761px)'
function useWide() {
  const query = ROOMY
  const [wide, setWide] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const on = () => setWide(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return wide
}

/** Decorative capsule outline: the panel's picture when there is no 3D. */
function CapsuleOutline() {
  return (
    <svg
      data-capsule-outline
      viewBox="0 0 200 420"
      className="pointer-events-none absolute -right-16 -bottom-24 h-[30rem] rotate-[28deg] text-white/10"
      aria-hidden="true"
    >
      <rect x="10" y="10" width="180" height="400" rx="90" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M10 210h180" stroke="currentColor" strokeWidth="2" />
    </svg>
  )
}

type AuthLayoutProps = {
  title: string
  subtitle?: ReactNode
  children: ReactNode
  footer?: ReactNode
}

export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  const wide = useWide()
  const show3d = wide && hasWebGL() && !isWeakDevice()
  return (
    <div className="grid min-h-svh bg-surface lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="relative hidden overflow-hidden bg-primary p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <Link to="/" className="inline-flex items-center gap-3 self-start rounded-full">
          <LogoMark className="size-11" />
          <span className="font-display text-xl font-semibold tracking-[-0.02em]">Apotek Reza</span>
        </Link>
        <div className="relative my-6 min-h-0 flex-1 [@media(max-height:760px)]:hidden">
          {show3d && (
            <ViewerBoundary fallback={<CapsuleOutline />}>
              <Suspense fallback={null}>
                <AuthCapsule />
              </Suspense>
            </ViewerBoundary>
          )}
        </div>
        <div className="relative max-w-sm">
          <p className="font-display text-[2.4rem] leading-[1.02] font-semibold tracking-[-0.03em]">
            Apotek yang sudah Anda kenal, kini bisa{' '}
            <em className="font-serif font-normal tracking-normal">dipesan dari rumah.</em>
          </p>
          <p className="mt-5 leading-relaxed text-white/80">Sindangkasih, Purwakarta, Jawa Barat</p>
          <ul data-benefits className="mt-7 space-y-2.5">
            {BENEFITS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 font-medium">
                <span className="grid size-8 place-items-center rounded-full bg-white/15">
                  <Icon className="size-[1.05rem]" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        {!show3d && <CapsuleOutline />}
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
