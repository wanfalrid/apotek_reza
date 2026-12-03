import { expect, it } from 'vitest'
import { interactState, resetInteractState } from './store'

it('coming back to the home page starts without a lit category or a chosen station', () => {
  interactState.hoverCategory = 'vitamin'
  interactState.activeStation = 2
  resetInteractState()
  expect(interactState.hoverCategory).toBeNull()
  expect(interactState.activeStation).toBeNull()
})
