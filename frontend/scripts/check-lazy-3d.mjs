// Fails when a chunk loaded before the landing's lazy <Experience> imports the WebGL bundle
// (three / R3F / drei). Run after `npm run build`.
import { readdirSync, readFileSync } from 'node:fs'

const dir = new URL('../dist/assets/', import.meta.url)
// Entry, landing and shop chunks; ProductDetail may only reach the 3D viewer through a dynamic import.
const eager = readdirSync(dir).filter((f) => /^(index|Home|Products|ProductDetail|Cart)-.*\.js$/.test(f))
const bad = eager.filter((f) => /from\s*"\.\/webgl-[^"]+\.js"|import\s*"\.\/webgl-/.test(readFileSync(new URL(f, dir), 'utf8')))
if (!eager.length) throw new Error('no index/Home chunks found: build first')
if (bad.length) {
  console.error(`3D is not lazy: ${bad.join(', ')} import the webgl chunk`)
  process.exit(1)
}
console.log(`ok: ${eager.join(', ')} do not import the webgl chunk`)
