import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { ConsultDisclaimer } from '../components/consult/ConsultDisclaimer'
import { IconArrow, IconChat } from '../components/Icons'
import { CHAT_EXAMPLES, CHAT_TOPICS } from '../lib/landing/chatExamples'
import { openStatus } from '../lib/landing/hours'
import { useStore } from '../lib/shop'
import { interactState, type ChatTopic } from '../lib/store'
import { chatState, restartChat } from '../scene/chat'
import { keepAlive } from '../scene/frameloop'

/** Mirrors the 3D conversation: how many messages are out, for the transcript and tests. */
function useChatMirror(section: React.RefObject<HTMLElement | null>) {
  const [shown, setShown] = useState(0)
  useEffect(() => {
    let raf = 0
    let visible = false
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible && !raf) raf = requestAnimationFrame(tick)
    })
    const tick = () => {
      raf = 0
      const n = chatState().shown
      setShown((v) => (v === n ? v : n))
      if (section.current) section.current.dataset.chatShown = String(n)
      if (visible) raf = requestAnimationFrame(tick)
    }
    if (section.current) io.observe(section.current)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [section])
  return shown
}

function useOpenStatusText() {
  const { data } = useStore()
  if (!data) return null
  const st = openStatus(data.opening_hours, data.opening_hours_confirmed, new Date())
  if (st.state === 'unknown') return 'Kirim pertanyaan kapan saja; apoteker menjawab pada jam operasional.'
  if (st.state === 'open') return `Apoteker bertugas sekarang, sampai pukul ${st.closesAt}.`
  return st.nextOpening ? `Apotek sedang tutup. Pertanyaan dijawab mulai ${st.nextOpening}.` : 'Kirim pertanyaan kapan saja; apoteker menjawab pada jam operasional.'
}

const POINTS = [
  { title: 'Penggunaan, dosis, efek samping, interaksi', body: 'Pilih topik, lalu ceritakan pertanyaan Anda. Obat yang sedang diminum dan alergi membantu apoteker menjawab tepat.' },
  { title: 'Boleh melampirkan foto', body: 'Foto kemasan obat atau resep membantu apoteker memahami pertanyaan Anda.' },
  { title: 'Dijawab apoteker Apotek Reza', body: 'Percakapan tersimpan di akun Anda. Yang bisa membacanya hanya Anda, apoteker, dan pengelola apotek.' },
]

export function Consultation() {
  const section = useRef<HTMLElement>(null)
  const shown = useChatMirror(section)
  const status = useOpenStatusText()
  const [topic, setTopic] = useState<ChatTopic>(interactState.chatTopic)
  // The example plays by itself; screen readers hear it only after "Lihat contoh lain".
  const [announce, setAnnounce] = useState(false)
  const pick = (t: ChatTopic) => {
    interactState.chatTopic = t
    restartChat()
    setTopic(t)
    setAnnounce(true)
    keepAlive(8000)
  }
  const next = () => pick(CHAT_TOPICS[(CHAT_TOPICS.findIndex((t) => t.value === topic) + 1) % CHAT_TOPICS.length].value)

  return (
    <section ref={section} id="konsultasi" aria-labelledby="konsultasi-title" className="relative flex min-h-[150vh] items-center py-[18vh]">
      <div className="mx-auto w-full max-w-7xl px-5 sm:px-8">
        <div className="max-w-[34rem]">
          <header data-reveal>
            <p className="eyebrow">05 · Konsultasi</p>
            <h2 id="konsultasi-title" className="mt-3 text-[clamp(2rem,3.8vw,3.25rem)] leading-[1.02] font-semibold tracking-[-0.03em]">
              Ragu soal obat? <em className="font-serif font-normal tracking-[-0.01em] text-primary">Tanya apoteker.</em>
            </h2>
          </header>

          <ul className="panel mt-9 divide-y divide-line rounded-[2rem] px-6 sm:px-8" data-reveal>
            {POINTS.map((p) => (
              <li key={p.title} className="py-5">
                <h3 className="text-[1.05rem] font-semibold tracking-[-0.01em]">{p.title}</h3>
                <p className="mt-1.5 text-[0.95rem] leading-relaxed text-ink-soft">{p.body}</p>
              </li>
            ))}
          </ul>

          <div className="panel mt-6 rounded-3xl p-5" data-reveal>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[0.82rem] font-semibold tracking-[0.06em] text-ink-mute uppercase">
                Contoh percakapan · {CHAT_TOPICS.find((t) => t.value === topic)?.label}
              </p>
              <button type="button" onClick={next} className="btn btn-ghost min-h-9 px-4 text-[0.85rem]">
                Lihat contoh lain
              </button>
            </div>
            {/* Wide screens show these lines as 3D bubbles beside the copy (the list stays for screen
                readers); on portrait screens the scene sits behind the copy, so the list is shown here. */}
            <ol data-chat-transcript aria-live={announce ? 'polite' : 'off'} className="landscape:sr-only mt-3 flex flex-col gap-2">
              {CHAT_EXAMPLES[topic].slice(0, Math.max(shown, 1)).map((l, i) => (
                <li
                  key={i}
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-[0.9rem] leading-snug ${
                    l.from === 'apoteker' ? 'self-end bg-primary text-white' : 'self-start bg-white text-ink ring-1 ring-line'
                  }`}
                >
                  <span className="sr-only">{l.from === 'apoteker' ? 'Apoteker' : 'Pembeli'}: </span>
                  {l.text}
                </li>
              ))}
            </ol>
            {status && <p className="mt-2 text-[0.9rem] text-ink-soft">{status}</p>}
          </div>

          <div className="mt-6 flex flex-wrap gap-2.5" data-reveal>
            <Link to="/konsultasi" className="btn btn-primary">
              <IconChat className="size-4" />
              Tanya apoteker
              <IconArrow className="size-4" />
            </Link>
          </div>

          <div className="mt-6" data-reveal>
            <ConsultDisclaimer compact />
          </div>
        </div>
      </div>
    </section>
  )
}
