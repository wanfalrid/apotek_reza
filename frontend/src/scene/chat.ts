import { CHAT_EXAMPLES } from '../lib/landing/chatExamples'
import { interactState, motion } from '../lib/store'
import { sceneState as s } from './timeline'

/** Time between two messages of the example conversation. */
export const CHAT_STEP_MS = 1700

let startedAt = 0
let topicAtStart = interactState.chatTopic

/** Restart the example conversation (new topic, or the chapter came back on screen). */
export function restartChat() {
  startedAt = performance.now()
  topicAtStart = interactState.chatTopic
}

/**
 * How many messages are shown (0..4) and whether the next one is being "typed".
 * Called every frame by the chat stage; the DOM reads the same numbers.
 */
export function chatState(now = performance.now()): { shown: number; typing: boolean; done: boolean } {
  const lines = CHAT_EXAMPLES[interactState.chatTopic]
  if (s.chatVis < 0.3) {
    startedAt = 0
    return { shown: 0, typing: false, done: false }
  }
  if (!startedAt || topicAtStart !== interactState.chatTopic) restartChat()
  if (motion.reduced) return { shown: lines.length, typing: false, done: true }
  const elapsed = now - startedAt
  const shown = Math.min(lines.length, Math.floor(elapsed / CHAT_STEP_MS) + 1)
  const within = (elapsed % CHAT_STEP_MS) / CHAT_STEP_MS
  const next = lines[shown]
  return { shown, typing: !!next && next.from === 'apoteker' && within > 0.35, done: shown >= lines.length }
}
