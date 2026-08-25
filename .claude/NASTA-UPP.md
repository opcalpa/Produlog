# NÄSTA UPP — (1) prod-buggen i fältdraget, (2) DESIGN-HANDOFF → dynamiska mallmodeller

Skriven 2026-08-25 sent, efter Fable-passet + Opus exekvering (se session_2026-08-25f).
RADERA filen när båda punkterna är gjorda.

## MODELLVAL (Calle frågade)
**Starta på Opus 4.8.** Punkt 1 är diagnos/exekvering — ingen omdömesflaskhals.
**Byt till Fable 5 vid punkt 2:s modellering** (när formen på mall-modellen ska bestämmas):
det är en arkitekturfråga med smak i, och den blir dyr att göra om. Exekveringen av den
färdiga modellen är Opus igen.

---

## 1. PROD-BUGG: fältdraget saknas på getprodulog.com (verifierat, oförklarat)

Byggt och verifierat LOKALT (dev :5003) 2026-08-25: hovra ett fält på ett kort → grepp
(⠿) → dra → alla kort byter ordning → Cmd+Z ångrar. Se `catalog-direct-manipulation`.

**I PROD (d12947f, live, CI 4/4 grönt) gör samma test INGENTING:**
- `el.style.position` är TOM på fälten (i dev: `relative` från `fieldDrag.fieldStyle`)
- inget grepp renderas vid hover, `document.querySelectorAll('span[draggable="true"]').length === 0`
- testet kördes på `/demo/catalog?fresh=11`, efter att layouten växlats till
  Visual + "Name: X" + täthet `normal` (cards-renderaren, 3 fält syntes korrekt)

**Hypoteser i fallande ordning:**
1. **CF-edge-cache serverar äldre `index-*.js`.** `version.json` uppdateras separat och
   först — den kan säga d12947f medan HTML/JS är gammal. KOLLA FÖRST:
   `document.querySelector('script[src*="index-"]').src` i prod och jämför hashen mot
   `dist/` efter `npm run build`. Minnet `reference_cf_deploy_hashes` + `/?fresh=N`.
2. **`onReorderField` når inte fram i prod-bygget** — men samma kod, så osannolikt.
3. Demons prod-state gör att en annan gren renderar (minimal-täthet, editorial).

🔑 Fallgrop jag redan gick i en gång i dag: `getComputedStyle` visade `position: relative`
från en CSS-regel och BEKRÄFTADE att allt var okej medan `el.style.position` var tom.
**Mät `el.style.*`, inte computed, för att avgöra om vår inline-stil applicerades.**

---

## 2. DESIGN-HANDOFF → dynamiska mallmodeller (Calles utvidgning)

**Zip (93 filer, 2,1 MB uppackat):**
/Users/calpa/PA/Documents/Projekt/Produlog/Design/2026/08/25/Produlog.zip

**Calles ord:** syftet "breddades nu faktiskt till att bli mer fullständiga Template-
modeller, som kan färgläggas, manipuleras etc över mer än vara front page. Och innehålla
data så att du vet hur vi ska göra dom dynamiska i editorn, justera noder, former,
position färg etc."

**Läs i den här ordningen INNAN du rör kod:**
1. `handoff/README.md`, `handoff/CLAUDE.md`, `handoff/OPEN-DECISIONS.md`
2. `handoff/cover-templates/templates.json` (16,6 kB) — **datamodellen**, kärnan i frågan
3. `handoff/cover-templates/Cover Art Library v2.html` + `Matcher Demo.html` + `README.md`
4. `handoff/surfaces/shapes.html` + `master-elements.html` + `template-detail.html`
   + `design-mode-interactive.html` — hur manipulationen är tänkt (noder, former, position)

**Frågan som ska besvaras FÖRE bygget:** hur mappas handoffens mall-modell mot vårt
befintliga objektkontrakt (`coverObjects.js`, `PageElementsOverlay`, `documentStyles`,
smart guides)? Beslutet från 25/8 gäller fortfarande som utgångspunkt: **en komposition =
förinställning av BEFINTLIGA objekt, inte ett nytt renderat lager** — men handoffen kan
motivera en utvidgning (former/noder som egen objekttyp `kind:'shape'`). Avgör med mätning
i koden, inte utifrån handoffens ord.

**Skyddsräcken som gäller oavsett:** additivt, aldrig destruktivt; bara publika
store-actions; manuellt läge = kurationsytan; agenter FÖRESLÅR, applicerar aldrig auto;
grind 4 (smak) = Calle innan något shippas.

**OBS:** handoffen innehåller filer med samma namn som befintlig kod
(`components/useGuestModal.js`, `usePersist.js`, `Inspector.jsx`) — det är en UPPDATERAD
version av Design-B-familjen. Skriv aldrig över repo-filer rakt av; jämför först.

---

## Öppet sedan tidigare
- `cover-from-url-identity` väntar på Claude Design runda 2 + Calles grind 4 — den här
  handoffen kan vara svaret; kolla om `templates.json` ersätter runda 2-prompten.
- `hero-url-live-taste` + `mobile-handoff-magic-link` stoppade på **prod-deploys som
  kräver Calles ok** (edge-funktion `ingest-store` limit-param; Supabase mejlmall +
  `handoff_drafts`-tabell). 🔑 PKCE-magic-link kräver SAMMA webbläsare → `verifyOtp
  ({token_hash})`.
- Cowork-allvarliga ×7 + två blockers (PDF renderar fel katalog, Ångra i TABLES).
- Städförslag som väntar på Calle: flytta `Design/` ut ur repot (9,4 MB, 254 spårade
  filer, inget i koden refererar den) och slå ihop `PA/Documents/Projects/career` in i
  `Work/` så `Projekt/` blir enda projektmappen.
