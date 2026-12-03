import { useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import { NoToneMapping } from 'three'
import { device } from '../lib/store'
import { Capsule } from './Capsule'
import { Director } from './Director'
import { FrameDriver } from './FrameDriver'
import { Effects } from './Effects'
import { Granules } from './Granules'
import { DeskStage } from './stages/DeskStage'
import { OrbitsStage } from './stages/OrbitsStage'
import { ChatStage } from './stages/ChatStage'
import { MapStage } from './stages/MapStage'
import { RxSheetStage } from './stages/RxSheetStage'
import { StationsStage } from './stages/StationsStage'
import { Studio } from './Studio'

type ExperienceProps = {
  /** Optional .glb capsule (two objects: "top" and "bottom"). Procedural capsule when omitted. */
  capsuleGltf?: string
}

/** The single fixed WebGL layer behind the page. */
export default function Experience({ capsuleGltf }: ExperienceProps) {
  // Lowered step by step when the device cannot keep up (PerformanceMonitor below).
  const [maxDpr, setMaxDpr] = useState(device.lowPower ? 1.5 : 2)
  return (
    <div className="scene-in pointer-events-none fixed inset-0" aria-hidden="true">
      <Canvas
        frameloop="demand"
        dpr={[1, maxDpr]}
        gl={{ antialias: false, stencil: false, powerPreference: 'high-performance', toneMapping: NoToneMapping }}
        camera={{ fov: 32, near: 0.05, far: 60, position: [0, 0.5, 9] }}
        fallback={<StaticCapsule />}
      >
        <PerformanceMonitor
          onDecline={() => setMaxDpr((d) => Math.max(1, +(d - 0.25).toFixed(2)))}
          onIncline={() => setMaxDpr((d) => Math.min(device.lowPower ? 1.5 : 2, +(d + 0.25).toFixed(2)))}
          flipflops={3}
        />
        <FrameDriver />
        <Director />
        <Studio />
        <DeskStage />
        <Capsule useGltf={capsuleGltf} />
        <Granules />
        <OrbitsStage />
        <RxSheetStage />
        <MapStage />
        <StationsStage />
        <ChatStage />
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
