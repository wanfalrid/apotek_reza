import type { OrderStatus } from '../../lib/shop'

const TONE: Record<OrderStatus, string> = {
  menunggu_verifikasi_resep: 'bg-accent-50 text-accent-700',
  menunggu_pembayaran: 'bg-accent-50 text-accent-700',
  diproses: 'bg-primary-100 text-primary',
  siap_diambil: 'bg-primary-100 text-primary',
  siap_diantar: 'bg-primary-100 text-primary',
  sedang_diantar: 'bg-primary text-white',
  selesai: 'bg-[#e3f4e8] text-[#0b6b2f]',
  dibatalkan: 'bg-surface text-ink-mute',
}

export function OrderStatusBadge({ status, label }: { status: OrderStatus; label: string }) {
  return <span className={`inline-flex shrink-0 rounded-full px-3 py-1 text-[0.8rem] font-semibold whitespace-nowrap ${TONE[status]}`}>{label}</span>
}
