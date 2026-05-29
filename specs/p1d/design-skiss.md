# P1d — Inspector blir universell edit-hub i Catalog-läget

**Status:** Designskiss · 2026-05-29
**Branch:** `feat/inspector-as-data-editor`
**Backlog:** `inspector-as-data-editor` (P1, doing)
**Förutsätter:** P1a images-as-roles-pipeline ✅ + P1c category-columns-as-roles ✅ (båda mergade till main)

## Problem

Idag måste användaren hoppa till **Data-läget** för att ändra:
- Kategori-titel ("Kitchen" → "Köket")
- Kategori-beskrivning ("Day-to-day pieces" → ny text)
- Kategori-representationsbild
- Produktnamn, pris, SKU, alla textfält
- Bild-URL för en produkt (om man vill byta hero-bilden)

Det bryter flow för Carl/Vanessa-personan som arbetar **visuellt i Catalog-läget**. Inspector visar idag bara meta-info + länkar till Design-tab-styling, ingen faktisk edit-yta.

## Mål

> "Användaren ska aldrig behöva lämna katalog-läget för normalt arbete."

Inspector blir en **kontextkänslig edit-yta** som detekterar valt element och visar matching form-modul (description, image, name, price, …).

## Skopval per save: `catalog` vs `table`

Två write-modes:

| Mode | Skriver till | Effekt | Default för |
|---|---|---|---|
| **`catalog`** | `useCatalogPageStore.overrides[elementId]` (existerar redan) | Bara DENNA katalog påverkas. Andra kataloger som läser samma tabell oförändrade. | Snabba katalog-varianter (säsongs-katalog vs main-katalog) |
| **`table`** | `useTableStore.updateCell` / `updateCategoryImage` / `updateCategoryDescription` | Alla kataloger som läser tabellen får ändringen. Permanent. | Kategori-beskrivningar, produktnamn-stavfel, prisuppdateringar |

UX-pattern (analog till befintliga produktbild-overrides):

```
┌─ Inspector ──────────────────────────────┐
│ Title: [Kitchen          ]               │
│ Description:                              │
│  ┌────────────────────────────────────┐  │
│  │ Day-to-day pieces.                 │  │
│  │                                    │  │
│  └────────────────────────────────────┘  │
│ Image: [📷 thumbnail] [Change ▾]         │
│                                           │
│ ─── Save changes ───                      │
│ ○ Bara den här katalogen                  │
│ ● Alla kataloger (skriv till tabellen)   │
│                          [Cancel] [Save]  │
└──────────────────────────────────────────┘
```

`Cancel` → revert till värdet vid mount.
`Save` → dispatcher till en av två write-actions baserat på radio-val.

Smart default-val:
- **Title/Description** → default 'table' (semantiskt äger tabellen den metadatan)
- **Image** → default 'catalog' (mest sannolik intent: just denna katalog ska ha en annan bild)
- Användarval i `useUiPrefsStore.lastEditScope` så det "klibbar" inom sessionen

## Element-typer i scope (MVP)

| Element-typ | Detekteras via | Editable fields | Write-actions |
|---|---|---|---|
| **category-header** | `data-role="section-title"` på CategoryHeader | Title, Description, Image | `updateCategoryDescription`, `updateCategoryImage`, ev. `header.name` |
| **product-image** | `data-role="image"` + `data-element-id` på `<img>` i Preview* | Src (upload/URL/library-picker), focal point, alt-text | `updateCell` (om data-col), eller `useCatalogPageStore.overrideImageSrc` |
| **product-name** | `data-role="name"` på text-noder | Plain text | `updateCell` eller catalog-override |
| **product-price** | `data-role="price"` | Plain text | Samma |
| **product-meta** (vilken som helst rolltaggad text-cell) | `data-role="meta"` | Plain text | Samma |

Out-of-scope för MVP:
- Brand-meta / Front cover / TOC (egna special-pages, kräver mer)
- Lägga till nya rader / produkter från Inspector (det är Data-läget)
- Lägga till nya kategorier (samma — Data-läget)

## Datamodell

### Existerande mekanism (catalog-overrides)

```js
// useCatalogPageStore
overrides: {
  [elementId]: {
    style?: { ... },
    imageSrc?: 'https://...',
    text?: 'Override text',
  }
}
```

P1d använder samma slot för text/imageSrc. `style`-overrides är redan implementerade.

### Nya tabell-actions som behövs

```js
// useTableStore
updateCellByRoleAndKey(role, value, patch) {
  // Find row where row.cells[roleColIdx] === value, update other cells
  // Used by Inspector when saving via 'table' scope for product-name etc.
}
```

Faktiskt — för Inspector räcker `updateCell(rowId, colIndex, value)` som redan finns. Vi behöver bara säkerställa att Inspector vet `rowId` + vilken `colIndex` som motsvarar det klickade fältet. Det är element-id-mappning.

### Element-id schema (existerar i lib/catalogOverrides.js)

```js
nameElementId(rowId) → `name__${rowId}`
imageElementId(rowId) → `image__${rowId}`
cellElementId(rowId, headerId) → `cell__${rowId}__${headerId}`
```

Inspector parsar `data-element-id` → vet vilken row + cell.

För category-header behövs en ny:
```js
categoryHeaderElementId(role, value) → `cat__${role}__${value}`
```

## Inspector state-machine

Idag är Inspector ett "dumb" panel som visar prop-driven info.

Nytt: Inspector som state-machine:

```
[idle] ─ select element ──→ [viewing]
                              │
                              ├─ click any field ──→ [editing field, draft = current]
                              │                       │
                              │                       ├─ Cancel → [viewing]
                              │                       └─ Save → dispatch + [viewing]
                              │
                              └─ select other element → [viewing other element]
```

