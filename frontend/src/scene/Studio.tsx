import { Environment, Lightformer } from '@react-three/drei'

export const BACKDROP = '#e8ebf3'

/**
 * A soft photo studio built from light cards, rendered once into the environment map.
 * No HDR download: everything is generated on the GPU.
 */
export function Studio() {
  return (
    <>
      <color attach="background" args={[BACKDROP]} />
      <fog attach="fog" args={[BACKDROP, 13, 34]} />
      <hemisphereLight args={['#ffffff', '#c9cddb', 0.35]} />
      <directionalLight position={[3, 6, 5]} intensity={0.9} color="#fbfcff" />

      <Environment resolution={256} frames={1} background={false}>
        <color attach="background" args={['#c6cad8']} />
        {/* Overhead softbox: the long highlight along the capsule. */}
        <Lightformer form="rect" intensity={3} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[12, 3, 1]} />
        {/* Key strip, left. */}
        <Lightformer form="rect" intensity={2.4} position={[-6, 1.5, 2]} rotation-y={Math.PI / 2} scale={[2, 9, 1]} />
        {/* Fill strip, right, cool. */}
        <Lightformer form="rect" intensity={1.3} color="#eef2ff" position={[6, 0, 1]} rotation-y={-Math.PI / 2} scale={[3, 8, 1]} />
        {/* Rim card behind the subject: bright edges keep the deep blue from going flat. */}
        <Lightformer form="rect" intensity={2.2} position={[0, 1, -7]} scale={[10, 4, 1]} />
        {/* Ring light behind the lens: the round catchlight in the clear coat. */}
        <Lightformer form="ring" intensity={1.6} position={[1.5, 2, 8]} scale={2.2} />
        {/* Floor bounce. */}
        <Lightformer form="rect" intensity={0.6} color="#e1e4ee" position={[0, -5, 0]} rotation-x={-Math.PI / 2} scale={[14, 14, 1]} />
      </Environment>
    </>
  )
}
