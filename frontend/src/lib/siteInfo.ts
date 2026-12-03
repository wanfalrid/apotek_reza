import { useMemo } from 'react'
import { messages, site as fallback } from '../config/site'
import { useStore, type StoreInfo } from './shop'

export { messages }

export type SiteInfo = {
  name: string
  area: string
  /** Full address to show; the area alone until the admin enters a street address. */
  address: string
  pharmacist: { name: string; role: string }
  whatsapp: string
  mapsUrl: string
  openingHours: { days: string; hours: string }[]
  licenses: { sia: string; sipa: string }
  deliveryRadiusKm: number
}

const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
/** Monday first, the way opening hours are usually written. */
const WEEK = [1, 2, 3, 4, 5, 6, 0]

/** [Senin 08–21, Selasa 08–21, …] → "Senin–Sabtu: 08.00–21.00", "Minggu: Tutup". */
export function groupOpeningHours(hours: StoreInfo['opening_hours']): SiteInfo['openingHours'] {
  const label = (d: number) => {
    const h = hours[d]
    return h ? `${h.open.replace(':', '.')}–${h.close.replace(':', '.')}` : 'Tutup'
  }
  const groups: { from: number; to: number; hours: string }[] = []
  for (const d of WEEK) {
    const last = groups.at(-1)
    if (last && last.hours === label(d)) last.to = d
    else groups.push({ from: d, to: d, hours: label(d) })
  }
  return groups.map((g) => ({
    days: g.from === g.to ? DAY_NAMES[g.from] : `${DAY_NAMES[g.from]}–${DAY_NAMES[g.to]}`,
    hours: g.hours,
  }))
}

/**
 * Store facts for the public pages: the admin's "Pengaturan toko" via /api/store, with
 * config/site.ts as the fallback while the API is loading or unreachable.
 */
export function useSiteInfo() {
  const { data } = useStore()

  return useMemo(() => {
    const site: SiteInfo = {
      name: data?.name ?? fallback.name,
      area: fallback.area,
      address: data?.address || (fallback.streetAddress ? `${fallback.streetAddress}, ${fallback.area}` : fallback.area),
      pharmacist: { name: data?.pharmacist_name || fallback.pharmacist.name, role: fallback.pharmacist.role },
      whatsapp: data?.whatsapp || fallback.whatsapp,
      mapsUrl: data?.maps_url || fallback.mapsUrl,
      // Placeholder hours from the server are never shown; only hours an admin has saved.
      openingHours: data?.opening_hours_confirmed ? groupOpeningHours(data.opening_hours) : [...fallback.openingHours],
      licenses: { sia: data?.sia_number || fallback.licenses.sia, sipa: data?.sipa_number || fallback.licenses.sipa },
      deliveryRadiusKm: data?.delivery_radius_km ?? fallback.deliveryRadiusKm,
    }

    const waLink = (message: string) => {
      const text = encodeURIComponent(message)
      const number = site.whatsapp.replace(/\D/g, '')
      // Without a number, WhatsApp lets the visitor pick a chat: never someone else's number.
      return number ? `https://wa.me/${number}?text=${text}` : `https://wa.me/?text=${text}`
    }
    const mapsLink = () =>
      site.mapsUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${site.name} ${site.area}`)}`

    return { site, waLink, mapsLink }
  }, [data])
}
