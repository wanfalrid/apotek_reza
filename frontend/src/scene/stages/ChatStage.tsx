import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import { CanvasTexture, Group, MeshBasicMaterial, MeshStandardMaterial, SRGBColorSpace, Vector3 } from 'three'
import { CHAT_EXAMPLES, type ChatLine } from '../../lib/landing/chatExamples'
import { device, interactState, layout, motion } from '../../lib/store'
import { BRAND, capsuleFrame } from '../Capsule'
import { chatState } from '../chat'
import { keepAlive } from '../frameloop'
import { sceneTime } from '../sceneClock'
import { sceneState as s } from '../timeline'

const BUBBLE_W = 2.5
const ROW = 0.86
const centre = new Vector3()
const right = new Vector3()
const toCam = new Vector3()

/** One message drawn on a canvas: wrapped text on a transparent background. */
function textTexture(line: ChatLine) {
  const w = 640
  const g0 = document.createElement('canvas').getContext('2d')!
  g0.font = '500 30px system-ui, sans-serif'
  const words = line.text.split(' ')
  const lines: string[] = []
  let cur = ''
  for (const word of words) {
    const t = cur ? `${cur} ${word}` : word
    if (g0.measureText(t).width > w - 56) {
      lines.push(cur)
      cur = word
    } else cur = t
  }
  if (cur) lines.push(cur)
  const h = 44 + lines.length * 38
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  g.font = '500 30px system-ui, sans-serif'
  g.fillStyle = line.from === 'apoteker' ? '#ffffff' : '#0b1033'
  lines.forEach((l, i) => g.fillText(l, 28, 50 + i * 38))
  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 4
  return { tex, aspect: h / w }
}

/** Chapter 6: an example conversation as floating chat bubbles beside the capsule. */
export function ChatStage() {
  const group = useRef<Group>(null)
  const bubbles = useRef<(Group | null)[]>([])
  const typing = useRef<Group>(null)
  const dots = useRef<Group>(null)
  // The bubbles are rebuilt (React render) when the topic changes; everything else runs per frame.
  const [topic, setTopic] = useState(interactState.chatTopic)
  const materials = useMemo(
    () => ({
      customer: new MeshStandardMaterial({ color: '#ffffff', roughness: 0.45, transparent: true }),
      pharmacist: new MeshStandardMaterial({ color: BRAND.blue, roughness: 0.4, transparent: true }),
      dot: new MeshStandardMaterial({ color: '#5f6788', transparent: true }),
    }),
    [],
  )
  const texts = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(CHAT_EXAMPLES).map(([k, lines]) => [
          k,
          lines.map((l) => {
            const t = textTexture(l)
            return { ...t, line: l, mat: new MeshBasicMaterial({ map: t.tex, transparent: true, depthWrite: false }) }
          }),
        ]),
      ),
    [],
  )
  useEffect(
    () => () => {
      Object.values(materials).forEach((m) => m.dispose())
      Object.values(texts).flat().forEach((t) => (t.tex.dispose(), t.mat.dispose()))
    },
    [materials, texts],
  )

  useFrame(({ camera }) => {
    const g = group.current
    if (!g) return
    const w = s.chatVis
    // On portrait screens the copy covers the scene; the conversation is shown in the page instead.
    g.visible = w > 0.01 && !layout.portrait
    if (!g.visible) return
    if (interactState.chatTopic !== topic) setTopic(interactState.chatTopic)
    const { shown, typing: isTyping, done } = chatState()
    if (w >= 0.3 && !done) keepAlive(400)
    const items = texts[topic]
    const maxShown = device.lowPower ? 3 : 4
    const firstVisible = Math.max(0, shown - maxShown)

    // Placed in camera space: in front of the capsule, towards the copy, always facing the lens
    // (the camera is behind the capsule in this chapter, so world left/right are flipped).
    if (capsuleFrame.current) capsuleFrame.current.getWorldPosition(centre)
    right.set(1, 0, 0).applyQuaternion(camera.quaternion)
    toCam.subVectors(camera.position, centre).normalize()
    // Close to the capsule's depth so the lens (focused on the capsule) keeps them sharp.
    g.position
      .copy(centre)
      .addScaledVector(right, layout.portrait ? 0 : -0.7)
      .addScaledVector(toCam, 1.05)
    g.position.y += layout.portrait ? 1.35 : 0.15
    g.quaternion.copy(camera.quaternion)
    g.scale.setScalar(layout.portrait ? 0.55 : 0.62)

    const rows = Math.min(shown, maxShown) + (isTyping ? 1 : 0)
    bubbles.current.forEach((b, i) => {
      if (!b) return
      const on = i < items.length && i >= firstVisible && i < shown
      b.visible = on
      if (!on) return
      // Newest at the bottom, the stack centred on the group.
      const targetY = ((rows - 1) / 2 - (i - firstVisible)) * ROW
      b.position.y = motion.reduced ? targetY : b.position.y + (targetY - b.position.y) * 0.18
      b.position.x = items[i].line.from === 'apoteker' ? 0.4 : -0.4
      b.position.z = Math.sin(sceneTime() * 0.8 + i) * 0.04
      const m = b.children[1] as unknown as { material: MeshBasicMaterial }
      if (m?.material) m.material.opacity = w
    })
    for (const m of Object.values(materials)) m.opacity = w

    if (typing.current) {
      typing.current.visible = isTyping
      typing.current.position.set(0.4, ((rows - 1) / 2 - (rows - 1)) * ROW, 0)
      dots.current?.children.forEach((d, i) => (d.position.y = Math.max(0, Math.sin(sceneTime() * 7 - i * 0.7)) * 0.05))
    }
  })

  const topicItems = texts[topic]
  return (
    <group ref={group} visible={false}>
      {Array.from({ length: Math.max(...Object.values(texts).map((t) => t.length)) }, (_, i) => {
        const item = topicItems[i]
        if (!item) return null
        const h = BUBBLE_W * item.aspect
        return (
          <group key={i} ref={(b) => (bubbles.current[i] = b)} visible={false}>
            <RoundedBox args={[BUBBLE_W, h, 0.08]} radius={0.12} smoothness={3} material={item.line.from === 'apoteker' ? materials.pharmacist : materials.customer} />
            <mesh position-z={0.045} material={item.mat}>
              <planeGeometry args={[BUBBLE_W, h]} />
            </mesh>
          </group>
        )
      })}
      <group ref={typing} visible={false}>
        <RoundedBox args={[0.62, 0.3, 0.08]} radius={0.12} smoothness={3} material={materials.customer} />
        <group ref={dots} position-z={0.06}>
          {[-0.14, 0, 0.14].map((x) => (
            <mesh key={x} position-x={x} material={materials.dot}>
              <sphereGeometry args={[0.035, 12, 8]} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  )
}
