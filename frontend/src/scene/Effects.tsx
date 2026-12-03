import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Bloom, DepthOfField, EffectComposer, Noise, ToneMapping, Vignette } from '@react-three/postprocessing'
import { BlendFunction, ToneMappingMode, type DepthOfFieldEffect } from 'postprocessing'
import { device } from '../lib/store'
import { sceneState as s } from './timeline'

/** Restrained lens: shallow focus, a whisper of bloom and grain, soft vignette. */
export function Effects() {
  const dof = useRef<DepthOfFieldEffect>(null)

  useFrame(() => {
    const effect = dof.current
    if (!effect) return
    effect.cocMaterial.focusDistance = s.focus
    effect.bokehScale = s.bokeh
  })

  return (
    <EffectComposer multisampling={device.lowPower ? 0 : 4}>
      {!device.lowPower && <DepthOfField ref={dof} focusRange={3.2} bokehScale={2} resolutionScale={0.5} />}
      <Bloom intensity={0.14} luminanceThreshold={0.92} luminanceSmoothing={0.15} mipmapBlur />
      <ToneMapping mode={ToneMappingMode.NEUTRAL} />
      <Noise opacity={0.045} blendFunction={BlendFunction.SOFT_LIGHT} premultiply />
      <Vignette offset={0.28} darkness={0.38} />
    </EffectComposer>
  )
}
