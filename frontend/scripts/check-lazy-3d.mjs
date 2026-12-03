// Fails when a chunk loaded before the landing's lazy <Experience> imports the WebGL bundle
// (three / R3F / drei). Run after `npm run build`.
import { readdirSync, readFileSync } from 'node:fs'

const dir = new URL('../dist/assets/', import.meta.url)
// Entry, landing and shop chunks; ProductDetail may only reach the 3D viewer through a dynamic import.
const eager = readdirSync(dir).filter((f) => /^(index|Home|Products|ProductDetail|Cart|Login|Register|ForgotPassword|ResetPassword)-.*\.js$/.test(f))
// Follows static imports between chunks, so a shared chunk that pulls in three.js is caught too.
const staticImports = (f) => [...readFileSync(new URL(f, dir), 'utf8').matchAll(/(?:from\s*|import\s*)"\.\/([^"]+\.js)"/g)].map((m) => m[1])
const reachesWebgl = (f, seen = new Set()) => {
  if (seen.has(f)) return false
  seen.add(f)
  return staticImports(f).some((g) => /^webgl-/.test(g) || reachesWebgl(g, seen))
}
const bad = eager.filter((f) => reachesWebgl(f))
if (!eager.length) throw new Error('no index/Home chunks found: build first')
if (bad.length) {
  console.error(`3D is not lazy: ${bad.join(', ')} import the webgl chunk`)
  process.exit(1)
}
console.log(`ok: ${eager.join(', ')} do not import the webgl chunk`)
