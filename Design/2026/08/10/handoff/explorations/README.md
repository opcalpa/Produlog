# Explorations archive — the concept round

**This folder is the design *thinking*, not the build spec.** Everything in `handoff/surfaces/` is the spec Claude Code implements. Everything here is the exploration that got us there, preserved because several concepts in it are **not captured anywhere else** and are too good to lose.

## How to open it

Serve the handoff folder and open `explorations/index.html`. It's a pannable design canvas with **42 artboards in 10 sections**. Drag to pan, scroll to zoom, click the maximize icon on any artboard for fullscreen. No build step — `app-bundle.js` is pre-compiled from `variants/*.jsx`; edit sources and run `_build.html` to regenerate.

## ⚠️ Read this before you copy any pixels

These screens are in the **old visual language**: warm paper (`#f1ede4`), white panels, purple accent (`#7c5cff`), Geist + PT Serif.

**That language is superseded.** We landed on Direction B — dark chrome, acid accent (`#d4ed1f`), Inter Tight + JetBrains Mono + Fraunces, defined in `produlog-system.css`. Nothing here should be lifted as visual reference.

**What's still live is the *structure and interaction thinking*.** Read these for the model, then build it in Direction B.

---

## Section index

### 1. `intro` + `variants` — Left-panel direction study (V1–V3)
`v1-steps.jsx` · `v2-smart.jsx` · `v3-studio.jsx`

Three takes on the sidebar: wizard-first (novice), dark AI-adaptive, dense power-user. **Resolved** — the tabbed sidebar in `surfaces/editor.html` is the descendant. Historical only.

### 2. `adaptive` — V4 Adaptive (Simple ⇄ Pro)
`v4-adaptive.jsx`

Simple mode by default, "Switch to Pro mode" reveals density. **Not specced anywhere.** Worth a decision: does Produlog ship one UI or a progressive-disclosure pair? Toggle the pill at the top of the artboard to see both.

### 3. `deep-dives` — Four flows in detail
`scr-inline-edit.jsx` · `scr-templates.jsx` · `scr-data-picker.jsx` · `scr-brand-kit.jsx`

Inline text popup, fullscreen template gallery, row×column product picker, Brand Kit as source-of-truth with a **"where applied"** readout. The Brand Kit "where applied" idea is **not in the current specs** and directly answers "what breaks if I change this font".

### 4. `templates-v2` — Template gallery v2 ⭐
`scr-templates-v2.jsx` · `templates-data.jsx`

Each template tile exposes its full **design DNA — palette + typeface + layout rhythm — on the card itself**, not just a thumbnail. Detail view shows every design decision. Two worked examples (Atelier: serif/terracotta; Bauhaus Block: primaries/bold).

**This is meaningfully richer than `surfaces/template-detail.html`.** The shipped detail view is a simplified single-Apply screen; this is the ambitious version. Decide whether v2's DNA-on-card model is a v1 or v2 feature.

### 5. `composition` — Composition system ⭐⭐ (7 artboards)
`scr-composition-a/b/c.jsx` · `composition-shared.jsx`

**The structural answer to "how is Produlog different from Canva."** Catalog = Template × Data × Content × Pages, where everything outside the catalog is reusable at workspace level.

1. Mental model — how a catalog is assembled
2. Content · Products — filter as a first-class object, not a one-off selection
3. Free element + **smart binding** — the Canva escape hatch
4. Editorial library — workspace-level reusable editorial spreads
5. Layout rhythm engine — template proposes, you adjust
6. Per-product override — break the rhythm for one product
7. Depth spectrum — same content rendered as 4 different catalogs

**Almost none of this is in `specs/`.** If Produlog has a defensible product thesis, it's this section. Highest-value read in the archive.

### 6. `reconcile` — Composition concepts in the real app shell (5 artboards)
`scr-reconcile.jsx`

The bridge: takes the composition ideas and puts them into the actual editor shell (top bar · tabbed sidebar · canvas · inspector · page rail). Four states plus a dark-mode token-swap proof.

