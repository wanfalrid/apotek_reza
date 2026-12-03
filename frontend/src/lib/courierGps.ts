import { useEffect, useRef, useState } from 'react'
import { isApiError } from './api'
import { sendLocation } from './kurir'

export const GPS_INTERVAL_MS = 12_000

export type GpsState = { status: 'idle' | 'waiting' | 'sharing' | 'denied' | 'unsupported' | 'error'; lastSentAt: number | null; accuracy: number | null }

type WakeLockSentinel = { release: () => Promise<void> }

/**
 * Shares the courier's position every ~12 s, and only while `active` (the order is "sedang_diantar").
 * Stops by itself when the page closes, the order is finished, or the server refuses (422).
 */
export function useCourierGps(code: string, active: boolean): GpsState {
  const [state, setState] = useState<GpsState>({ status: 'idle', lastSentAt: null, accuracy: null })
  const latest = useRef<GeolocationPosition | null>(null)
  const sentFor = useRef<number>(0)

  useEffect(() => {
    if (!active) {
      setState((s) => ({ ...s, status: 'idle' }))
      return
    }
    if (!('geolocation' in navigator)) {
      setState((s) => ({ ...s, status: 'unsupported' }))
      return
    }

    let stopped = false
    let wakeLock: WakeLockSentinel | null = null
    setState((s) => ({ ...s, status: 'waiting' }))

    const send = async () => {
      const p = latest.current
      if (!p || stopped || p.timestamp === sentFor.current) return
      sentFor.current = p.timestamp
      try {
        await sendLocation(code, { latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy: Math.round(p.coords.accuracy) })
        if (!stopped) setState({ status: 'sharing', lastSentAt: Date.now(), accuracy: Math.round(p.coords.accuracy) })
      } catch (e) {
        if (isApiError(e, 422) || isApiError(e, 403)) stop()
        else if (!stopped) setState((s) => ({ ...s, status: 'error' }))
      }
    }

    const watchId = navigator.geolocation.watchPosition(
      (p) => {
        const first = latest.current === null
        latest.current = p
        if (first) void send()
      },
      (err) => setState((s) => ({ ...s, status: err.code === err.PERMISSION_DENIED ? 'denied' : 'error' })),
      { enableHighAccuracy: true, maximumAge: 5_000, timeout: 20_000 },
    )
    const timer = window.setInterval(() => void send(), GPS_INTERVAL_MS)

    // Keep the screen on while delivering, where the browser allows it.
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<WakeLockSentinel> } }
    nav.wakeLock
      ?.request('screen')
      .then((w) => {
        if (stopped) void w.release()
        else wakeLock = w
      })
      .catch(() => {})

    function stop() {
      stopped = true
      navigator.geolocation.clearWatch(watchId)
      window.clearInterval(timer)
      void wakeLock?.release().catch(() => {})
      wakeLock = null
    }
    return stop
  }, [active, code])

  return state
}
