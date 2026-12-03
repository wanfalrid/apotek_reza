/** Loads Midtrans Snap's script on demand (only on the order page, only when paying online). */

type SnapResult = { order_id?: string; transaction_status?: string; status_message?: string }
type SnapCallbacks = {
  onSuccess?: (r: SnapResult) => void
  onPending?: (r: SnapResult) => void
  onError?: (r: SnapResult) => void
  onClose?: () => void
}
type Snap = { pay: (token: string, callbacks: SnapCallbacks) => void }

declare global {
  interface Window {
    snap?: Snap
  }
}

let loading: Promise<Snap> | null = null

export function loadSnap(src: string, clientKey: string): Promise<Snap> {
  if (window.snap) return Promise.resolve(window.snap)
  loading ??= new Promise<Snap>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = src
    script.dataset.clientKey = clientKey
    script.async = true
    script.onload = () => (window.snap ? resolve(window.snap) : reject(new Error('snap missing')))
    script.onerror = () => {
      loading = null
      script.remove()
      reject(new Error('snap failed to load'))
    }
    document.head.appendChild(script)
  })
  return loading
}

export type { SnapCallbacks }
