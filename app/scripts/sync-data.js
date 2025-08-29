import { mkdirSync, copyFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

const src = resolve(process.cwd(), '..', 'data', 'sample-items.json')
const dst = resolve(process.cwd(), 'public', 'data', 'sample-items.json')

mkdirSync(dirname(dst), { recursive: true })
copyFileSync(src, dst)
console.log('Synced data to', dst)
