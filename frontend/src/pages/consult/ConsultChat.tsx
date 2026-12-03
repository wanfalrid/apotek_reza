import { Link, useParams } from 'react-router'
import { ChatThread } from '../../components/consult/ChatThread'
import { ShopLayout } from '../../components/shop/SiteHeader'

export default function ConsultChat() {
  const { id = '' } = useParams()
  return (
    <ShopLayout>
      <div className="mx-auto max-w-3xl">
        <Link to="/konsultasi" className="text-[0.92rem] font-semibold text-primary">
          ← Semua konsultasi
        </Link>
        <div className="mt-4">
          <ChatThread id={id} mode="customer" />
        </div>
      </div>
    </ShopLayout>
  )
}
