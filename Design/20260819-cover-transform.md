# Design: On-canvas resize/rotate för mall-styrda cover-objekt

**Datum:** 2026-08-19 · **Status:** designad, ej byggd · **Beställning:** Calle (skärmdump 10.51): mall-objekt (Logo, Title …) ska ha samma klassiska resize/rotate-handtag som fri-text-objekten, direkt i katalogen. 220%-taket på loggan räcker inte; han vill även kunna vrida och göra den smalare. "Störigt om alla justeringar ska vara egna toggles och drag bars i inspektorn."

---

## 1. Kärninsikt: datamodellen finns redan — det som saknas är gest-UI:t

Två objektsystem lever i editorn:

| | Fri-objekt (PageElementsOverlay) | Mall-objekt (cover) |
|---|---|---|
| Modell | `{x, y, width, height, rotation}` på elementet | template-flöde + **override-map**: `overrides[eid] = { role, overrides: {dx, dy, …} }` |
| Gester | 8 handtag + rotationsknopp (`useElementTransform`) | bara drag (`useCoverDrag`) |
| Storlek | handtag skriver width/height | inspektor-sliders (logoScale 50–220 %, S/M/L + px) |

Avgörande fynd vid kodläsning:

1. **`pageTextStyle()` läser redan `o.fontSize` per element** (`src/lib/pageTextStyle.js`) — en corner-resize på en cover-titel kan skriva `fontSize` i overriden och renderaren lyder **utan någon renderer-ändring**.
2. **`logoScale` bor redan i samma override-map** som drag-offseten (`overrides['front-logo'].overrides.logoScale`).
3. **Undo + persist + cloud-sync + "Reset overrides" är gratis** — allt rider på `setOverride`/`snapshot()` som redan finns. Inspektorns befintliga "JUST THIS · 1" / "RESET ALL … OVERRIDES" återställer även transformer automatiskt.

**Beslut A (arkitekturens kärna): konvertera INTE cover-objekt till fri-element.** En "detach" skulle bryta template-omflödet, rollstyrningen och skyddsräcke 1. I stället utökas override-vokabulären med transform-fält och samma handtags-UI monteras ovanpå. Mallen förblir noll-läget; en transform är en icke-destruktiv avvikelse som alltid kan nollställas.

## 2. Arkitektur

### 2.1 `TransformFrame` — delad handtags-visual (extraheras)
Handtags-renderingen (8 handtag + rotationsknopp, `HANDLES`/`HANDLE_BASE`) bryts ut ur `PageElementsOverlay.jsx` till `src/components/catalog/TransformFrame.jsx`: en ren presentationskomponent `({ onResizeStart(dir), onRotateStart, handles })`. PageElementsOverlay använder den (noll beteendeförändring); cover-ramen använder samma.

### 2.2 `CoverTransformFrame` — EN ram per cover-root (overlay, inte inline)
Loggan är en naken `<img>` — kan inte innehålla handtags-barn. I stället för att wrappa varje objekt: **en enda ram-komponent monteras i varje `data-cover-root`** (alla fem specialsidor har den). När ett cover-objekt är markerat:

1. hittar ramen noden via `[data-element-id="<selected>"]` inom rooten,
2. mäter **`offsetLeft/offsetTop/offsetWidth/offsetHeight`** (INTE getBoundingClientRect — offsets är i o-skalade layout-px och immuna mot både zoom och objektets egen translate/rotate; gBCR-zoom-fällan från CoverDivider 2026-08-09),
3. positionerar sig absolut: `left: offsetLeft + dx, top: offsetTop + dy, width/height: offsetW/H, transform: rotate(rot)` där dx/dy/rot läses ur overriden. Ramen följer alltså objektet exakt, även roterat.
4. Re-mäter via ResizeObserver på noden + på override-commit.

Kräver `position: relative` på cover-rooten där den saknas (BackCover/BrandIntro har redan `absolute inset:0`-varianter — verifiera per root).

### 2.3 `useCoverTransform` — gest-hook (syskon till useCoverDrag)
Samma beprövade mönster som `useElementTransform`: mutera DOM-noden live under gesten, `snapshot()` vid första movement, **committa EN gång på pointerup via `setOverride(eid, role, patch)`**. Zoom-delning av skärm-delta identiskt. Shift = aspektlås (resize) / 15°-snap (rotate) — paritet med fri-objekten.

### 2.4 Transform-vokabulär per objekttyp

