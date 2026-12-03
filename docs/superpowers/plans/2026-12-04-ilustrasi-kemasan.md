# Ilustrasi Kemasan Katalog Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Products without a photo show an automatic packaging illustration: a static SVG in the catalogue and cart, and a rotatable 3D package on the product page.

**Architecture:**
- A pure module maps product data to a packaging spec (kind, colours, label lines).
- `<PackageArt>` draws that spec as SVG. `ProductImage` uses it whenever there is no working photo.
- `<PackageViewer>` (R3F, `frameloop="demand"`) is lazy-loaded only from `ProductDetail` and renders the same spec in 3D.

**Tech Stack:** React 19, Vite, Tailwind, three r187 + @react-three/fiber 9 (existing `webgl` chunk), Vitest, Playwright e2e against the preview site.

**Spec:** `docs/superpowers/specs/2026-12-04-ilustrasi-kemasan-design.md`

## Global Constraints

- Temporary stand-in: whenever `product.image_url` exists and loads, the photo shows and the illustration does not.
- Every illustration carries the caption **"Ilustrasi kemasan"**.
- The package shows only the product name and unit from the data. No other text, claims or numbers.
- Prescription products (`requires_prescription` or `golongan === 'keras'`) use the neutral palette and never auto-rotate.
- Text contrast ≥ 4.5:1 (`e2e/contrast.mjs` → 0 issues).
- `/produk` and the cart never load the `webgl` chunk. `ProductDetail` loads it only lazily, and only for products without a photo.
- These cases keep the static SVG: no WebGL, a weak device (`isWeakDevice()`, Task 3), reduced motion for auto-rotation.
- Release through the preview `apotekreza-uji.duckdns.org`. Production only after the owner approves.

## Review Focus

1. **Very long product names**: the label wraps to at most 2 lines and ends with "…". Nothing spills out of the card or the package (Task 1 unit test, Task 2 e2e with a long name).
2. **Unknown or empty `unit`** (admin-entered free text): falls back to `kotak`, never crashes (Task 1).
3. **Photo URL that fails to load (404)**: shows the illustration instead of a broken image (Task 2 e2e).
4. **Going from one product page to another**: the viewer shows the new product's kind and label and does not keep the old one (Task 3 e2e).
5. **WebGL unavailable**: the static SVG stays, with no error and no empty box (Task 3 e2e).

---

### Task 1: Packaging spec (pure logic)

**Files:**
- Create: `frontend/src/lib/packaging.ts`
- Test: `frontend/src/lib/packaging.test.ts`

**Interfaces:**
- Produces:
  - `type PackagingKind = 'blister' | 'botol' | 'tube' | 'kotak' | 'sachet'`
  - `packagingKind(unit: string | null | undefined): PackagingKind`
    - Case-insensitive, first match wins: `strip` → blister, `botol` → botol, `tube` → tube, `kotak` / `box` → kotak, `sachet` / `bungkus` → sachet, anything else → kotak.
  - `type PackagingSpec = { kind: PackagingKind; body: string; accent: string; ink: string; neutral: boolean; lines: string[]; unit: string }`
  - `packagingSpec(p: Pick<Product, 'slug' | 'name' | 'unit' | 'golongan' | 'requires_prescription'>): PackagingSpec`
    - Non-neutral products: `accent` is picked deterministically from `ORBIT_COLORS` (`scene/orbitStore.ts`) by a string hash of the slug, and `body` is `'#ffffff'`.
    - Neutral products: `body` `'#f2f3f7'`, `accent` `'#5f6788'`.
    - `ink` is `'#0b1033'`.
    - `lines` is `wrapLabel(name, 18, 2)`.
  - `wrapLabel(text: string, maxChars: number, maxLines: number): string[]`
    - Wraps on word boundaries.
    - The last line ends with "…" when the text does not fit.
    - A single word longer than `maxChars` is cut.

- [ ] **Step 1: Write the failing tests**

```ts
it('maps units', () => {
  expect(packagingKind('strip isi 10')).toBe('blister')
  expect(packagingKind('Botol 60 mL')).toBe('botol')
  expect(packagingKind('tube 50 mL')).toBe('tube')
  expect(packagingKind('kotak isi 50')).toBe('kotak')
  expect(packagingKind('bungkus isi 20')).toBe('sachet')
  expect(packagingKind('sachet')).toBe('sachet')
})
it('unknown or empty unit falls back to kotak', () => {
  for (const u of ['pcs', '', null, undefined, '???']) expect(packagingKind(u)).toBe('kotak')
})
it('same slug, same colour; prescription is neutral', () => {
  const base = { slug: 'paracetamol-500', name: 'Paracetamol 500 mg', unit: 'strip isi 10', golongan: 'bebas' as const, requires_prescription: false }
  expect(packagingSpec(base).accent).toBe(packagingSpec(base).accent)
  expect(packagingSpec(base).neutral).toBe(false)
  expect(packagingSpec({ ...base, golongan: 'keras', requires_prescription: true })).toMatchObject({ neutral: true, accent: '#5f6788' })
})
it('long names wrap to two lines with an ellipsis', () => {
  const l = wrapLabel('Vitamin C 1000 mg Effervescent Rasa Jeruk Isi Sepuluh Tablet', 18, 2)
  expect(l).toHaveLength(2)
  expect(l.every((x) => x.length <= 18)).toBe(true)
  expect(l[1].endsWith('…')).toBe(true)
})
it('short names stay on one line', () => expect(wrapLabel('Antasida', 18, 2)).toEqual(['Antasida']))
```

