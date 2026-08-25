# Omslags- och mallmodellen — hur design-handoffen möter vårt objektkontrakt

**Status:** beslutsunderlag, mätt 2026-08-26. Grind 4 (smaken) är Calles och är inte tagen här.
**Källa:** `~/PA/Documents/Projekt/Produlog/Design/2026/08/25/Produlog.zip` → `handoff/cover-templates/`.
**Frågan som skulle besvaras före kod:** är en komposition en FÖRINSTÄLLNING av befintliga
objekt, eller behövs ett nytt objektslag?

## Svaret: båda — och gränsen är mätbar, inte en smakfråga

Jag räknade objekten i `templates.json` i stället för att läsa handoffens formuleringar.

| Familj | Kompositioner | Vad de faktiskt innehåller | Slutsats |
|---|---|---|---|
| **type** | monument, whisper, spine, index | `objects: { sharp: [], soft: [] }` — **noll** konstobjekt | Ren förinställning |
| **photo** | fullbleed, panel, split | Exakt **en** solid `<rect>` i `paper`-sloten (+ `rx` i mjuk variant) | Förinställning |
| **material** | bar, field, wash, blob | `<mask>`-toningar, `feTurbulence`-korn, `feGaussianBlur`, stegade `<g><circle>`-grupper | **Nytt objektslag** |

Sju av elva kompositioner kräver alltså ingen ny primitiv alls. De fyra typografi-ledda är
rena typblock — och vi har redan eyebrow, namn, avdelare och kolofon som flyttbara
cover-objekt med per-objekt-overrides. De tre fotoledda är en rektangel med en fyllning och
en hörnradie, vilket dagens fria `shape` redan är.

De fyra material-kompositionerna går däremot **inte** att uttrycka. Dagens `shape` är en
CSS-`div` (`background`, `border`, `borderRadius`, cirkel via `50 %`) — den kan inte bära en
luminansmask, en turbulensfilter eller en stegad cirkelgrupp. Här är utvidgningen befogad,
och bara här.

> Utvidgningen ska därför vara SMAL: ett objektslag som bär SVG-markup i sidans mm-rymd,
> inte en generell ritmotor.

## Men formen är inte det som blockerar. Färgbindningen är.

Det här är den viktigare mätningen, och den ändrar ordningen på arbetet.

Varje färg på ett cover-objekt i dag är en **literal hex**, skriven vid appliceringstillfället.
Handoffens objekt refererar i stället en **slot**: `fill='var(--accent)'`, upplöst vid rendering.
Hela propageringsmodellen — omslaget leder, inre sidor följer — vilar på den skillnaden.

Utan slots:
- ett palettbyte kan inte färga om en komposition,
- "URL → hela katalogen" har ingenting att propagera,
- `themeExport` har inget att exportera.

**Ordningen är alltså slots före former.** Ett `slot`-fält på befintliga objekt
(`paper` · `text` · `heading` · `accent`) som löses upp vid rendering är den minsta ändring
som låser upp allt annat, och den är additiv: ett objekt utan slot behåller sin literala färg
för alltid.

Underlaget finns redan. `src/lib/paletteMapping.js` (`mapPaletteToTemplate`) mappar en
varumärkespalett till dukens, accentens och textens roller med `decisions[]` — precis den
agent-läsbara formen slot-lagret behöver. De fyra slotsarna faller ut ur den:

| Handoffens slot | Vårt fält i dag | Deklarerat i `defaultDocumentStyles`? |
|---|---|---|
| `paper` | `documentStyles.catalogBgColor` | ja (`#ffffff`) |
| `text` | `documentStyles.cellColor` | ja (`#000000`) |
| `heading` | `documentStyles.headerColor` | ja (`#374151`) |
| `accent` | `documentStyles.accentColor` | **nej** |

Fjärde raden är värd att stanna vid: `accentColor` SKRIVS av palettmotorn
(`paletteMapping.js:163`) och LÄSES på flera ställen (t.ex. `templatePreview.jsx`, avdelare),
men den finns inte i `defaultDocumentStyles`. Accenten — den enda slot som bär varumärket —
är alltså den enda som inte är deklarerad. Den ska deklareras i samma skiva som slot-lagret,
annars ärver varje ny katalog `undefined` för precis den färg hela propageringen hänger på.

## URL-kontraktet var halvbyggt — den halvan är nu på plats

`capture-site`s DOM-probe returnerade redan exakt de fyra slot-färgerna. Den returnerade
**ingen** av de sex formsignalerna som karaktärs-, intensitets- och matchningsformlerna läser.

Det åtgärdades 2026-08-26 (`ffc27dd`): proben mäter nu radie (median), skuggspridning,
bläckandel, bildandel över vikten, og:image och textvolym — och `src/lib/coverSignals.js`
implementerar handoffens tre formler med 20 enhetstester. Proben lämnar bara råtal; all
viktning som kan vara fel bor där ett test når den.

## Vad jag INTE bygger, och varför

- **Ingen artwork.** Grind 4 är Calles. Kompositionernas SVG är färdig data i `templates.json`
  och ska lyftas som den är — inte omtolkas av mig.
- **Ingen automatisk propagering.** Handoffen ställer själv frågan om ett mallbyte ska
  restylea 14 sidor destruktivt eller visa en diff först. Skyddsräcke 1 svarar: visa diffen.
- **Ingen ny renderare.** Kompositionerna monteras i `PageElementsOverlay`/cover-objekten,
  aldrig i ett parallellt lager.

## Två saker handoffen tar upp som redan är avgjorda här

1. **"Verifiera att PDF-renderaren klarar masker."** Den gör det. Vår PDF-väg är Cloudflare
   Browser Rendering = headless Chrome, samma motor som editorn. Handoffens reservplan
   (per-instans-gradient-id:n) behövs inte.
2. **Men en reservation handoffen INTE nämner är verklig:** `defs` är dokumentnivå, och vår
   mätpass (pagineringen) måste rendera byte-identiskt med editorn. `defs` måste därför
   emitteras en gång per dokument, aldrig per sida — annars mäter vi en annan sida än vi
   ritar. Se `reference_measure_dont_derive`.

## Öppna frågor som är Calles, inte mina

1. Var bor tema-objektet — på katalogen eller som en varumärkestillgång som återanvänds
   mellan kataloger? (Handoffens egen fråga.)
2. Är karaktären `c` justerbar efter import (ett reglage i Varumärke) eller låst per import?
3. `og:image` till PHOTO-sloten automatiskt, eller fråga först? (Licensfrågan är verklig.)
4. Handoffens `OPEN-DECISIONS.md` säger "gate all PDF behind signup" (G.2). I dag får gäster
   exportera (`isPublicPath('/demo/*')` i `render-pdf.js`). Det är ett affärsbeslut, inte en bugg
   — men de två säger olika saker just nu.
