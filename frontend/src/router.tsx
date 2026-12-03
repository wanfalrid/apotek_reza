import { Link, Outlet, ScrollRestoration, createBrowserRouter, isRouteErrorResponse, useRouteError } from 'react-router'
import { Logo } from './components/Icons'
import { GuestOnly, RequireRole } from './routes/guards'

/** Each page is its own chunk: the 3D landing (three.js, GSAP, Lenis) loads only on "/". */
const page = (load: () => Promise<{ default: React.ComponentType }>) => async () => ({ Component: (await load()).default })

function RootLayout() {
  return (
    <>
      <ScrollRestoration />
      <Outlet />
    </>
  )
}

function NotFound() {
  return (
    <ErrorScreen title="Halaman tidak ditemukan" body="Alamat yang Anda buka tidak ada atau sudah dipindahkan." />
  )
}

function RouteError() {
  const error = useRouteError()
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFound />
  // A new deploy can remove old lazy chunks: a reload fetches the current ones.
  const chunkFailed = error instanceof TypeError && /dynamically imported module|Importing a module script/i.test(error.message)
  return (
    <ErrorScreen
      title={chunkFailed ? 'Versi baru tersedia' : 'Terjadi kesalahan'}
      body={chunkFailed ? 'Muat ulang halaman untuk melanjutkan.' : 'Coba muat ulang halaman. Jika masih terjadi, hubungi apotek lewat WhatsApp.'}
      reload
    />
  )
}

function ErrorScreen({ title, body, reload }: { title: string; body: string; reload?: boolean }) {
  return (
    <main className="grid min-h-svh place-items-center bg-surface px-5">
      <div className="max-w-md text-center">
        <Link to="/" className="inline-flex rounded-full">
          <Logo />
        </Link>
        <h1 className="mt-8 text-[2rem] leading-tight font-semibold tracking-[-0.03em]">{title}</h1>
        <p className="mt-3 leading-relaxed text-ink-soft">{body}</p>
        <div className="mt-8 flex justify-center gap-2.5">
          {reload && (
            <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
              Muat ulang
            </button>
          )}
          <Link to="/" className={reload ? 'btn btn-ghost' : 'btn btn-primary'}>
            Ke beranda
          </Link>
        </div>
      </div>
    </main>
  )
}

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    errorElement: <RouteError />,
    children: [
      { path: '/', lazy: page(() => import('./pages/Home')) },
      {
        element: <GuestOnly />,
        children: [
          { path: '/masuk', lazy: page(() => import('./pages/auth/Login')) },
          { path: '/daftar', lazy: page(() => import('./pages/auth/Register')) },
          { path: '/lupa-password', lazy: page(() => import('./pages/auth/ForgotPassword')) },
        ],
      },
      { path: '/reset-password', lazy: page(() => import('./pages/auth/ResetPassword')) },
      { path: '/produk', lazy: page(() => import('./pages/shop/Products')) },
      { path: '/produk/:slug', lazy: page(() => import('./pages/shop/ProductDetail')) },
      { path: '/konsultasi', lazy: page(() => import('./pages/consult/ConsultHome')) },
      { path: '/kebijakan-privasi', lazy: page(() => import('./pages/legal/PrivacyPolicy')) },
      { path: '/syarat-layanan', lazy: page(() => import('./pages/legal/Terms')) },
      {
        element: <RequireRole roles={['customer']} />,
        children: [
          { path: '/keranjang', lazy: page(() => import('./pages/shop/Cart')) },
          { path: '/checkout', lazy: page(() => import('./pages/shop/Checkout')) },
          { path: '/konsultasi/:id', lazy: page(() => import('./pages/consult/ConsultChat')) },
        ],
      },
      {
        // The API decides who may open an order (owner, apoteker, admin).
        element: <RequireRole roles={['customer', 'apoteker', 'admin']} />,
        children: [{ path: '/pesanan/:code', lazy: page(() => import('./pages/shop/OrderDetail')) }],
      },
      {
        element: <RequireRole roles={['customer']} />,
        children: [{ path: '/akun', lazy: page(() => import('./pages/account/AccountHome')) }],
      },
      {
        element: <RequireRole roles={['apoteker']} />,
        children: [
          { path: '/apoteker', lazy: page(() => import('./pages/apoteker/ApotekerHome')) },
          { path: '/apoteker/konsultasi', lazy: page(() => import('./pages/apoteker/ApotekerConsults')) },
          { path: '/apoteker/konsultasi/:id', lazy: page(() => import('./pages/apoteker/ApotekerConsultChat')) },
        ],
      },
      {
        element: <RequireRole roles={['kurir']} />,
        children: [
          { path: '/kurir', lazy: page(() => import('./pages/kurir/KurirHome')) },
          { path: '/kurir/pesanan/:code', lazy: page(() => import('./pages/kurir/KurirOrder')) },
        ],
      },
      {
        element: <RequireRole roles={['admin']} />,
        children: [
          { path: '/admin', lazy: page(() => import('./pages/admin/AdminHome')) },
          { path: '/admin/pesanan', lazy: page(() => import('./pages/admin/AdminOrders')) },
          { path: '/admin/produk', lazy: page(() => import('./pages/admin/AdminProducts')) },
          { path: '/admin/produk/:id', lazy: page(() => import('./pages/admin/AdminProductForm')) },
          { path: '/admin/kategori', lazy: page(() => import('./pages/admin/AdminCategories')) },
          { path: '/admin/resep', lazy: page(() => import('./pages/admin/AdminPrescriptions')) },
          { path: '/admin/konsultasi', lazy: page(() => import('./pages/admin/AdminConsults')) },
          { path: '/admin/konsultasi/:id', lazy: page(() => import('./pages/admin/AdminConsults')) },
          { path: '/admin/laporan', lazy: page(() => import('./pages/admin/AdminReports')) },
          { path: '/admin/pengaturan', lazy: page(() => import('./pages/admin/AdminSettings')) },
          { path: '/admin/pengguna', lazy: page(() => import('./pages/admin/AdminUsers')) },
        ],
      },
      { path: '*', element: <NotFound /> },
    ],
  },
])
