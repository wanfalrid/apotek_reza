import { Canvas } from '@react-three/fiber'
import { NoToneMapping } from 'three'
import { device } from '../lib/store'
import { Capsule } from './Capsule'
import { Director } from './Director'
import { Effects } from './Effects'
import { Granules } from './Granules'
import { Studio } from './Studio'

type ExperienceProps = {
  /** Optional .glb capsule (two objects: "top" and "bottom"). Procedural capsule when omitted. */
  capsuleGltf?: string
}

/** The single fixed WebGL layer behind the page. */
export default function Experience({ capsuleGltf }: ExperienceProps) {
  return (
    <div className="scene-in pointer-events-none fixed inset-0" aria-hidden="true">
      <Canvas
        dpr={[1, device.lowPower ? 1.5 : 2]}
        gl={{ antialias: false, stencil: false, powerPreference: 'high-performance', toneMapping: NoToneMapping }}
        camera={{ fov: 32, near: 0.05, far: 60, position: [0, 0.5, 9] }}
        fallback={<StaticCapsule />}
      >
        <Director />
        <Studio />
        <Capsule useGltf={capsuleGltf} />
        <Granules />
        <Effects />
      </Canvas>
    </div>
  )
}

/** Shown when WebGL is unavailable. */
export function StaticCapsule() {
  return (
    <div className="grid h-full place-items-center">
      <svg viewBox="0 0 200 200" className="w-[min(46vw,320px)] -rotate-[30deg] opacity-90">
        <defs>
          <linearGradient id="cap" x1="0" x2="1">
            <stop offset="0" stopColor="#00016e" />
            <stop offset="0.45" stopColor="#1f2bd6" />
            <stop offset="1" stopColor="#00016e" />
          </linearGradient>
          <linearGradient id="body" x1="0" x2="1">
            <stop offset="0" stopColor="#d4d7e1" />
            <stop offset="0.45" stopColor="#fbfbfd" />
            <stop offset="1" stopColor="#d4d7e1" />
          </linearGradient>
        </defs>
        <rect x="72" y="96" width="56" height="88" rx="28" fill="url(#body)" />
        <rect x="70" y="16" width="60" height="100" rx="30" fill="url(#cap)" />
      </svg>
    </div>
  )
}
