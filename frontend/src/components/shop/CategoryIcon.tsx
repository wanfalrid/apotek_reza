import type { SVGProps } from 'react'
import { IconBaby, IconCare, IconDevice, IconPrescription, IconTablet, IconVitamin } from '../Icons'

const ICONS = {
  tablet: IconTablet,
  prescription: IconPrescription,
  vitamin: IconVitamin,
  device: IconDevice,
  care: IconCare,
  baby: IconBaby,
} as const

export function CategoryIcon({ icon, ...props }: { icon: string | null | undefined } & SVGProps<SVGSVGElement>) {
  const Icon = ICONS[(icon ?? 'tablet') as keyof typeof ICONS] ?? IconTablet
  return <Icon {...props} />
}
