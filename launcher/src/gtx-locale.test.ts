import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readdirSync } from 'node:fs'
import { extraLocales, zhCNExtra } from './locales/extra.ts'
import { gtxPtBR, gtxPtBRPatterns, translateShown, translateText } from './locales/gtx.ts'
import { ptBRShell } from './locales/pt-BR.ts'
import { zhCN } from './locales/zh-CN.ts'

const here = new URL('.', import.meta.url)
const read = (path: string) => readFileSync(new URL(path, here), 'utf8')
/** Rust source without its test module: test strings are not shown to anyone. */
const rust = (name: string) => read(`../src-tauri/src/${name}`).split('#[cfg(test)]')[0]

const table: Record<string, string> = { ...ptBRShell, ...extraLocales['pt-BR'], ...gtxPtBR }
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

test('every text of the upstream launcher has a Brazilian Portuguese translation', () => {
  // The keys the Simplified Chinese table covers are the launcher's whole interface.
  const keys = [...Object.keys(zhCN), ...Object.keys(zhCNExtra)]
  assert.ok(keys.length > 900, `only ${keys.length} keys found`)
  assert.deepEqual(untranslated(keys), [])
})

/** Literals that never reach the screen: process-output matchers, commands, report lines. */
const NOT_SHOWN = new Set([
  'titan xp', 'Program Files', 'Program Files (x86)', 'LARP Launcher/0.1', 'panicked at ', 'larp: unhandled exception',
  'title said:', 'unrecognized subcommand', 'unknown command', 'unexpected argument', 'unknown subcommand',
  'paging file is too small', 'llvm error: out of memory', 'd3d12 xdxr error', 'out of memory', ' translated of ',
  'rest is not empty', 'settings.ini has a folder', 'microsoft basic',
])

/** The English sentences in the backend's code, outside its tests, logs and commands. */
function backendSentences(source: string): string[] {
  const found: string[] = []
  for (const line of source.split('\n')) {
    const code = line.trim()
    if (code.startsWith('//') || /\b(println!|eprintln!|log::|tracing::|\.arg\(|\.args\(|env::var|Command::new|#\[|\.header\(|\.join\(")/.test(code)) continue
    for (const [, literal] of code.matchAll(/"((?:[^"\\]|\\.)*)"/g)) {
      if (/https?:\/\/|\\\\|^[a-z0-9_./-]+$/.test(literal) || !/[A-Za-z]{3,}[^A-Za-z"]+[A-Za-z]{2,}/.test(literal)) continue
      if (!/[a-z]{3,}/.test(literal) || !literal.trim().includes(' ') || /^(#|\$p|\(Get-PSDrive|HKLM)/.test(literal)) continue
      if (literal.includes('\\n') || NOT_SHOWN.has(literal)) continue
      found.push(literal.replace(/\\"/g, '"').replace(/\{[^{}]*\}/g, 'C:\\Jogos\\x.exe'))
    }
  }
  return found
}

test('every message the backend sends to the screen has a Brazilian Portuguese translation', () => {
  const files = readdirSync(new URL('../src-tauri/src/', here)).filter(name => name.endsWith('.rs'))
  const keys = files.flatMap(name => backendSentences(rust(name)))
  assert.ok(keys.length > 250, `only ${keys.length} sentences found`)
  assert.deepEqual(untranslated(keys), [])
})

test('a text the shell writes without t() is translated where it is shown, spaces kept', () => {
  const shown = (text: string) => translateShown(text, table, gtxPtBRPatterns)
  assert.equal(shown('\n      All settings  '), `\n      ${table['All settings']}  `)
  assert.equal(shown('Reset Window mode'), table['Reset {0}'].replace('{0}', table['Window mode']))
  assert.equal(shown('4/4 runtimes verified'), table['{0}/{1} runtimes verified'].replace('{0}', '4').replace('{1}', '4'))
  assert.equal(shown('Shadows & Ray Tracing · 15'), `${table['Shadows & Ray Tracing']} · 15`)
  assert.equal(shown('C:\\Jogos\\GTA6'), 'C:\\Jogos\\GTA6')
  assert.equal(shown('  42 '), '  42 ')
})

test('a translation is never translated again, so the shown text settles', () => {
  const again = Object.entries(table).filter(([key, value]) => value !== key && translate(value) !== value)
  assert.deepEqual(again.map(([key, value]) => `${key} -> ${value} -> ${translate(value)}`), [])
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
