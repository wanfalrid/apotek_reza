# Panel Auth 3D Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** The blue panel of the auth pages shows the landing capsule in 3D, plus three account benefits.

**Architecture:**
- A lazily loaded `AuthCapsule` canvas lives inside `AuthLayout`'s aside.
- It reuses the procedural capsule halves and materials, exported from `scene/Capsule.tsx`, and the `Studio` environment.
- `hasWebGL()`/`isWeakDevice()` plus `ViewerBoundary` keep the SVG outline as the fallback.

**Tech Stack:** React 19, R3F 9, drei (Environment), Tailwind 4, Playwright e2e on the preview.

**Spec:** `docs/superpowers/specs/2026-12-04-panel-auth-3d-design.md`

## Global Constraints
- The form never waits for 3D: no static `webgl` import from `Login`/`Register`/`AuthLayout` chunks (`npm run check:lazy`).
- Below `lg`, with no WebGL2, or on a weak device: no canvas, the SVG outline stays, and there is no error.
- Reduced motion: no rotation and no granule motion.
- `frameloop="demand"`. Idle animation runs only while the panel is on screen and the tab is visible.
- Benefit lines are white on `bg-primary`; contrast audit reports 0 issues.

## Review Focus
1. **Resizing across `lg`.** The canvas unmounts or mounts cleanly, with no error and no leaked context (Task 1 e2e: 1440 → 390 → 1440).
2. **WebGL context failing after the probe.** The SVG stays (Task 1 e2e).
3. **The form is usable before the canvas loads.** The email field is focusable within 1 s (Task 1 e2e).

---

### Task 1: Capsule panel

**Files:**
- Create: `frontend/src/components/auth/AuthCapsule.tsx` (default export)
- Modify:
  - `frontend/src/scene/Capsule.tsx`: export `createCapsuleMaterials`, `ProceduralTop`, `ProceduralBottom`
  - `frontend/src/pages/auth/AuthLayout.tsx`
  - `frontend/scripts/check-lazy-3d.mjs`: add `Login|Register|ForgotPassword|ResetPassword`
- Test: `e2e/auth-panel.mjs` (groups `panel`), run against the preview

**Interfaces:**
- Consumes:
  - `hasWebGL()`, `isWeakDevice()` (`lib/weakDevice.ts`)
  - `ViewerBoundary` (`components/shop/ViewerBoundary.tsx`)
  - `Studio` (`scene/Studio.tsx`)
- Produces:
  - `AuthCapsule()`, which renders `<div data-auth-capsule>` containing a `<Canvas frameloop="demand">`
  - In `AuthLayout`: a `<ul data-benefits>` with the three benefit lines

- [ ] **Step 1: Write the failing e2e** (`/masuk` and `/daftar` at 1440×900)
  - `[data-auth-capsule] canvas` appears within 10 s.
  - The panel lists "Riwayat pesanan", "Unggah resep", "Tanya apoteker".
  - The email field accepts focus within 1 s of load.
  - At 390×844 there is no canvas and the form is visible.
  - Resizing 1440 → 390 → 1440 gives no pageerror, and the canvas is back.
  - In a WebGL1-only browser and when context creation fails after the probe, the SVG outline is shown, there is no canvas, and no "Terjadi kesalahan".
  - Reduced motion: two screenshots 1 s apart of `[data-auth-capsule]` are identical.
- [ ] **Step 2:** Deploy the branch to the preview and run → FAIL.
- [ ] **Step 3:** Implement the exports, `AuthCapsule` and `AuthLayout`, and extend `check:lazy`.
- [ ] **Step 4:**
  - `npx vitest run`, `npm run build`, `npm run check:lazy`, `npx tsc -b`.
  - Deploy, then run the `panel` e2e → PASS.
  - Contrast audit → 0 issues.
  - Landing `struktur` → PASS.
- [ ] **Step 5:** Commit `feat(auth): kapsul 3D dan manfaat akun di panel masuk/daftar`.

### Task 2: Release (after owner approval)
- [ ] Final whole-branch review and one fix pass. Then show the owner the preview, merge, deploy, and run a production smoke (`auth-panel.mjs`, `/masuk` and `/daftar` 200).
