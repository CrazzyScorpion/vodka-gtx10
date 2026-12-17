import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { extraLocales } from './locales/extra.ts'
import { gtxPtBR, gtxPtBRPatterns, translateText } from './locales/gtx.ts'

const here = new URL('.', import.meta.url)
const read = (path: string) => readFileSync(new URL(path, here), 'utf8')
/** Rust source without its test module: test strings are not shown to anyone. */
const rust = (name: string) => read(`../src-tauri/src/${name}`).split('#[cfg(test)]')[0]

const table: Record<string, string> = { ...extraLocales['pt-BR'], ...gtxPtBR }
const translate = (text: string) => translateText(text, table, gtxPtBRPatterns)

/** Every literal key passed to t() in a TypeScript file. */
function literalKeys(source: string): string[] {
  const re = /\bt\(\s*('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")/g
  return [...source.matchAll(re)].map(m => Function(`return ${m[1]}`)() as string)
}

/** The string values of a `const NAME ... = { key: 'value', ... }` object. */
function objectValues(source: string, name: string): string[] {
  const body = source.match(new RegExp(`const ${name}[^{]*\\{([^}]*)\\}`))?.[1] ?? ''
  return [...body.matchAll(/:\s*'([^']*)'/g)].map(m => m[1])
}

/** Rust message literals; `{name}` holes become a sample value, as at run time. */
function rustMessages(source: string, re: RegExp): string[] {
  return [...source.matchAll(re)].map(m => m[1].replace(/\{[^}]*\}/g, 'C:\\Jogos\\x.exe').replace(/\\\\/g, '\\'))
}

function untranslated(keys: string[]): string[] {
  // A table entry may be the same word in both languages (AVX2, Shaders, Auto).
  return [...new Set(keys)].filter(key => !Object.hasOwn(table, key) && translate(key) === key)
}

test('every wizard text has a Brazilian Portuguese translation', () => {
  const wizard = read('wizard.ts')
  const modes = (wizard.match(/const MODES = \[([^\]]*)\]/)?.[1] ?? '')
    .split(',')
    .map(m => m.trim().replace(/'/g, ''))
    .map(m => m.replace(/^./, c => c.toUpperCase()))
  const keys = [
    ...literalKeys(wizard),
    ...objectValues(wizard, 'STEP_LABELS'),
    ...objectValues(wizard, 'TITLES'),
    ...modes,
    'Off',
  ]
  assert.ok(keys.length > 60, `only ${keys.length} keys found`)
  assert.deepEqual(untranslated(keys), [])
})

test('every text of the main screen has a Brazilian Portuguese translation', () => {
  assert.deepEqual(untranslated(literalKeys(read('main.ts'))), [])
})

test('the problems, folder errors and progress the wizard shows are translated', () => {
  const keys = [
    ...rustMessages(rust('pccheck.rs'), /add\(\s*(?:true|false),\s*"([^"]+)"/g),
    ...rustMessages(rust('game.rs'), /(?:ensure!\([^;]*?,|bail!\(|context\()\s*"([^"]+)"/g),
    ...rustMessages(rust('install.rs'), /(?:ensure!\([^;]*?,|bail!\(|context\()\s*"([^"]+)"/g),
    ...rustMessages(rust('runtimes.rs'), /detail: "([^"]+)"/g),
    ...rustMessages(rust('runtimes.rs'), /progress\(\s*app,\s*package,\s*&?(?:format!\()?"([^"]+)"/g),
    ...rustMessages(rust('updater.rs'), /progress\(\s*"\w+",\s*&?(?:format!\()?"([^"]+)"/g),
    ...rustMessages(rust('updater.rs'), /&format!\("((?:Downloading|Fetching)[^"]+)"/g),
  ]
  assert.ok(keys.length > 25, `only ${keys.length} keys found`)
  assert.deepEqual(untranslated(keys), [])
})

test('a message with a path in it is translated around the path', () => {
  assert.equal(
    translate('This launcher is made for game_scarlett_master.exe; this folder has GTA6.exe.'),
    'Este launcher é feito para o game_scarlett_master.exe; esta pasta tem o GTA6.exe.',
  )
})

test('each part of an error chain is translated on its own', () => {
  assert.equal(
    translate('Downloading vodka-gtx10-win64.zip: error sending request'),
    'Baixando vodka-gtx10-win64.zip: error sending request',
  )
})

test('a text with no translation comes back as it was', () => {
  assert.equal(translate('Something new: and more'), 'Something new: and more')
})
