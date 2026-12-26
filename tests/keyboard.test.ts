import test from 'node:test'
import assert from 'node:assert/strict'
import { controlKey } from '../src/ui/keyboard.js'

test('Space activates a focused button without starting autoplay', () => {
  assert.equal(controlKey(' ', { button: true }), true)
  assert.equal(controlKey(' ', { panel: true }), true)
  assert.equal(controlKey(' ', {}), false)
})

test('panel scrolling and speed selection do not zoom the map or dismiss the card', () => {
  for (const key of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
    assert.equal(controlKey(key, { panel: true }), true)
    assert.equal(controlKey(key, { panel: true, button: true }), true)
    assert.equal(controlKey(key, { clock: true }), true)
    assert.equal(controlKey(key, {}), false)
  }
  assert.equal(controlKey('Home', { clock: true }), true)
  assert.equal(controlKey('Home', { panel: true }), false)
  assert.equal(controlKey('Escape', { panel: true }), false)
  assert.equal(controlKey('Backspace', { panel: true }), false)
})
