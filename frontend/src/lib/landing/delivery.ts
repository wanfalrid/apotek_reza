/**
 * Chapter 4's schematic map. Distances are illustrative (the real check uses the address pin at
 * checkout); the fee follows the same rule as backend/app/Services/DeliveryCalculator.php.
 */

/** Kilometres per world unit on the stylised map plane. */
export const MAP_KM_PER_UNIT = 1.25

export function pinDistanceKm(pin: { x: number; z: number }, kmPerUnit = MAP_KM_PER_UNIT): number {
  return Math.round(Math.hypot(pin.x, pin.z) * kmPerUnit * 100) / 100
}

export function shippingEstimate(km: number, s: { radiusKm: number; flat: number; perKm: number }): { within: boolean; fee: number | null } {
  const within = km <= s.radiusKm
  return { within, fee: within ? s.flat + Math.ceil(km) * s.perKm : null }
}