- [ ] **Step 2:** `cd frontend && npx vitest run src/lib/packaging.test.ts` → FAIL (module missing).
- [ ] **Step 3:** Implement `packaging.ts`.
- [ ] **Step 4:** `npx vitest run` → all PASS; `npx tsc -b` clean.
- [ ] **Step 5:** Commit `feat(katalog): spesifikasi kemasan dari data produk`.

---

### Task 2: Static illustration in catalogue and cart

**Files:**
- Create: `frontend/src/components/shop/PackageArt.tsx`
- Modify: `frontend/src/components/shop/ProductImage.tsx`
- Create: `e2e/katalog.mjs`
  - Same pattern as `e2e/landing.mjs`: `BASE_URL`, `PREVIEW_USER/PASS`, `RESOLVE_IP`, optional group argument.
  - Run it with a copy of the scratchpad runner pointed at `katalog.mjs`.

**Interfaces:**
- Consumes: `packagingSpec`, `PackagingSpec` (Task 1).
- Produces:
  - `PackageArt({ spec, className }: { spec: PackagingSpec; className?: string })`
    - Renders an `<svg role="img" aria-label="Ilustrasi kemasan <name>" data-kind={spec.kind}>` with one drawing per kind (gradients plus a soft shadow).
    - The label lines and the unit sit on the package.
  - `ProductImage`:
    - Shows the `<img>` when `image_url` is set and has not errored (`onError` switches to the illustration).
    - Otherwise shows `PackageArt` plus a caption `<p data-illustration-caption>` "Ilustrasi kemasan" (≥ 4.5:1 on its background).
    - Keeps the existing `aspect-square` box.

- [ ] **Step 1: Write the failing e2e** (`e2e/katalog.mjs`, group `daftar`)
  - On `/produk`, every card without a photo has `svg[data-kind]`, and the page shows "Ilustrasi kemasan".
  - Requested resources on `/produk` include no `webgl-` chunk (`page.on('request')`).
  - With `/api/products*` intercepted so that the first product has `image_url` pointing to a real image (served by the route), that card shows `<img>` and no `svg[data-kind]`.
  - With `image_url` pointing to a 404, the illustration shows.
  - With the first product's name replaced by an 80-character name, the card has no overflow (`scrollWidth <= clientWidth` on the card) at 390×844.
  - The cart thumbnail shows the illustration (add to cart, open `/keranjang`).
- [ ] **Step 2:** Deploy the branch to the preview (`bash /var/www/apotek_reza_uji/deploy/preview.sh feat/ilustrasi-kemasan`) and run `daftar` → FAIL (no `svg[data-kind]`).
- [ ] **Step 3:** Implement `PackageArt` and the `ProductImage` fallback.
- [ ] **Step 4:** Build, deploy to the preview, run `daftar` → all PASS. Then run `ROLES=guest node e2e/contrast.mjs` against the preview → `total issues: 0`.
- [ ] **Step 5:** Commit `feat(katalog): ilustrasi kemasan di kartu dan keranjang`.

---

### Task 3: Rotatable 3D package on the product page

**Files:**
- Create:
  - `frontend/src/components/shop/PackageViewer.tsx` (default export, lazy)
  - `frontend/src/scene/packaging3d.ts` (geometry per kind)
  - `frontend/src/lib/weakDevice.ts`
- Modify:
  - `frontend/src/pages/shop/ProductDetail.tsx`
  - `frontend/scripts/check-lazy-3d.mjs`
  - `e2e/katalog.mjs`
- Test: `frontend/src/lib/weakDevice.test.ts`

**Interfaces:**
- Consumes:
  - `packagingSpec` / `PackagingSpec` (Task 1)
  - `PackageArt` (Task 2)
  - `makeBlister()`, `makeBottle()` from `scene/props/desk.ts`
