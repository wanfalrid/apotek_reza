import type { ShellNavItem } from '../../components/AppShell'

export const ADMIN_NAV: ShellNavItem[] = [
  { to: '/admin', label: 'Dasbor', end: true },
  { to: '/admin/pesanan', label: 'Pesanan' },
  { to: '/admin/produk', label: 'Produk' },
  { to: '/admin/kategori', label: 'Kategori' },
  { to: '/admin/resep', label: 'Resep' },
  { to: '/admin/konsultasi', label: 'Konsultasi' },
  { to: '/admin/laporan', label: 'Laporan' },
  { to: '/admin/pengguna', label: 'Pengguna & staf' },
  { to: '/admin/pengaturan', label: 'Pengaturan toko' },
]
