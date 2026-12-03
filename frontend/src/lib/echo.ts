import { useEffect, useSyncExternalStore } from 'react'
import Echo from 'laravel-echo'
import Pusher from 'pusher-js'
import { api } from './api'

/**
 * Laravel Echo over Reverb, created on first use (only pages that need live updates load it).
 * Every caller must also work without it: when the socket is down, pages poll every 10 s.
 */

type State = 'off' | 'connecting' | 'connected' | 'unavailable'
let state: State = 'off'
const listeners = new Set<() => void>()
const setState = (s: State) => {
  state = s
  listeners.forEach((l) => l())
}

let echo: Echo<'reverb'> | null = null

function getEcho(): Echo<'reverb'> | null {
  const key = import.meta.env.VITE_REVERB_APP_KEY as string | undefined
  if (!key) return null
  if (echo) return echo

  const scheme = (import.meta.env.VITE_REVERB_SCHEME as string | undefined) ?? (location.protocol === 'https:' ? 'https' : 'http')
  const port = Number(import.meta.env.VITE_REVERB_PORT ?? (scheme === 'https' ? 443 : 80))
  ;(window as unknown as { Pusher: typeof Pusher }).Pusher = Pusher

  echo = new Echo({
    broadcaster: 'reverb',
    key,
    wsHost: (import.meta.env.VITE_REVERB_HOST as string | undefined) || location.hostname,
    wsPort: port,
    wssPort: port,
    forceTLS: scheme === 'https',
    enabledTransports: ['ws', 'wss'],
    // Private channels are authorised with the SPA's Sanctum session (cookie + XSRF), via axios.
    authorizer: (channel: { name: string }) => ({
      authorize: (socketId: string, callback: (error: Error | null, data: { auth: string } | null) => void) => {
        api
          .post<{ auth: string }>('/broadcasting/auth', { socket_id: socketId, channel_name: channel.name })
          .then((r) => callback(null, r.data))
          .catch((e: Error) => callback(e, null))
      },
    }),
  })

  setState('connecting')
  const connection = (echo.connector as unknown as { pusher: Pusher }).pusher.connection
  connection.bind('state_change', ({ current }: { current: string }) => {
    setState(current === 'connected' ? 'connected' : current === 'connecting' || current === 'initialized' ? 'connecting' : 'unavailable')
  })
  return echo
}

/** True while the socket is up. Use it to decide how often to poll. */
export function useRealtimeConnected() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => state === 'connected',
  )
}

type Handlers = Record<string, (payload: never) => void>

/** Listen to a private channel while mounted. Event names are the server's broadcastAs() values. */
export function usePrivateChannel(name: string | null, handlers: Handlers) {
  useEffect(() => {
    if (!name) return
    const e = getEcho()
    if (!e) return
    const channel = e.private(name)
    for (const [event, fn] of Object.entries(handlers)) channel.listen(`.${event}`, fn)
    return () => {
      for (const event of Object.keys(handlers)) channel.stopListening(`.${event}`)
      e.leave(name)
    }
    // Handlers are expected to be stable (they only touch the query cache).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name])
}

/** Laravel's per-user notification channel. */
export function useUserNotifications(userId: number | undefined, onNotification: () => void) {
  useEffect(() => {
    if (!userId) return
    const e = getEcho()
    if (!e) return
    const name = `App.Models.User.${userId}`
    e.private(name).notification(onNotification)
    return () => e.leave(name)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId])
}
