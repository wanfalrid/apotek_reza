import type { SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement>

function Icon({ children, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  )
}

/** Capsule pill. (A circle with a diagonal bar read as a "prohibited" sign.) */
export const IconTablet = (p: IconProps) => (
  <Icon {...p}>
    <rect x="3" y="8.5" width="18" height="7" rx="3.5" transform="rotate(-45 12 12)" />
    <path d="M9.5 9.5l5 5" />
  </Icon>
)

/** Prescription sheet. */
export const IconPrescription = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6.5 3.5h7.5l3.5 3.5v13.5h-11z" />
    <path d="M14 3.5V7h3.5" />
    <path d="M9.5 10v5m0-5h1.8a1.5 1.5 0 0 1 0 3H9.5m1.9 0 2.6 3" />
  </Icon>
)

/** Citrus slice. */
export const IconVitamin = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="8" />
    <circle cx="12" cy="12" r="5" />
    <path d="M12 7v10M7 12h10M8.5 8.5l7 7M15.5 8.5l-7 7" />
  </Icon>
)

/** Thermometer. */
export const IconDevice = (p: IconProps) => (
  <Icon {...p}>
    <path d="M10 4.5a2 2 0 1 1 4 0v9.8a4 4 0 1 1-4 0z" />
    <path d="M12 9.5v7" />
  </Icon>
)

/** Pump bottle. */
export const IconCare = (p: IconProps) => (
  <Icon {...p}>
    <rect x="7.5" y="9.5" width="9" height="11" rx="2.5" />
    <path d="M12 9.5v-4h4.5M10 5.5h2" />
    <path d="M10.5 14h3" />
  </Icon>
)

/** Feeding bottle. */
export const IconBaby = (p: IconProps) => (
  <Icon {...p}>
    <path d="M9 8.5h6l1 3v7.5a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2v-7.5z" />
    <path d="M10.2 8.5V6.8a1.8 1.8 0 0 1 3.6 0v1.7" />
    <path d="M8.6 13.5h3M8.6 16.5h3" />
  </Icon>
)

export const IconChat = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4.5 19.5 5.6 16A7.5 7.5 0 1 1 8.4 18.6z" />
    <path d="M9 11.5h6M9 14h3.5" />
  </Icon>
)

export const IconArrow = (p: IconProps) => (
  <Icon {...p}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Icon>
)

export const IconUpload = (p: IconProps) => (
  <Icon {...p}>
    <path d="M12 15V4M7.5 8.5 12 4l4.5 4.5" />
    <path d="M4.5 14.5v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3" />
  </Icon>
)

export const IconStore = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 9.5 5.5 4.5h13L20 9.5" />
    <path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0" />
    <path d="M5.5 12v7.5h13V12M10 19.5v-4.5h4v4.5" />
  </Icon>
)

export const IconRoute = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="6" cy="18" r="2" />
    <circle cx="18" cy="6" r="2" />
    <path d="M8 18h7.5a3 3 0 0 0 0-6h-7a3 3 0 0 1 0-6H16" />
  </Icon>
)

export const IconPin = (p: IconProps) => (
  <Icon {...p}>
    <path d="M12 21s6.5-5.6 6.5-11a6.5 6.5 0 0 0-13 0c0 5.4 6.5 11 6.5 11z" />
    <circle cx="12" cy="10" r="2.3" />
  </Icon>
)

export const IconClock = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="8" />
    <path d="M12 7.5V12l3 2" />
  </Icon>
)

export const IconShield = (p: IconProps) => (
  <Icon {...p}>
    <path d="M12 3.5 5 6v5.5c0 4.3 3 7.6 7 9 4-1.4 7-4.7 7-9V6z" />
    <path d="m9 12 2.2 2.2L15.5 10" />
  </Icon>
)

export const IconMenu = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 8h16M4 16h16" />
  </Icon>
)

export const IconClose = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Icon>
)

/** Brand mark from public/logo.png, cut into a white disc (see public/brand/). */
export function LogoMark({ className = '' }: { className?: string }) {
  return (
    <img
      src="/brand/logo-mark-128.webp"
      srcSet="/brand/logo-mark-64.webp 64w, /brand/logo-mark-128.webp 128w, /brand/logo-mark-256.webp 256w"
      sizes="40px"
      width={40}
      height={40}
      alt=""
      decoding="async"
      className={`rounded-full shadow-[0_1px_2px_rgb(11_16_51/0.18),0_0_0_1px_rgb(11_16_51/0.06)] ${className}`}
    />
  )
}

export function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark className="size-9" />
      <span className="font-display text-[1.15rem] leading-none font-semibold tracking-[-0.02em] whitespace-nowrap">
        Apotek Reza
      </span>
    </span>
  )
}

export const IconBell = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16z" />
    <path d="M10 20.5a2 2 0 0 0 4 0" />
  </Icon>
)

export const IconPhone = (p: IconProps) => (
  <Icon {...p}>
    <path d="M5 4h3.5l1.5 4-2 1.5a11 11 0 0 0 6.5 6.5L16 14l4 1.5V19a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />
  </Icon>
)
