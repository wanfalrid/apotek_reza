import { AppShell, PageHeader } from '../../components/AppShell'
import { OrderBoard } from '../../components/staff/OrderBoard'
import { useMe } from '../../lib/auth'
import { APOTEKER_NAV } from './nav'

export default function ApotekerHome() {
  const { data: user } = useMe()
  return (
    <AppShell area="Apoteker" nav={APOTEKER_NAV}>
      <PageHeader
        title={`Selamat bertugas, ${user?.name ?? ''}`}
        description="Periksa resep, lalu siapkan pesanan yang sudah dibayar atau dipilih bayar di tempat. Daftar diperbarui tiap 30 detik."
      />
      <OrderBoard />
    </AppShell>
  )
}