- Produces:
  - `isWeakDevice(nav?: { deviceMemory?: number; hardwareConcurrency?: number }): boolean`
    - True when `deviceMemory < 4` or `hardwareConcurrency < 4`.
    - Missing values count as capable.
  - `buildPackage(spec: PackagingSpec): { group: THREE.Group; dispose(): void }`
    - `kotak` and `sachet` are rounded boxes of different thickness.
    - `tube` is a lathe with a cap.
    - `botol` uses `makeBottle()`.
    - `blister` uses `makeBlister()` with a foil back.
    - The label is a `CanvasTexture` drawing `spec.lines` and `spec.unit` in `spec.ink` on `spec.body`, with an `spec.accent` band.
  - `PackageViewer({ spec }: { spec: PackagingSpec })` renders a wrapper `<div role="img" aria-label="Ilustrasi kemasan 3D <name>. Seret atau gunakan tombol panah untuk memutar." tabIndex={0} data-yaw={degrees}>`. Inside it:
    - A `<Canvas frameloop="demand" dpr={[1, 2]}>` with no post-processing.
    - Dragging and ArrowLeft/ArrowRight rotate the package. The wrapper's `data-yaw` holds the rounded degrees.
    - Auto-rotation runs at 0.25 rad/s only when `!spec.neutral` and the user does not prefer reduced motion. It stops on the first interaction.
    - Everything built is disposed when `spec` changes and on unmount.
  - `ProductDetail`:
    - Shows the viewer only when the product has no photo, `isWeakDevice()` is false, and WebGL is available (one `getContext('webgl2') || getContext('webgl')` probe on a throwaway canvas).
    - Uses `React.lazy(() => import('../../components/shop/PackageViewer'))` with `<PackageArt>` as the Suspense fallback, in the same box, so the layout does not shift.
    - The caption "Ilustrasi kemasan" stays below the viewer.
- Ruling carried from planning: the spec's `lowPower` means "weak phone". `device.lowPower` in `lib/store.ts` is true on every phone, so the viewer uses `isWeakDevice()` instead.

- [ ] **Step 1: Write the failing unit tests**

```ts
it('weak when memory or cores are low', () => {
  expect(isWeakDevice({ deviceMemory: 2, hardwareConcurrency: 8 })).toBe(true)
  expect(isWeakDevice({ deviceMemory: 8, hardwareConcurrency: 2 })).toBe(true)
})
it('capable, or unknown, is not weak', () => {
  expect(isWeakDevice({ deviceMemory: 8, hardwareConcurrency: 8 })).toBe(false)
  expect(isWeakDevice({})).toBe(false)
})
```

- [ ] **Step 2: Write the failing e2e** (`e2e/katalog.mjs`, group `detail`)
  - On `/produk/<a bebas product slug from /api/products>`, a `canvas` appears inside `[data-yaw]` within 10 s, and "Ilustrasi kemasan" is visible.
  - Dragging 200 px horizontally changes `data-yaw` by more than 20.
  - Focusing the wrapper and pressing ArrowRight ×3 changes `data-yaw`.
  - A prescription product, with reduced motion off: `data-yaw` is unchanged after 2 s without input.
  - Following a link (or `history` navigation) to another product: the wrapper's `aria-label` contains the new name.
  - `addInitScript` making `HTMLCanvasElement.prototype.getContext` return `null` for webgl: `svg[data-kind]` is shown, no `[data-yaw]` appears, and there is no pageerror.
  - At 390×844, no horizontal overflow.
- [ ] **Step 3:** Extend `check-lazy-3d.mjs` so that `Products-*.js`, `ProductDetail-*.js` and `Cart-*.js` must also not import `webgl-*`. If those chunks are not split out, check every chunk statically imported by `index-*.js`.
- [ ] **Step 4:** Run `npx vitest run` → FAIL (`weakDevice` missing). Deploy and run `detail` → FAIL (no canvas).
- [ ] **Step 5:** Implement `weakDevice.ts`, `packaging3d.ts`, `PackageViewer.tsx` and the `ProductDetail` wiring.
- [ ] **Step 6:**
  - `npx vitest run` → PASS.
  - `npm run build && npm run check:lazy` → ok.
  - Deploy, then run `daftar` and `detail` → all PASS.
  - Contrast → 0 issues.
  - The landing still passes: `run-landing.sh struktur`.
- [ ] **Step 7:** Commit `feat(katalog): kemasan 3D yang bisa diputar di halaman produk`.

---

### Task 4: Release (after the owner approves the preview)

- [ ] **Step 1:** Final whole-branch review and one fix pass (executing-plans Final Review).
- [ ] **Step 2:** Hand the preview to the owner for review: catalogue, cart and product page, on a phone too.
- [ ] **Step 3:** After approval:
  - Run `php artisan test`, `npx vitest run`, `npm run build`, `npm run check:lazy`.
  - Merge `feat/ilustrasi-kemasan` into `main` and push.
  - On the server, run `bash deploy/deploy.sh` in `/var/www/apotek_reza`.
- [ ] **Step 4:** Production smoke:
  - `e2e/katalog.mjs daftar` and `detail` with `BASE_URL=https://apotekreza.duckdns.org`.
  - `/`, `/produk`, `/api/store` all return 200.
