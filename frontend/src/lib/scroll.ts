import { useEffect } from 'react'
import Lenis from 'lenis'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { CHAPTERS, LAST_CHAPTER, clamp, motion, scrollState, type ChapterId } from './store'

gsap.registerPlugin(ScrollTrigger)

let lenis: Lenis | null = null
/** Scroll position (px) at which each chapter section is centred in the viewport. */
let anchors: number[] = CHAPTERS.map((_, i) => i)

function measureAnchors() {
  const vh = window.innerHeight
  const max = Math.max(0, document.documentElement.scrollHeight - vh)
  anchors = CHAPTERS.map((id, i) => {
    if (i === 0) return 0
    if (i === LAST_CHAPTER) return max
    const el = document.getElementById(id)
    if (!el) return 0
    const top = el.getBoundingClientRect().top + window.scrollY
    return clamp(top + el.offsetHeight / 2 - vh / 2, 0, max)
  })
  for (let i = 1; i < anchors.length; i++) anchors[i] = Math.max(anchors[i], anchors[i - 1] + 1)
}

/** Piecewise-linear map from scroll pixels to chapter units (0..LAST_CHAPTER). */
function chapterAt(y: number) {
  if (y <= anchors[0]) return 0
  for (let i = 0; i < LAST_CHAPTER; i++) {
    const a = anchors[i]
    const b = anchors[i + 1]
    if (y < b) return i + (y - a) / (b - a)
  }
  return LAST_CHAPTER
}

export function scrollToChapter(id: ChapterId | 'top') {
  const index = id === 'top' ? 0 : CHAPTERS.indexOf(id)
  const y = anchors[Math.max(0, index)] ?? 0
  if (lenis) lenis.scrollTo(y, { duration: 1.6 })
  else window.scrollTo({ top: y, behavior: motion.reduced ? 'auto' : 'smooth' })
}

export function scrollToElement(selector: string) {
  const el = document.querySelector<HTMLElement>(selector)
  if (!el) return
  if (lenis) lenis.scrollTo(el, { offset: -88, duration: 1.4 })
  else el.scrollIntoView({ behavior: motion.reduced ? 'auto' : 'smooth' })
}

/** Lenis smooth scroll + ScrollTrigger: feeds `scrollState.target` and reveals [data-reveal] blocks. */
export function useScrollDriver() {
  useEffect(() => {
    if (!motion.reduced) {
      lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9, smoothWheel: true })
      lenis.on('scroll', ScrollTrigger.update)
    }
    const raf = (time: number) => lenis?.raf(time * 1000)
    gsap.ticker.add(raf)
    gsap.ticker.lagSmoothing(0)

    const driver = ScrollTrigger.create({
      start: 0,
      end: 'max',
      onRefresh: (self) => {
        measureAnchors()
        scrollState.target = chapterAt(self.scroll())
      },
      onUpdate: (self) => {
        scrollState.target = chapterAt(self.scroll())
      },
    })

    const ctx = gsap.context(() => {
      if (motion.reduced) return
      gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
        gsap.fromTo(
          el,
          { autoAlpha: 0, y: 28 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 1.1,
            ease: 'expo.out',
            delay: Number(el.dataset.revealDelay ?? 0),
            scrollTrigger: { trigger: el, start: 'top 88%', once: true },
          },
        )
      })
    })

    // Fonts and late layout shifts change section heights: re-measure once everything settles.
    const refresh = () => ScrollTrigger.refresh()
    document.fonts?.ready.then(refresh)
    window.addEventListener('load', refresh)

    return () => {
      window.removeEventListener('load', refresh)
      ctx.revert()
      driver.kill()
      gsap.ticker.remove(raf)
      lenis?.destroy()
      lenis = null
    }
  }, [])
}
