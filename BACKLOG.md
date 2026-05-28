# Produlog Backlog

Live backlog för Produlog. Läses och skrivs av pappens Developer-flik.
Format: se /Users/calpa/Developer/PA/BACKLOG_FORMAT.md

## Goals
- Produkten ska kännas "premium" nog att Vanessa-personan betalar utan tvekan
- Hela full-rebuild Direction B körs nu live i prod på getprodulog.com
- Pappen Developer-flik dogfoodas via denna fil

---
id: brand-colors-kit-merge
status: todo
priority: P3
tags: [ux, cleanup, design-tab]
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
priority: P3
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
