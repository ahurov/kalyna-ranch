// Run node scripts/view-thumbnails.ts after npm run shots -- --preset baseline.
// Requires cwebp from libwebp.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const views: { id: string }[] = JSON.parse(readFileSync(join(root, 'src/model/data/views.json'), 'utf8'))
const directory = join(root, 'public/views')
mkdirSync(directory, { recursive: true })

let bytes = 0
for (const { id } of views) {
  const source = join(root, 'shots', `baseline__${id}.png`)
  const target = join(directory, `${id}.webp`)
  execFileSync('cwebp', ['-quiet', '-resize', '256', '144', '-q', '82', '-m', '6', source, '-o', target])
  bytes += statSync(target).size
}
console.log(`Generated ${views.length} thumbnails (${bytes} bytes).`)
