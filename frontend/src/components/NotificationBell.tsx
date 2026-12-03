import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { IconBell } from './Icons'
import { useMe } from '../lib/auth'
import { formatDateTime } from '../lib/format'
import { useMarkNotificationRead, useNotifications } from '../lib/notifications'

/** Bell with unread count; the list opens as a small panel. Only for signed-in users. */
export function NotificationBell() {
  const { data: user } = useMe()
  const list = useNotifications(user?.id)
  const mark = useMarkNotificationRead()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    const onClick = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false)
    window.addEventListener('keydown', onKey)
    window.addEventListener('mousedown', onClick)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('mousedown', onClick)
    }
  }, [open])

  if (!user) return null
  const unread = list.data?.meta.unread ?? 0
  const items = list.data?.data ?? []

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        className="relative grid size-10 place-items-center rounded-full text-ink hover:bg-primary-50"
        aria-label={unread ? `Notifikasi, ${unread} belum dibaca` : 'Notifikasi'}
        aria-expanded={open}
        aria-controls="notif-panel"
        onClick={() => setOpen((v) => !v)}
      >
        <IconBell className="size-5" />
        {unread > 0 && (
          <span className="absolute top-1 right-1 grid min-w-4.5 place-items-center rounded-full bg-accent-700 px-1 text-[0.68rem] leading-4.5 font-bold text-white tabular-nums">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          id="notif-panel"
          className="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl bg-white shadow-[0_12px_40px_rgb(11_16_51/0.18)] ring-1 ring-line"
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="font-semibold">Notifikasi</p>
            {unread > 0 && (
              <button type="button" className="text-[0.85rem] font-semibold text-primary" onClick={() => mark.mutate('all')}>
                Tandai semua dibaca
              </button>
            )}
          </div>
          {items.length === 0 ? (
            <p className="px-4 py-8 text-center text-[0.92rem] text-ink-soft">Belum ada notifikasi.</p>
          ) : (
            <ul className="max-h-96 divide-y divide-line overflow-y-auto">
              {items.map((n) => (
                <li key={n.id}>
                  <Link
                    to={n.url ?? '#'}
                    onClick={() => {
                      if (!n.read) mark.mutate(n.id)
                      setOpen(false)
                    }}
                    className={`block px-4 py-3 hover:bg-surface-2 ${n.read ? '' : 'bg-primary-50/60'}`}
                  >
                    <p className="flex items-center gap-2 text-[0.92rem] font-semibold">
                      {!n.read && <span className="size-2 shrink-0 rounded-full bg-primary" aria-label="Belum dibaca" />}
                      {n.title}
                    </p>
                    <p className="mt-0.5 text-[0.88rem] leading-snug text-ink-soft">{n.body}</p>
                    <p className="mt-1 text-[0.78rem] text-ink-mute">{formatDateTime(n.created_at)}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
