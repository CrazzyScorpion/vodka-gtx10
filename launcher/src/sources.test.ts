// The launcher downloads only from the fork's releases and the runtimes' own vendors: no source
// may name the upstream project's sites, apart from the credit on the About page.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const FORBIDDEN = ['git.gtahub.st', 'skuza-oss/vodka']
const CREDIT = '("upstream", "https://github.com/skuza-oss/vodka")'

function sourcesIn(dir: string, extension: string): string[] {
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter(entry => entry.isFile() && entry.name.endsWith(extension) && !entry.name.endsWith(`.test${extension}`))
    .map(entry => join(entry.parentPath, entry.name))
}

test('no launcher source names the upstream sites, apart from the credit', () => {
  const root = fileURLToPath(new URL('..', import.meta.url))
  const shipped = [
    ...sourcesIn(join(root, 'src'), '.ts').map(file => [file, readFileSync(file, 'utf8')]),
    // Rust tests may name the sites to prove they are refused.
    ...sourcesIn(join(root, 'src-tauri', 'src'), '.rs')
      .map(file => [file, readFileSync(file, 'utf8').split('#[cfg(test)]')[0].replace(CREDIT, '')]),
  ]
  const found = shipped.flatMap(([file, text]) => FORBIDDEN.filter(word => text.includes(word)).map(word => `${file}: ${word}`))
  assert.deepEqual(found, [])
})