**Historically important** — that dark-mode proof is what led to Direction B. The shell structure here is what `surfaces/editor.html` inherits, so this is the best "why does the editor look like that" document.

### 7. `binding-deep` — Smart binding deep dive ⭐⭐ (4 artboards)
`scr-binding-deep.jsx`

Called "the killer concept" in the canvas, and it earns it:

1. **Batch binding** — Produlog detects the repeating pattern and proposes the mapping
2. **Computed fields** — expression builder, live preview, optionally saved as a workspace field
3. **Data drift** — database changed; review and accept per binding
4. **Lifecycle** — Live · Freeze · Unbind · Re-bind, plus broken-binding recovery

Directly relevant to **OPEN-DECISIONS D.2** (formula columns v1/v2) — this is what "yes" looks like. Not specced.

### 8. `onboarding` — First-run, spreadsheet in → catalog out (5 artboards)
`scr-onboarding.jsx`

Source picker (CSV / Shopify / Squarespace / Etsy / Woo / Airtable all converge) → column mapping with 6-of-7 auto-detected → **the magic moment** ("we see 312 products in 4 categories") → template picker where **every preview shows YOUR products, not stock photos** → voilà, the wizard falls away into the editor.

`surfaces/onboarding.html` is the Direction-B repaint of this, but the archive has more steps and richer copy. The "previews show your products" principle is the one to carry forward.

### 9. `image-library` — Image library + AI cleanup ⭐ (4 artboards)
`scr-image-library.jsx`

Assets tab as a first-class workspace: auto-organized by product/category/campaign, tags, a "needs attention" queue — **no folder-building required**. Plus background swap (studio white / sand / marble / ink / custom prompt), **phone photo → product photo trained on your existing studio shots**, and smart import ("P1 from library" as a rule for 47 products, with coverage check).

Relevant to **OPEN-DECISIONS D.3** (image roles workspace-wide — answered yes). `surfaces/images.html` is much thinner than this. The AI cleanup tools are **entirely unspecced**.

### 10. `ai-thread` — AI as a thread, not a section ⭐ (4 artboards)
`scr-ai-thread.jsx` · `scr-ai-architecture.jsx`

The principle: **AI isn't a feature, it's a verb.** The same ✦ affordance next to every editable field; ⌘K accepts natural language across data/images/catalogs/destinations; batches are reviewable with diffs (e.g. translate 47 descriptions to Swedish, mid-run).

The 4th artboard is an **internal architecture reference** — providers, costs, caching, BYOK plan.

**There is no AI story in `specs/` at all.** If AI is on the roadmap, start here.

---

## `demos/` — three full-app direction studies

`atelier.html` · `instrument.html` · `studio.html` (each with its own `-app.jsx`, sharing `shared-data.js`)

Complete standalone app takes, opened directly in a browser. **Instrument is the ancestor of Direction B** — `produlog-system.css` is headed "Direction B (Instrument)". Atelier and Studio are the roads not taken; keep them for the argument, not the implementation.

---

## Suggested triage

| Concept | Status | Suggested action |
|---|---|---|
| Composition system | Unspecced, high value | Write `specs/06-composition-model.md` |
| Smart binding deep dive | Unspecced, high value | Fold into the D.2 formula-column decision |
| AI thread + architecture | Unspecced | Roadmap decision before it's designed further |
| Image library AI cleanup | Unspecced | Scope for v2 |
| Template gallery v2 DNA | Richer than shipped spec | Decide v1 vs v2 |
| Brand Kit "where applied" | Unspecced | Cheap, high-clarity add |
| V4 Adaptive (Simple⇄Pro) | Open question | Decide: one UI or two? |
| Reconcile shell | Superseded, still useful | Read as rationale for `editor.html` |
| V1–V3 left panel | Resolved | Archive only |
| Atelier / Studio demos | Not taken | Archive only |
