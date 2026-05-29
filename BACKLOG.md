# Produlog Backlog

Live backlog för Produlog. Läses och skrivs av pappens Developer-flik.
Format: se /Users/calpa/Developer/PA/BACKLOG_FORMAT.md

## Goals
- Produkten ska kännas "premium" nog att Vanessa-personan betalar utan tvekan
- Hela full-rebuild Direction B körs nu live i prod på getprodulog.com
- Pappen Developer-flik dogfoodas via denna fil

---
id: images-as-roles-architecture
status: todo
priority: P1
tags: [architecture, ux, images, content-tab, refactor]
created: 2026-05-29
updated: 2026-05-29
---
## Roller som förstaklass-kolumner (enhetlig image-modell, dödar dual-Images-konfusion)
Carl: nuvarande dual-mekanism (data-kolumn med URL + library-pseudo-kolumn) är en split-brain som skapar friction. Enhetlig modell: roller är förstaklass-kolumner under Content > Columns, källan (URL i cell, library-roll-tag, uppladdning) är agnostisk. Två varianter diskuterade — A) auto-derivera kolumn-checkboxes från biblioteks-roller, B) user-defined image-kolumner med per-kolumn role-picker. Förslag: A som default + B som escape-hatch.

Konkret jobb:
- useImageLookup returnerar images per roll, inte per SKU
- ColumnFilter listar library-roller som toggleable kolumner (ersätter Images-pseudo-rad + Show role-dropdown)
- Preview {Cards, Table, Editorial, Grid} läser image-källa per roll-kolumn
- Migrera befintliga data-image-kolumner till implicit role: main (bakåtkompatibelt)
- Cards-templates deklarerar primär roll (default main); andra layouts kan visa flera roll-kolumner

Löser samtidigt: images-pseudo-column-clarity (P1), image-source-conflict-hint (P3). Möjliggör: featured-2up-layout (P3) och multi-role rendering naturligt.

Scope: ~6-10 tim isolerat. Måste testas brett (alla 4 layouts + alla 3 demo-brands + Carls riktiga konto).

Påverkar: /Users/calpa/Developer/Produlog/src/hooks/useImageLookup.js, /Users/calpa/Developer/Produlog/src/components/catalog/ColumnFilter.jsx, /Users/calpa/Developer/Produlog/src/components/catalog/Preview*.jsx, /Users/calpa/Developer/Produlog/src/components/catalog/CatalogSidebar.jsx.

---
id: featured-2up-layout
status: todo
priority: P3
tags: [feature, template, editorial, images]
created: 2026-05-29
updated: 2026-05-29
---
## Featured 2-up template (main + lifestyle + text per produkt)
Ny katalog-template enligt Carls spec: 2 produkter per sida med horisontell brytning i mitten av sidan. Varje produkt får en större main-bild parat med text + en mindre lifestyle/detail-bild. Editorial magazine-känsla. Bryter Cards-layoutens "one hero per card"-regel meningsfullt eftersom layouten är glesare (2 produkter istället för 3-6). Implementation: ny PreviewFeatured.jsx (mönster från PreviewCards/Editorial), entry i catalogTemplates.js, ev. nya documentStyles för att styra layout-split + image-size-ratios mellan main och secondary. Stor scope (~3-4 tim isolerat) men öppnar för mer bild-rik storytelling i kataloger.

---
id: image-source-conflict-hint
status: todo
priority: P3
tags: [ux, polish, content-tab]
created: 2026-05-28
updated: 2026-05-28
---
## Hint när både data-Image-kolumn + Images-lookup är aktiva
När användaren har BÅDE en image-data-kolumn (URL-värde i cellen) OCH ett aktivt image-library-folder visa en liten info-rad: "URL-cellen används först, library som fallback." Hjälper användare förstå prioritet utan att läsa kod. Påverkar /Users/calpa/Developer/Produlog/src/components/catalog/ColumnFilter.jsx (visuell hint nära Images-sub-sektionen). ~20 min.

---
id: images-pseudo-column-clarity
status: todo
priority: P1
tags: [ux, polish, content-tab]
created: 2026-05-28
updated: 2026-05-29
---
## Tydligare Images-pseudokolumn (checkbox + label)
Den lila Images-raden i ColumnFilter går inte att avaktivera via checkbox — användaren måste hitta folder-checkboxes som scrollar nedanför. Fix: ge raden äkta checkbox som när den unchecks rensar productImageType + categoryImageType (uncheckar alla folders). Plus tydligare label "Images library (from folders below)" så distinktionen mot data-kolumnen Image blir klar. Påverkar /Users/calpa/Developer/Produlog/src/components/catalog/ColumnFilter.jsx. ~30 min.