**Logo (`pageLogo`)** — patch-fält: `logoScale` (**taket bort**, min 0.2), `logoW` (px, valfritt), `rotation` (grader).
- Hörnhandtag → uniform skala: `logoScale = greppad höjd / 70` (70 = basen i renderaren).
- e/w-handtag → `logoW` (smalare/bredare box; `objectFit: contain` behålls → **ingen distorsion**, "smalare" = smalare box som loggan ryms i). Inga n/s-handtag (redundanta mot hörnen för bilder).
- Renderer-ändring (enda på logga): `maxHeight: 70*logoScale`, `maxWidth: logoW ?? (logoScale > 1 ? 'none' : '60%')` — 60 %-taket får inte strypa medvetet stora loggor.

**Textroller (`pageTitle`/`pageEyebrow`/`pageDescription`/`pageContact` + back-heading/message)** — patch-fält: `fontSize` (px), `maxWidth` (px), `rotation`.
- Hörnhandtag → skalar `fontSize` proportionellt från aktuellt UPPLÖST värde (base×S/M/L×ds-override) — klassisk text-resize. Renderaren lyder redan.
- e/w-handtag → `maxWidth` (radbrytningsbredd). Kräver en rad i `pageTextStyle()`: `maxWidth: o.maxWidth`. Blocket behåller sitt flödesankare (center-stackar krymper symmetriskt — bra nog; kant-ankrad följsamhet är polish, se 4).
- Inga n/s-handtag (texthöjd följer innehållet).

**Rotation (alla)** — `rotation` i overriden. Transform-strängen centraliseras i en hjälpare `coverTransform(o)` → `translate(dx,dy) rotate(r)` i `src/lib/coverObjects.js`; render-siterna (`offOf` i Front/Back/Season/Brand, `transform` i CoverContactBlock) byter till den. Mekanisk ändring, ~6 ställen.

### 2.5 Inspektorn — samexistens, inte ersättning
Sliders/S-M-L behålls och läser samma override-fält → tvåvägssynk gratis (store-driven). Logo-slidern får utökat spann (t.ex. 20–400 %) + fritt px-fält; canvas är nu primärvägen. Inga nya toggles behövs — precis det Calle bad om.

### 2.6 Export/bareMode
Transformerna beräknas i render från overrides (inte i editor-overlayen) → PDF-export och delnings-vyer får dem automatiskt, som dx/dy idag. Ramen renderas bara `editable && !bareMode`.

## 3. Skivor (leveransordning)

1. **Skiva 1 — Logga** (huvudönskemålet): TransformFrame-extraktion + CoverTransformFrame + useCoverTransform + logo-fälten (skala utan tak, bredd, rotation) + coverTransform-hjälparen på front-logo. Inspektor-slider utökas.
2. **Skiva 2 — Text**: fontSize/maxWidth/rotation på alla textroller (front/back/season/brand) + `maxWidth`-raden i pageTextStyle + coverTransform på resterande render-siter.
3. **Skiva 3 — Polish**: CoverDivider-bredd via handtag, snap-guider under resize (idag bara under drag), Alt = resize-från-centrum, ev. kant-ankrad maxWidth.

## 4. Kända avgränsningar (medvetna)
- **Resize under rotation är axel-justerad** — samma dokumenterade begränsning som fri-objekten ("best when rotation = 0"). Paritet, inte regression.
- **Logo-smalare = contain-box, inte stretch.** Distorsion av varumärkes-loggor är fel default; vill någon stretcha är det ett senare explicit val.
- **maxWidth på center-text krymper symmetriskt** kring flödesankaret i skiva 1–2.

## 5. Filkarta (bygget)
| Fil | Ändring |
|---|---|
| `src/components/catalog/TransformFrame.jsx` | NY — extraherad handtags-visual |
| `src/components/catalog/CoverTransformFrame.jsx` | NY — mät/positionera/montera ram i cover-root |
| `src/hooks/useCoverTransform.js` | NY — gest → setOverride |
| `src/components/catalog/PageElementsOverlay.jsx` | använd TransformFrame (refaktor, noll beteende) |
| `src/lib/coverObjects.js` | + `coverTransform(o)` |
| `src/lib/pageTextStyle.js` | + `maxWidth: o.maxWidth` |
| `FrontCoverContent/BackCoverContent/SeasonContent/BrandIntroContent/CoverContactBlock` | coverTransform-hjälparen + logo-maxWidth-regeln + montera CoverTransformFrame |
| `src/components/catalog/inspector/elementBodies.jsx` | logo-slider 20–400 % + px-fält |
