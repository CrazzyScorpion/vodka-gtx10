import { test } from 'node:test'
import assert from 'node:assert/strict'
import { STEPS, canAdvance, engineInstalled, firstPending } from './wizard-steps.ts'

const ok = { pcBlocking: 0, gameOk: true, engineOk: true, requiredRuntimesOk: true, shadersDone: true, shadersSkipped: false }

test('the steps come in the wizard order', () => {
  assert.deepEqual(STEPS, ['pc', 'game', 'engine', 'components', 'settings', 'shaders', 'play'])
})

test('a step advances only when its own fact holds', () => {
  assert.equal(canAdvance('pc', { ...ok, pcBlocking: 1 }), false)
  assert.equal(canAdvance('game', { ...ok, gameOk: false }), false)
  assert.equal(canAdvance('engine', { ...ok, engineOk: false }), false)
  assert.equal(canAdvance('components', { ...ok, requiredRuntimesOk: false }), false)
  assert.equal(canAdvance('settings', { ...ok, shadersDone: false }), true)
  assert.equal(canAdvance('shaders', { ...ok, shadersDone: false }), false)
  assert.equal(canAdvance('shaders', { ...ok, shadersDone: false, shadersSkipped: true }), true)
  assert.equal(canAdvance('play', ok), false)
})

test('a closed launcher comes back at the first pending step', () => {
  assert.equal(firstPending({ ...ok, pcBlocking: 2, gameOk: false }), 'pc')
  assert.equal(firstPending({ ...ok, gameOk: false }), 'game')
  assert.equal(firstPending({ ...ok, engineOk: false, requiredRuntimesOk: false }), 'engine')
  assert.equal(firstPending({ ...ok, requiredRuntimesOk: false, shadersDone: false }), 'components')
  assert.equal(firstPending({ ...ok, shadersDone: false }), 'shaders')
  assert.equal(firstPending({ ...ok, shadersDone: false, shadersSkipped: true }), 'play')
  assert.equal(firstPending(ok), 'play')
})

test('the engine counts as installed only after the wizard installed it', () => {
  // vodka.exe beside a launcher opened from an extracted zip: Install still runs, so saves
  // and cache go to that folder and the shortcuts are made.
  assert.equal(engineInstalled({ paths: { larpExe: 'D:\\vodka-gtx10\\vodka.exe' }, wizard: { installDir: '' } }), false)
  assert.equal(engineInstalled({ paths: { larpExe: '' }, wizard: { installDir: 'D:\\VODKA-GTX10' } }), false)
  assert.equal(
    engineInstalled({ paths: { larpExe: 'D:\\VODKA-GTX10\\vodka.exe' }, wizard: { installDir: 'D:\\VODKA-GTX10' } }),
    true,
  )
})
