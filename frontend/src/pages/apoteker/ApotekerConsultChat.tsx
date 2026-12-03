import { Link, useParams } from 'react-router'
import { AppShell } from '../../components/AppShell'
import { ChatThread } from '../../components/consult/ChatThread'
import { APOTEKER_NAV } from './nav'

export default function ApotekerConsultChat() {
  const { id = '' } = useParams()
  return (
    <AppShell area="Apoteker" nav={APOTEKER_NAV}>
      <div className="mx-auto max-w-3xl">
        <Link to="/apoteker/konsultasi" className="text-[0.92rem] font-semibold text-primary">
          ← Antrean konsultasi
        </Link>
        <div className="mt-4">
          <ChatThread id={id} mode="apoteker" />
        </div>
      </div>
    </AppShell>
  )
}
