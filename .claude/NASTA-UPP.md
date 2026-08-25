# NÄSTA UPP — FABLE-PASS: funnel · PLG · omslagets formspråk (skriven 2026-08-25 kväll på Opus)

**Kör det här på Fable 5** (`/model`). Det är tre omdömesjobb som hänger ihop, inte
exekvering. När planen är klar: byt till Opus och exekvera. RADERA filen när passet
är gjort och besluten står i BACKLOG.md.

Calles ord: "allt rör sig mot agentiskt chattande eller voice — oavsett inputkälla ska
hanteringen vara flexibel, och användaren förstår inte våra tankar. Vi måste jobba
mycket hårdare på funnel och PLG, jag har mest fokuserat på funktionalitet. Nu måste
vi vara smarta och konvertera och skapa stickiness." Och: "fable för total funnel-
strategi".

## Underlag (allt mätt i dag, inte gissat)
- Genomlysning pass 1 mobil: 7 fixar, se session_2026-08-25e. Cowork pass 1: 9 fynd
  (`## Cowork-triage 2026-08-25` i BACKLOG.md), pass 2+3 ligger i Drive inbox/.
- Funnel-vokabulären finns (activation.js: KAISA_HERO.FLOW/BUILT/CTA/FALLBACK +
  ACTIVATION.*). Ingen tittar på siffrorna. PostHog-MCP finns.
- Intent-routern finns (classifyDrop → valkort → runIngestIntent) och nås nu från
  paste, Kaisa, Varumärke-knappen. Inte från röst, inte från landningssidan.
- DOM-proben ger färger+typsnitt+logga GRATIS (0 tokens) åt gäster. VLM (spacing,
  estetik) kräver konto.
- axelarigato (premium/headless): ingen plockbar hero-bild, bara og:image 1200×630.

## De tre frågorna Fable ska svara på
1. **Funnel:** var tappas besökaren mellan landning → smakprov → demo/signup → första
   import → första export? Vilka 3 brygg-steg saknas? Vad mäts inte? (Kort:
   `hero-url-live-taste` med IP-tak-frågan a/b/c som Calle ska besluta.)
2. **PLG som system:** register över förmågor + "Try this"-rutor + kontextuella
   hjälpare styrda av state + mätning. Och: ska det bli en `plg`-skill i
   .claude/skills/ som varje feature-kort passerar? (Kort: `plg-feature-discovery`.)
3. **Omslagets formspråk (spår B):** ett förgenererat konstbibliotek — kantigt/mjukt,
   blur, skiftande färger — parametriserat av bg/text/accent/heading + formkaraktär
   ur sajten. Bor i coverTreatments.js. Grind 4 = Calles smak. Spår A (plocka bild)
   bara som förhöjning. (Kort: `cover-from-url-identity`.)

## Calle-beslut som väntar (fråga, gissa inte)
- IP-tak på publika smakprovet: (a) sessionstak+hög IP-broms, (b) turnstile, (c)
  generös grindtext. Opus lutar åt a+c.
- `small-text-contrast-editorial-red`, `readiness-imgly-agpl-license`.

## Sedan (Opus)
Cowork allvarliga ×7 uppifrån, sedan `catalog-direct-manipulation` (P1).
