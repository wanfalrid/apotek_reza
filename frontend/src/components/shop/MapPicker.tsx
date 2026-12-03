import { useEffect, useMemo } from 'react'
import { Circle, MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

export type LatLng = { lat: number; lng: number }

const pin = (color: string, inner = '') =>
  L.divIcon({
    className: '',
    iconSize: [34, 44],
    iconAnchor: [17, 42],
    html: `<svg width="34" height="44" viewBox="0 0 34 44" xmlns="http://www.w3.org/2000/svg"><path d="M17 43s15-14.2 15-25.6A15 15 0 0 0 2 17.4C2 28.8 17 43 17 43z" fill="${color}" stroke="#fff" stroke-width="2.5"/>${inner}</svg>`,
  })

const destinationIcon = pin('#00019c', '<circle cx="17" cy="17" r="5.5" fill="#fff"/>')
const storeIcon = pin('#ee0100', '<path d="M11 17h12M17 11v12" stroke="#fff" stroke-width="3" stroke-linecap="round"/>')

function ClickToPlace({ onChange }: { onChange: (p: LatLng) => void }) {
  useMapEvents({ click: (e) => onChange({ lat: e.latlng.lat, lng: e.latlng.lng }) })
  return null
}

function FollowPoint({ point }: { point: LatLng | null }) {
  const map = useMap()
  useEffect(() => {
    if (point) map.panTo([point.lat, point.lng], { animate: true })
  }, [map, point])
  return null
}

type Props = {
  store: LatLng
  radiusKm: number
  value: LatLng | null
  onChange?: (p: LatLng) => void
  className?: string
  /** Admin settings: the pharmacy pin itself is the one being moved (no destination pin). */
  editStore?: boolean
}

/** OpenStreetMap with the pharmacy, its delivery radius, and a draggable destination pin. */
export function MapPicker({ store: storeProp, radiusKm, value, onChange, className = 'h-72', editStore = false }: Props) {
  const store = editStore && value ? value : storeProp
  const center = useMemo<[number, number]>(() => (value ? [value.lat, value.lng] : [store.lat, store.lng]), [store, value])

  return (
    <div className={`relative isolate overflow-hidden rounded-2xl border border-line ${className}`}>
      <MapContainer center={center} zoom={editStore ? 11 : 13} scrollWheelZoom={false} className="h-full w-full" attributionControl>
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          maxZoom={19}
        />
        <Circle
          center={[store.lat, store.lng]}
          radius={radiusKm * 1000}
          pathOptions={{ color: '#00019c', weight: 1.5, fillColor: '#00019c', fillOpacity: 0.05, dashArray: '6 6' }}
        />
        <Marker
          position={[store.lat, store.lng]}
          icon={storeIcon}
          title="Apotek Reza"
          draggable={editStore && !!onChange}
          eventHandlers={
            editStore
              ? {
                  dragend: (e) => {
                    const p = (e.target as L.Marker).getLatLng()
                    onChange?.({ lat: p.lat, lng: p.lng })
                  },
                }
              : undefined
          }
        />
        {value && !editStore && (
          <Marker
            position={[value.lat, value.lng]}
            icon={destinationIcon}
            draggable={!!onChange}
            title="Lokasi tujuan"
            eventHandlers={{
              dragend: (e) => {
                const p = (e.target as L.Marker).getLatLng()
                onChange?.({ lat: p.lat, lng: p.lng })
              },
            }}
          />
        )}
        {onChange && <ClickToPlace onChange={onChange} />}
        <FollowPoint point={value} />
      </MapContainer>
    </div>
  )
}