---
id: image-role-selector
status: done
priority: P2
tags: [feature, ux, images, content-tab]
branch: feat/image-role-selector
pr: bb39bf7
created: 2026-05-28
updated: 2026-05-28
---
## Roll-väljare för catalog-bilder (main/packshot/lifestyle)
useImageLookup är hårdkodad att alltid prio:a role: main. Lägg till en dropdown i Content-tab → Columns → Images-sektionen: "Visa bilder med roll: [main ▾]" med valbara roller från användarens taggar (main/packshot/lifestyle + custom roles). useImageLookup tar in vald roll som arg och prio:ar den; fortsätter med any-role-fallback. Möjliggör ren packshot- eller miljöbild-katalog. Påverkar /Users/calpa/Developer/Produlog/src/hooks/useImageLookup.js + /Users/calpa/Developer/Produlog/src/components/catalog/ColumnFilter.jsx + ev. documentStyles-fält catalogImageRole. ~1 tim.

---
id: brand-colors-kit-merge
status: done
priority: P3
tags: [ux, cleanup, design-tab]
branch: refactor/brand-colors-kit-merge
pr: 1adc94d
created: 2026-05-28
updated: 2026-05-28
---
## Slå ihop Brand colors + Brand Kit till en sektion
Design-tab i CatalogSidebar har TVÅ sektioner som båda visar samma 4 brand-swatches (Ink/Paper/Accent/Muted): "Brand colors" överst (read+edit) och "Brand Kit" längst ner (save preset + Apply to catalog + Save current). Page Size + Typography + Page Elements ligger MELLAN dem → användaren scrollar förbi orelaterade panels för att hitta save-funktionen. Konsolidera: Brand colors-sektionen behåller swatches, save/apply-presets flyttas in som sub-controls (kollapsbar eller liten meny). Halverar antal sektioner i Design-tab + binder ihop konceptuellt relaterade kontroller.

---
id: pagerail-merge
status: done
priority: P1
tags: [bugfix, merge-pending]
branch: fix/pagerail-mirror-data-pages
created: 2026-05-28
updated: 2026-05-28
---
## Avgör PageRail-bugg merge
PageRail visade 1 sida när canvas renderade 7 (60 produkter → 7 kortsidor). Fix på branch fix/pagerail-mirror-data-pages (commit b781657) verifierad på :5176: rail visar 7 data pages, click "2/7" → "Page 5 of 11", inga console errors. **Drag-refactor (entry/posOf-based) är inte interaktivt re-testad** — behöver det innan merge. Merge → main = CF prod-deploy.

---
id: cat-rename-merge
status: done
priority: P1
tags: [refactor, merge-pending]
branch: feat/category-subcategory-rename
pr: f4ae2b5
created: 2026-05-28
updated: 2026-05-28
---
## Merga Category/Subcategory rename
"Category 1/2" → "Category"/"Subcategory" i /Users/calpa/Developer/Produlog/src/data/sampleData.js (commit f4ae2b5, pushed, ej mergad). Prod-data **redan migrerad** via Supabase-direct → kod och data är ur synk tills branch mergas. Trivial rebase, ren sampleData.js-edit. Carls localStorage table-cache fortsätter visa gamla namn tills cache rensas eller en save pushar igenom — inte branch-blocker.

---
id: toolbar-tooltip-overflow
status: done
priority: P2
tags: [bugfix, ui, polish]
branch: fix/toolbar-tooltips
pr: 31453bb
created: 2026-05-28
updated: 2026-05-28
---
## Katalog-toolbar tooltips renderar ovanför viewport
Hover-tooltips på katalog-sidans översta meny (PRESENT, EXPORT m.fl.) positioneras ovanför knappen och hamnar utanför viewport eftersom toolbaren sitter mot skärmtoppen — användaren ser aldrig hjälptexten. Fix: flytta tooltips till placement="bottom" (eller smart auto-flip via Floating UI om vi använder det). Gäller alla top-bar knappar; sannolikt en delad Tooltip-komponent i /Users/calpa/Developer/Produlog/src/components/.

---
id: team-invite-ui
status: todo
priority: P4
tags: [growth, team, paid-readiness]
created: 2026-05-28
updated: 2026-05-28
---
## Team invite UI + role-gating
Full SQL-schema finns i /Users/calpa/Developer/Produlog/src/data/teamSchema.sql (teams, team_members, team_invitations med RLS), men noll invite-UI / role-gating; appen läser bara teams. Unlock för team-tier pricing.

---
id: column-title-override
status: done
priority: P4
tags: [feature, catalog, polish]
branch: feat/column-title-override
pr: 5bc661e
created: 2026-05-28
updated: 2026-05-28
---
## Column title override i catalog
Låt användaren override hur en kolumn-titel visas i katalogen utan att röra raw-table-namnet. Ny documentStyles.columnTitleOverrides: { [index]: string } + inline-editable column name i ColumnFilter sidebar. Rendering-branch i alla 4 Preview-filer läser override först, fallback header.name. Frustration: "Bild-URL (Huvudbild)" hamnar som ful katalog-rubrik även när underliggande kolumn måste behålla det namnet för tydlighet.

---
id: product-form-wizard
status: todo
priority: P4
tags: [feature, vanessa, growth]
created: 2026-05-28
updated: 2026-05-28
---
## Product Form Wizard
Steg-för-steg guidad produkt-inmatning för icke-tekniska användare (Vanessa-persona). Som att lägga till Instagram-story — ett fält i taget istället för table-rad. Sänker tröskeln för cold-start. Stor scope (1-2 dagar) men hög cold-start-konverterings-potential.
