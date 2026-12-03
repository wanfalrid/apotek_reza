import { useSearchParams } from 'react-router'
import { AppShell, PageHeader } from '../../components/AppShell'
import { OrderBoard } from '../../components/staff/OrderBoard'
import { ADMIN_NAV } from './nav'

export default function AdminOrders() {
  const [params] = useSearchParams()
  return (
    <AppShell area="Admin" nav={ADMIN_NAV}>
      <PageHeader title="Pesanan" description="Semua pesanan toko. Admin juga bisa mencatat langkah pengantaran sampai panel kurir tersedia." />
      <OrderBoard canRecordDelivery initialTab={params.get('tab') ?? 'aktif'} />
    </AppShell>
  )
}
