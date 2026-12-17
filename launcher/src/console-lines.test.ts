import { test } from 'node:test'
import assert from 'node:assert/strict'
import { logTag } from './console-lines.ts'

test('the console tags an engine line by the level it was written at, not by its stream', () => {
  // The engine writes every level of its log to stderr.
  assert.deepEqual(logTag('stderr', '2026-12-17T22:20:57.200434Z  INFO larp_gpu::host: 17.1 fps, 58.3 ms/frame'), { label: 'INFO', level: 'info' })
  assert.deepEqual(logTag('stderr', '2026-12-17T22:18:38.149705Z  WARN larp_gpu::memory: title memory by address'), { label: 'WARN', level: 'warn' })
  assert.deepEqual(logTag('stderr', '2026-12-17T22:18:38.149793Z ERROR larp_gpu::regions: memory the GPU owns'), { label: 'ERR', level: 'error' })
  assert.deepEqual(logTag('stderr', '2026-12-17T22:18:38.149793Z DEBUG larp_gpu::pipeline: queued'), { label: 'DEBUG', level: 'info' })
})

test('a stderr line without a level still counts as an error', () => {
  assert.deepEqual(logTag('stderr', "thread 'main' panicked at apps\\larp\\src\\main.rs:10:5:"), { label: 'ERR', level: 'error' })
  assert.deepEqual(logTag('stderr', 'Error: the title did not start'), { label: 'ERR', level: 'error' })
})

test('what the engine prints and what the launcher says keep their own tags', () => {
  assert.deepEqual(logTag('stdout', 'PROGRESS 28352/29079'), { label: 'OUT', level: 'out' })
  assert.deepEqual(logTag('launcher', 'Play finished'), { label: 'SYS', level: 'sys' })
})