Implementation:
- Inspector lyssnar på `useCatalogSelectionStore.selection`
- Mappar `selection.id` + `selection.role` till en **form-modul** (CategoryHeaderForm, ProductImageForm, etc.)
- Modulen renderas i Inspector-panelen
- Modulen håller egen local draft state, anropar dispatcher vid Save

## Filer som påverkas

| Fil | Ändring |
|---|---|
| `src/components/catalog/EditorInspector.jsx` | Refaktor från statisk → state-machine + modul-dispatcher |
| `src/components/catalog/inspector/CategoryHeaderForm.jsx` | NY — title/description/image edit |
| `src/components/catalog/inspector/ProductImageForm.jsx` | NY — src + focal + alt + catalog-override |
| `src/components/catalog/inspector/ProductTextForm.jsx` | NY — name/price/meta text edit |
| `src/components/catalog/inspector/ScopePicker.jsx` | NY — catalog vs table radio |
| `src/components/catalog/inspector/dispatch.js` | NY — central save-dispatcher (case per element-typ × scope) |
| `src/store/useUiPrefsStore.js` | Ny field `lastEditScope: 'catalog' \| 'table'` (sticky preference) |
| `src/store/useCatalogPageStore.js` | Möjligen nya overrides-keys för text (om inte redan) |
| `src/store/useTableStore.js` | Möjligen helper för "update cell by element-id" |
| `src/lib/catalogOverrides.js` | Lägg `categoryHeaderElementId(role, value)` |
| `src/components/catalog/CategoryHeader.jsx` | Lägg `data-element-id={categoryHeaderElementId(...)}` på title/description/image |

## Implementation-faser

| Fas | Vad | ~tid |
|---|---|---|
| **P1d.1** | Element-id-schema för CategoryHeader + select-detection. Inspector visar "Editable category" placeholder (ingen form ännu) | 1h |
| **P1d.2** | `CategoryHeaderForm`: title + description fields, scope-picker, save till table (categoryDescriptions). Image-edit nästa. | 2h |
| **P1d.3** | Image-edit i CategoryHeaderForm: trippel-input (upload / URL / library-picker, samma som CategoryTable's `CategoryImageCell`). Reuse existing component. | 1.5h |
| **P1d.4** | `ProductTextForm`: name/price/meta edit. Scope-picker. Save till table eller catalog-override. | 1.5h |
| **P1d.5** | `ProductImageForm`: src-byte (upload / URL / library-picker), focal point. Reuse befintlig ImageReplaceDialog där relevant. | 2h |
| **P1d.6** | Sticky `lastEditScope` + override-visualisering: badge i Inspector + subtle indicator i Preview när ett fält är katalog-overridat | 1h |
| **P1d.7** | E2E manuell test-svep: alla 3 demo-brands × {kategori-titel/desc/image edit, produkt-namn/pris edit, produkt-image swap} × {catalog scope, table scope} | 1.5h |
| **P1d.8** | Cleanup + BACKLOG-update | 30 min |

**Total: ~11h.** Längst fas är P1d.5 (ProductImageForm) p.g.a. focal-point UI komplexitet.

## Öppna frågor för Carl

Innan koden börjar — tre design-beslut som styr arkitekturen:

### Q1: Scope-picker UX — radio eller toggle?

**A) Radio i save-block** (mitt förslag i mockup ovan):
- Tydligt val varje gång
- Lite extra klick

**B) Sticky toggle överst i Inspector** ("Edit mode: ● Catalog ○ Table"):
- Sätt en gång, gäller alla edits
- Mindre friction men risk att glömma vilket läge

### Q2: Visual feedback för katalog-overrides

**A) Subtle indicator i Preview** (en liten ⓘ-badge i hörnet av overridda element):
- Användaren ser i katalogen vilka fält som är override
- Lite visual noise

**B) Bara i Inspector** ("This field is overridden in this catalog · [Reset to table value]"):
- Renare katalog-vy
- Användaren måste klicka för att se override-status

### Q3: Image-edit reuse vs new

Existerande komponenter att potentiellt återanvända:
- `CategoryTable.jsx::CategoryImageCell` — upload/URL/Stock-picker för category-images (CategoryTable-vyn)
- `ImageReplaceDialog.jsx` — befintlig för produktbilder
- `StockImagePicker.jsx` — Pexels-integration

Plan: **återanvänd** dessa direkt i Inspector-formulären snarare än att skriva nya. Sparar 1-2h + konsistens-vinst.

## Risker

1. **Inspector-state-machine refaktor** — om EditorInspector används elsewhere (PresentationMode etc.) kan refaktoren bryta annat. Mitigera: behåll nuvarande "view-only"-mode som fallback, lägg edit-mode som opt-in via prop.
2. **Sync mellan catalog-override och tabellvärde** — när användaren ändrar text via Catalog (override) sen ändrar via Data (table), vilken vinner i rendering? Befintliga overrides säger overrride vinner. Vi visar en "Reset to table value"-knapp i Inspector så det är inte fastlåst.
3. **`updateCategoryDescription` använder `catKey = ${header.name}::${value}`** — om användaren byter `header.name` (renaming "Category" → "Main Category") blir alla beskrivningar orphaned. Out-of-scope för P1d, men flagga: detta är en pre-existerande issue.

## Nästa steg

1. Carl reviewar denna skiss
2. Svarar på Q1, Q2, Q3
3. Jag implementerar P1d.1 → P1d.8 i ordning, en commit per fas
4. PR efter P1d.7 (efter test-svep)
5. Demo verifiering på prod → close P1d
