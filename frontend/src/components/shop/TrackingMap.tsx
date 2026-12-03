import { useEffect, useMemo, useRef } from 'react'
import { MapContainer, Marker, Polyline, TileLayer, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { LatLngPoint } from '../../lib/shop'

const pin = (color: string, inner: string) =>
  L.divIcon({
    className: '',
    iconSize: [34, 44],
    iconAnchor: [17, 42],
    html: `<svg width="34" height="44" viewBox="0 0 34 44" xmlns="http://www.w3.org/2000/svg"><path d="M17 43s15-14.2 15-25.6A15 15 0 0 0 2 17.4C2 28.8 17 43 17 43z" fill="${color}" stroke="#fff" stroke-width="2.5"/>${inner}</svg>`,
  })
const storeIcon = pin('#ee0100', '<path d="M11 17h12M17 11v12" stroke="#fff" stroke-width="3" stroke-linecap="round"/>')
const homeIcon = pin('#00019c', '<path d="M11 18.5 17 13l6 5.5V24h-4v-3.5h-4V24h-4z" fill="#fff"/>')
// The courier: a dot with a soft halo, so it reads as "moving", not as a place.
const courierIcon = L.divIcon({
  className: '',
  iconSize: [36, 36],
  iconAnchor: [18, 18],
  html: `<span style="display:grid;place-items:center;width:36px;height:36px;border-radius:999px;background:rgba(0,1,156,.18)"><span style="width:18px;height:18px;border-radius:999px;background:#00019c;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35)"></span></span>`,
})

const toLatLng = (p: LatLngPoint): [number, number] => [p.latitude, p.longitude]

/** Keep everything in view; refit only when the set of points changes meaningfully. */
function FitAll({ points }: { points: [number, number][] }) {
  const map = useMap()
  const fitted = useRef(false)
  useEffect(() => {
    if (!points.length) return
    const bounds = L.latLngBounds(points)
    if (!fitted.current || !map.getBounds().pad(-0.1).contains(bounds)) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16, animate: fitted.current })
      fitted.current = true
    }
  }, [map, points])
  return null
}

type Props = { store: LatLngPoint; destination: LatLngPoint | null; courier: LatLngPoint | null; className?: string }

export function TrackingMap({ store, destination, courier, className = 'h-80' }: Props) {
  const points = useMemo(
    () => [toLatLng(store), ...(destination ? [toLatLng(destination)] : []), ...(courier ? [toLatLng(courier)] : [])],
    [store, destination, courier],
  )

  return (
    <div className={`relative isolate overflow-hidden rounded-2xl border border-line ${className}`}>
      <MapContainer center={toLatLng(courier ?? destination ?? store)} zoom={14} scrollWheelZoom={false} className="h-full w-full">
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          maxZoom={19}
        />
        <Marker position={toLatLng(store)} icon={storeIcon} title="Apotek Reza" />
        {destination && <Marker position={toLatLng(destination)} icon={homeIcon} title="Alamat tujuan" />}
        {courier && destination && (
          <Polyline positions={[toLatLng(courier), toLatLng(destination)]} pathOptions={{ color: '#00019c', weight: 2, dashArray: '4 8', opacity: 0.7 }} />
        )}
        {courier && <Marker position={toLatLng(courier)} icon={courierIcon} title="Posisi kurir" zIndexOffset={1000} />}
        <FitAll points={points} />
      </MapContainer>
    </div>
  )
}

export default TrackingMap
