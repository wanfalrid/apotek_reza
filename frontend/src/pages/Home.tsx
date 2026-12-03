import { Suspense, lazy, useEffect, useMemo } from 'react'
import { gsap } from 'gsap'
import { Navbar } from '../components/Navbar'
import { useScrollDriver } from '../lib/scroll'
import { motion, resetInteractState } from '../lib/store'
import { HudLayer } from '../components/landing/HudLayer'
import { ViewerBoundary } from '../components/shop/ViewerBoundary'
import { hasWebGL } from '../lib/weakDevice'
import { Catalog } from '../sections/Catalog'
import { Consultation } from '../sections/Consultation'
import { Hero } from '../sections/Hero'
import { HowToOrder } from '../sections/HowToOrder'
import { Prescription } from '../sections/Prescription'
import { Services } from '../sections/Services'
import { Footer, Visit } from '../sections/Visit'

const Experience = lazy(() => import('../scene/Experience'))

/**
 * To use a modelled capsule instead of the procedural one, put the file in /public
 * and pass its path, e.g. <Experience capsuleGltf="/models/kapsul.glb" />.
 */
const CAPSULE_GLTF: string | undefined = undefined

export default function Home() {
  useScrollDriver()
  // three.js needs WebGL2: without it (or if the context fails) the page works without the 3D scene.
  const webgl = useMemo(hasWebGL, [])

  useEffect(resetInteractState, [])

  useEffect(() => {
    if (motion.reduced) return
    const ctx = gsap.context(() => {
      gsap.from('[data-hero]', { autoAlpha: 0, y: 24, duration: 1.3, ease: 'expo.out', stagger: 0.08, delay: 0.25 })
    })
    return () => ctx.revert()
  }, [])

  return (
    <>
      <a
        href="#konten"
        className="fixed top-3 left-3 z-[60] -translate-y-24 rounded-full bg-ink px-4 py-2 text-sm text-surface-2 focus:translate-y-0"
      >
        Langsung ke konten
      </a>
      {webgl && (
        <ViewerBoundary fallback={null}>
          <Suspense fallback={null}>
            <Experience capsuleGltf={CAPSULE_GLTF} />
          </Suspense>
        </ViewerBoundary>
      )}
      <HudLayer />
      <Navbar />
      <main id="konten" className="relative z-10">
        <Hero />
        <Catalog />
        <Prescription />
        <Services />
        <HowToOrder />
        <Consultation />
        <Visit />
      </main>
      <Footer />
    </>
  )
}
