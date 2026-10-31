import { useState, useEffect, useRef } from 'react'
import useIsMobile from '../../hooks/useIsMobile'
import { useLang } from '../../i18n/useI18n'
import { trackActivation, KAISA_HERO } from '../../lib/activation'

/* =========================================================================
   Kaisa public hero — scripted, 0 AI, 0 backend, 0 tokens (Renaida model).
   Adapts Renofine's public chatbot pattern: the PUBLIC door calls no LLM.
   Pre-authored flows, pure frontend — nothing to abuse (no prompt-injection,
   no runaway bill), always on-brand, seconds-fast. The wow is not the chat
   but that Kaisa BUILDS a visible artifact in ~5s. The real LLM (incl.
   brand-ingest) stays BEHIND login where we measure/limit.

   FUNNEL: scripted public wow → sign up → the REAL brand-ingest delivers
   inside the app. This teaser's payoff is the logged-in ingest.

   Copy lives in the FLOWS/COPY data below so it stays localizable later; the
   surrounding LandingPage is English-only today, so this matches it.
   BUTTONS ONLY (Calle 2026-08-23): no free-text input on the public page — a
   scripted demo pretending to take prompts under-delivers. Every run is a
   curated chip; replays rotate through the pre-baked palettes so a second
   click on the same chip delivers a visibly different brand.
   Design tokens + accent are inherited from produlog-system.css; accent is on
   the CTA only (Renaida rule).
   ========================================================================= */

// Pre-baked brand palettes for the chips. No fetch happens — each run is
// scripted against one of these so the preview feels live while staying
// honest (it's a scripted preview; the real read is inside). Products +
// images come straight from the demo-brand seeds (/public/demo-assets), so
// the hero delivers the SAME premium catalogs the full demo opens with.
const A = (brand, file) => `/demo-assets/${brand}/${file}.jpg`
const PALETTES = {
  linen: {
    key: 'linen', vibe: 'warm · editorial · linen', paper: '#f3eee4', ink: '#1a1a1a', accent: '#c47a4a', sub: '#7a6a58',
    name: 'Maja Linen Studio', domain: 'maja-linen.com', cover: A('maja', 'cover'),
    row: { sku: 'ML-101', cat: 'Bedroom' },
    products: [
      { name: 'Lina Bedlinen Set', price: '€189', img: A('maja', 'ml-101') },
      { name: 'Astrid Tablecloth', price: '€129', img: A('maja', 'ml-102') },
      { name: 'Hanna Apron', price: '€59', img: A('maja', 'ml-103') },
      { name: 'Saga Tea Towel', price: '€24', img: A('maja', 'ml-104') },
      { name: 'Ebba Throw', price: '€149', img: A('maja', 'ml-105') },
      { name: 'Kerstin Curtain', price: '€229', img: A('maja', 'ml-106') },
    ],
  },
  brass: {
    key: 'brass', vibe: 'dark · architectural · brass', paper: '#ece9e3', ink: '#141416', accent: '#b78a3d', sub: '#4a4a4a',
    name: 'Nordbrenn Lighting', domain: 'nordbrenn.no', cover: A('nordbrenn', 'cover'),
    row: { sku: 'NB-201', cat: 'Pendants' },
    products: [
      { name: 'Brenn Pendant 40', price: '2 490 kr', img: A('nordbrenn', 'nb-201') },
      { name: 'Fjord Floor Lamp', price: '3 290 kr', img: A('nordbrenn', 'nb-202') },
      { name: 'Glöd Table Lamp', price: '1 490 kr', img: A('nordbrenn', 'nb-203') },
      { name: 'Skog Wall Sconce', price: '1 190 kr', img: A('nordbrenn', 'nb-204') },
      { name: 'Måne Pendant Cluster', price: '4 890 kr', img: A('nordbrenn', 'nb-205') },
      { name: 'Lykta Portable Lamp', price: '990 kr', img: A('nordbrenn', 'nb-206') },
    ],
  },
  clay: {
    key: 'clay', vibe: 'soft · matte · ceramic', paper: '#efe9df', ink: '#211d1a', accent: '#9c6b4a', sub: '#6b6258',
    name: 'Studio Argile', domain: 'studio-argile.fr', cover: A('argile', 'cover'),
    row: { sku: 'AR-301', cat: 'Vases' },
    products: [
      { name: 'Galet Vase', price: '€89', img: A('argile', 'ar-301') },
      { name: 'Sable Serving Bowl', price: '€69', img: A('argile', 'ar-302') },
      { name: 'Lune Dinner Plate', price: '€32', img: A('argile', 'ar-303') },
      { name: 'Brume Mug', price: '€24', img: A('argile', 'ar-304') },
      { name: 'Argile Carafe', price: '€74', img: A('argile', 'ar-305') },
      { name: 'Pierre Side Plate', price: '€26', img: A('argile', 'ar-306') },
    ],
  },
}

// Rotation order for successive runs — first click always lands on linen
// (the warmest, most on-brand look), replays walk the wheel.
const PALETTE_ORDER = [PALETTES.linen, PALETTES.brass, PALETTES.clay]

// All visitor-facing copy lives here, bilingual. useLang() (the same store the
// whole app uses — it auto-detects `sv` browsers AND honours a stored choice)
// picks the variant, so a Swedish visitor gets a Swedish hero while the
// free-text router still accepts EN+SV keywords. Aesthetic descriptors
// (palette.vibe) stay in English on purpose — premium fashion vocabulary reads
// that way in both markets.
const COPY = {
  en: {
    greeting: "Hi, I'm Kaisa. Give me your shop URL, a vibe or a messy spreadsheet, and I'll build a page in seconds. Try one:",
    chips: [
      { id: 'look', label: 'Paste your shop URL', hint: 'products + fonts, colors, logo' },
      { id: 'vibe', label: 'Describe a vibe', hint: 'warm · editorial · linen' },
      { id: 'sheet', label: 'Messy spreadsheet', hint: 'a raw CSV row' },
      { id: 'langs', label: 'Every language', hint: 'one catalog, many markets' },
    ],
    chipTrigger: {
      sheet: 'Turn a messy spreadsheet into a card',
      langs: 'One catalog, every language',
    },
    lookTrigger: (dom) => `Read my look · ${dom}`,
    flows: {
      look: (p, label) => ({
        beats: [
          { text: `Reading ${label.replace(/^.*?· /, '')}…`, typing: 900 },
          { text: `Got it, I'm seeing ${p.vibe}. Let me restyle a catalog page in that.`, typing: 800, pause: 400 },
        ],
        buildMs: 1100, artifact: 'catalog',
        done: 'Here it is: your products, your prices, your brand.',
        // Den starkaste inbjudan är att PRÖVA med sin egen butik, utan konto —
        // inte att registrera sig först. Därför 'tryShop' → /demo/onboarding
        // där URL-fältet redan väntar. Övriga flöden behåller signup.
        cta: 'Try it on your shop →', ctaAction: 'tryShop',
      }),
      vibe: (p) => ({
        beats: [
          { text: `${p.vibe}. Nice, setting the mood.`, typing: 750 },
          { text: 'Building a cover…', typing: 700, pause: 300 },
        ],
        buildMs: 1000, artifact: 'cover',
        done: 'A cover, on the vibe. Every page can follow it.',
        cta: 'Start free →',
      }),
      sheet: () => ({
        beats: [
          { text: "Here's a raw row straight from a spreadsheet, with no images and no styling.", typing: 800 },
          { text: 'Watch.', typing: 650, pause: 300 },
        ],
        buildMs: 1000, artifact: 'beforeafter',
        done: 'Same data. A finished product card. Multiply that by your whole list.',
        cta: 'Start free →',
      }),
      langs: () => ({
        beats: [
          { text: 'One catalog, every market. Translations live as real columns, so nothing needs a new layout.', typing: 850 },
          { text: 'Flipping languages…', typing: 700, pause: 300 },
        ],
        buildMs: 900, artifact: 'langs',
        done: 'EN, SV, FR from one source. Wholesale linesheets work the same way.',
        cta: 'Start free →',
      }),
    },
    status: { preview: 'scripted preview', building: 'building…', done: 'done ✓' },
    stageIdle1: 'Kaisa builds it here',
    stageIdle2: 'pick one on the left →',
    stageIdle2Mobile: 'pick one below ↓',
    stageBuilding: 'building your page…',
    footerNote: "scripted preview · the real Kaisa reads your own brand once you're in",
    openDemo: 'try the demo →',
    // Pekade på "hela demot" — vilket besökaren läste som fler färdiga
    // exempel. Det hon inte kunde veta är att demot numera LEDER med hennes
    // egen adress. Länken namnger därför förmågan, inte destinationen.
    orOpenDemo: 'or try the demo →',
    tryAnother: 'try another: the same button gives a new brand',
    before: 'before · raw row', after: 'after · styled card',
    langsFoot: 'one source · every market',
    collection: 'The collection', pieces: (n) => `${n} pieces`,
    viewCards: 'Cards', viewTable: 'Table',
  },
  sv: {
    greeting: 'Hej, jag är Kaisa. Ge mig din butiks-adress, en känsla eller ett stökigt kalkylark, så bygger jag en sida på några sekunder. Testa en:',
    chips: [
      { id: 'look', label: 'Klistra in din butiks-adress', hint: 'produkter + typsnitt, färger, logotyp' },
      { id: 'vibe', label: 'Beskriv en känsla', hint: 'varm · redaktionell · linne' },
      { id: 'sheet', label: 'Stökigt kalkylark', hint: 'en rå CSV-rad' },
      { id: 'langs', label: 'Alla språk', hint: 'en katalog, många marknader' },
    ],
    chipTrigger: {
      sheet: 'Gör ett stökigt kalkylark till ett kort',
      langs: 'En katalog, alla språk',
    },
    lookTrigger: (dom) => `Läs min look · ${dom}`,
    flows: {
      look: (p, label) => ({
        beats: [
          { text: `Läser ${label.replace(/^.*?· /, '')}…`, typing: 900 },
          { text: `Klart, jag ser ${p.vibe}. Låt mig stajla om en katalogsida i den stilen.`, typing: 800, pause: 400 },
        ],
        buildMs: 1100, artifact: 'catalog',
        done: 'Här är den: dina produkter, dina priser, ditt varumärke.',
        cta: 'Prova med din butik →', ctaAction: 'tryShop',
      }),
      vibe: (p) => ({
        beats: [
          { text: `${p.vibe}. Snyggt, sätter stämningen.`, typing: 750 },
          { text: 'Bygger ett omslag…', typing: 700, pause: 300 },
        ],
        buildMs: 1000, artifact: 'cover',
        done: 'Ett omslag, på känslan. Varje sida kan följa det.',
        cta: 'Kom igång gratis →',
      }),
      sheet: () => ({
        beats: [
          { text: 'Här är en rå rad rakt ur ett kalkylark, utan bilder och utan styling.', typing: 800 },
          { text: 'Kolla här.', typing: 650, pause: 300 },
        ],
        buildMs: 1000, artifact: 'beforeafter',
        done: 'Samma data. Ett färdigt produktkort. Multiplicera med hela din lista.',
        cta: 'Kom igång gratis →',
      }),
      langs: () => ({
        beats: [
          { text: 'En katalog, alla marknader. Översättningar ligger som riktiga kolumner, så inget behöver göras om.', typing: 850 },
          { text: 'Växlar språk…', typing: 700, pause: 300 },
        ],
        buildMs: 900, artifact: 'langs',
        done: 'EN, SV, FR ur en källa. Grossist-linesheets funkar likadant.',
        cta: 'Kom igång gratis →',
      }),
    },
    status: { preview: 'scriptad förhandsvisning', building: 'bygger…', done: 'klar ✓' },
    stageIdle1: 'Kaisa bygger den här',
    stageIdle2: 'välj en till vänster →',
    stageIdle2Mobile: 'välj en nedanför ↓',
    stageBuilding: 'bygger din sida…',
    footerNote: 'scriptad förhandsvisning · riktiga Kaisa läser ditt eget varumärke när du är inne',
    openDemo: 'prova demon →',
    orOpenDemo: 'eller prova demon →',
    tryAnother: 'testa fler: samma knapp ger ett nytt varumärke',
    before: 'före · rå rad', after: 'efter · stajlat kort',
    langsFoot: 'en källa · varje marknad',
    collection: 'Kollektionen', pieces: (n) => `${n} delar`,
    viewCards: 'Kort', viewTable: 'Tabell',
  },
}

/* ------------------------------------------------------------------ atoms */

// Real product photo from the demo-brand assets — the artifacts render the
// SAME premium images the full demo opens with (Calle 2026-08-23: placeholder
// swatches under-sold what a Produlog catalog actually looks like).
function ProductImg({ src, ratio = '3 / 4', style }) {
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      style={{ aspectRatio: ratio, width: '100%', objectFit: 'cover', display: 'block', ...style }}
    />
  )
}

function TypingDots() {
  return (
    <span className="pl-mono" style={{ display: 'inline-flex', gap: 4, alignItems: 'center', padding: '2px 2px' }} aria-label="Kaisa is typing">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          style={{
            width: 5, height: 5, borderRadius: '50%', background: 'var(--fg-3)',
            animation: 'pl-blink 1.2s infinite',
            animationDelay: `${i * 0.18}s`,
          }}
        />
      ))}
    </span>
  )
}

/* -------------------------------------------------------------- artifacts */

function ArtifactCover({ p, lang = 'en' }) {
  const c = COPY[lang] || COPY.en
  return (
    <div className="pl-paper" style={{ width: '100%', maxWidth: 240, margin: '0 auto', aspectRatio: '3 / 4', background: p.paper, color: p.ink, position: 'relative', overflow: 'hidden', boxShadow: '0 20px 50px -14px rgba(0,0,0,0.55)' }}>
      <div className="pl-mono pl-caps" style={{ position: 'absolute', top: 16, left: 18, right: 18, display: 'flex', justifyContent: 'space-between', fontSize: 7, color: p.sub, letterSpacing: '0.18em' }}>
        <span>{p.name}</span>
        <span>AW26</span>
      </div>
      {/* Image stops well above the title block — big, but with clear air
          between photo and "The collection" (Calle 2026-08-23). */}
      <div style={{ position: 'absolute', inset: '34px 18px 96px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <ProductImg src={p.cover} ratio="1 / 1.15" style={{ height: '100%' }} />
      </div>
      <div style={{ position: 'absolute', bottom: 18, left: 18, right: 18 }}>
        <div style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontSize: 24, letterSpacing: '-0.02em', lineHeight: 0.95 }}>{c.collection}</div>
        <div className="pl-mono pl-caps" style={{ fontSize: 7, color: p.sub, marginTop: 8, letterSpacing: '0.18em' }}>{p.vibe}</div>
      </div>
    </div>
  )
}

function ArtifactCatalog({ p, lang = 'en' }) {
  const c = COPY[lang] || COPY.en
  const products = p.products
  // Cards ↔ Table flip — the modeless-layout muscle is central to Produlog,
  // so the delivered artifact demos it: same data, two presentations
  // (Calle 2026-08-23). Mirrors the language tags on the langs artifact.
  const [view, setView] = useState('cards')
  const hairline = `1px solid ${p.sub}55`
  return (
    <div style={{ width: '100%', maxWidth: 280, margin: '0 auto' }}>
      <div className="pl-mono pl-caps" style={{ display: 'flex', gap: 6, justifyContent: 'center', marginBottom: 10, fontSize: 8 }}>
        {[['cards', c.viewCards], ['table', c.viewTable]].map(([id, label]) => (
          <button
            key={id}
            onClick={() => setView(id)}
            style={{ padding: '3px 9px', cursor: 'pointer', background: 'transparent', border: '1px solid ' + (view === id ? p.accent : 'var(--rule-2)'), color: view === id ? p.accent : 'var(--fg-4)', transition: 'all 0.2s', letterSpacing: '0.1em', textTransform: 'uppercase' }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="pl-paper" style={{ aspectRatio: '210 / 250', background: p.paper, color: p.ink, position: 'relative', overflow: 'hidden', fontFamily: 'Inter Tight, sans-serif', boxShadow: '0 20px 50px -14px rgba(0,0,0,0.55)' }}>
        <div className="pl-mono pl-caps" style={{ position: 'absolute', top: 14, left: 18, right: 18, display: 'flex', justifyContent: 'space-between', fontSize: 7, color: p.sub, opacity: 0.8, letterSpacing: '0.15em' }}>
          <span>{p.name}</span>
          <span>Issue 04</span>
        </div>
        <div style={{ padding: '40px 18px 20px', height: '100%', display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 10 }}>
            <div style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontSize: 17, letterSpacing: '-0.02em' }}>{c.collection}</div>
            <div className="pl-mono pl-caps" style={{ fontSize: 6, color: p.sub }}>{c.pieces(6)}</div>
          </div>
          {view === 'cards' ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, flex: 1 }}>
              {products.map((prod, i) => (
                // Staggered entrance — the page visibly "fills in" product by
                // product, which is the delivery wow of the scripted build.
                <div key={i} style={{ minWidth: 0, animation: 'pl-fade-up 0.4s ease-out both', animationDelay: `${120 + i * 90}ms` }}>
                  <ProductImg src={prod.img} />
                  <div style={{ fontFamily: 'Fraunces, serif', fontSize: 8, marginTop: 3, lineHeight: 1.15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{prod.name}</div>
                  <div className="pl-mono" style={{ fontSize: 6, color: p.accent, marginTop: 1 }}>{prod.price}</div>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
              <div className="pl-mono pl-caps" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 6, color: p.sub, letterSpacing: '0.12em', paddingBottom: 4, borderBottom: `1px solid ${p.ink}` }}>
                <span>Product</span>
                <span>Price</span>
              </div>
              {products.map((prod, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '5px 0', borderBottom: hairline, animation: 'pl-fade-up 0.35s ease-out both', animationDelay: `${80 + i * 60}ms` }}>
                  <ProductImg src={prod.img} ratio="1 / 1" style={{ width: 16, flexShrink: 0 }} />
                  <span style={{ fontFamily: 'Fraunces, serif', fontSize: 8.5, flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{prod.name}</span>
                  <span className="pl-mono" style={{ fontSize: 6.5, color: p.accent, fontFeatureSettings: '"tnum"', whiteSpace: 'nowrap' }}>{prod.price}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="pl-mono" style={{ position: 'absolute', bottom: 10, left: 0, right: 0, textAlign: 'center', fontSize: 6, color: p.sub, opacity: 0.7, letterSpacing: '0.18em' }}>06</div>
      </div>
    </div>
  )
}

function ArtifactBeforeAfter({ p, lang = 'en' }) {
  // Vertical stack (before → down-arrow → after). The artifact stage is a
  // narrow portrait column, so side-by-side clips the styled card; stacking
  // fits and reads as a clean transformation.
  const c = COPY[lang] || COPY.en
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, width: '100%', maxWidth: 210, margin: '0 auto' }}>
      <div style={{ width: '100%' }}>
        <div className="pl-mono pl-caps" style={{ fontSize: 8, color: 'var(--fg-4)', marginBottom: 5 }}>{c.before}</div>
        <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-3)', background: 'var(--bg)', border: '1px solid var(--rule)', padding: '9px 10px', lineHeight: 1.5, overflowX: 'auto', whiteSpace: 'nowrap' }}>
          {p.row.sku},<span style={{ color: 'var(--fg-2)' }}>{p.products[0].name}</span>,{p.row.cat},,,<span style={{ color: 'var(--fg-2)' }}>{p.products[0].price}</span>
        </div>
      </div>
      <div className="pl-mono" style={{ color: 'var(--accent)', textAlign: 'center', fontSize: 16, lineHeight: 1, animation: 'pl-fade-up 0.35s ease-out both', animationDelay: '250ms' }}>↓</div>
      <div style={{ width: '100%', animation: 'pl-fade-up 0.45s ease-out both', animationDelay: '450ms' }}>
        <div className="pl-mono pl-caps" style={{ fontSize: 8, color: 'var(--fg-4)', marginBottom: 5 }}>{c.after}</div>
        <div className="pl-paper" style={{ background: p.paper, color: p.ink, padding: 12, boxShadow: '0 16px 40px -12px rgba(0,0,0,0.5)', maxWidth: 150, margin: '0 auto' }}>
          <ProductImg src={p.products[0].img} />
          <div style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontSize: 15, letterSpacing: '-0.02em', marginTop: 8, lineHeight: 1 }}>{p.products[0].name}</div>
          <div className="pl-mono pl-caps" style={{ fontSize: 6.5, color: p.sub, marginTop: 5, letterSpacing: '0.15em' }}>{p.row.cat}</div>
          <div style={{ fontFamily: 'Fraunces, serif', fontSize: 15, color: p.accent, marginTop: 6 }}>{p.products[0].price}</div>
        </div>
      </div>
    </div>
  )
}

function ArtifactLangs({ p, lang = 'en' }) {
  const c = COPY[lang] || COPY.en
  const variants = [
    { tag: 'EN', title: 'The Collection', line: 'Lina Bedlinen Set', cat: 'Bedroom' },
    { tag: 'SV', title: 'Kollektionen', line: 'Lina Sängkläder', cat: 'Sovrum' },
    { tag: 'FR', title: 'La Collection', line: 'Parure Lina', cat: 'Chambre' },
  ]
  const [idx, setIdx] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setIdx((i) => (i + 1) % variants.length), 1500)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const v = variants[idx]
  return (
    <div style={{ width: '100%', maxWidth: 250, margin: '0 auto' }}>
      <div className="pl-mono pl-caps" style={{ display: 'flex', gap: 6, justifyContent: 'center', marginBottom: 10, fontSize: 8 }}>
        {variants.map((x, i) => (
          <span key={x.tag} style={{ padding: '3px 7px', border: '1px solid ' + (i === idx ? p.accent : 'var(--rule-2)'), color: i === idx ? p.accent : 'var(--fg-4)', transition: 'all 0.2s' }}>{x.tag}</span>
        ))}
      </div>
      <div className="pl-paper" style={{ background: p.paper, color: p.ink, aspectRatio: '3 / 3.4', position: 'relative', overflow: 'hidden', boxShadow: '0 20px 50px -14px rgba(0,0,0,0.55)', padding: 16 }}>
        <div className="pl-mono pl-caps" style={{ fontSize: 6.5, color: p.sub, letterSpacing: '0.15em', display: 'flex', justifyContent: 'space-between' }}><span>{p.name}</span><span>{v.tag}</span></div>
        <div style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontSize: 19, letterSpacing: '-0.02em', margin: '10px 0 12px' }}>{v.title}</div>
        <ProductImg src={PALETTES.linen.products[0].img} ratio="3 / 2" />
        <div style={{ fontFamily: 'Fraunces, serif', fontSize: 13, marginTop: 8 }}>{v.line}</div>
        <div className="pl-mono pl-caps" style={{ fontSize: 6.5, color: p.sub, marginTop: 3, letterSpacing: '0.15em' }}>{v.cat} · €189</div>
      </div>
      <div className="pl-mono pl-caps" style={{ textAlign: 'center', fontSize: 8, color: 'var(--fg-4)', marginTop: 8 }}>{c.langsFoot}</div>
    </div>
  )
}

/* --------------------------------------------------------- flow scripting */


// Build a flow object for a chip/text. `p` = resolved palette; `label` names
// what the user "said" so the transcript reads naturally; `lang` picks copy.
function buildFlow(id, p, label, lang = 'en') {
  const c = COPY[lang] || COPY.en
  const f = c.flows[id](p, label)
  return {
    id, palette: p, trigger: label,
    beats: f.beats, buildMs: f.buildMs, done: f.done, artifact: f.artifact,
    cta: { label: f.cta, action: f.ctaAction || 'signup' },
  }
}

/* --------------------------------------------------------------- widget */

// Props (alla valfria, så /embed/kaisa beter sig exakt som förut):
//  · lang        — låser språket. Landningssidan är engelsk och skickar "en";
//                  utan den fick en svensk besökare en svensk panel i en engelsk
//                  sida (kort `wow-landing-language-split`, väg A, 2026-10-31).
//  · autoRun     — kör första chipet själv när panelen syns, så besökaren ser en
//                  färdig sida i stället för "Kaisa builds it here". Räknas INTE
//                  i aktiveringstratten: den mäter vad besökaren gör, inte vi.
//  · promoteCta  — false ritar panelens knapp som textlänk. Landningssidans
//                  fält är sidans enda fyllda knapp (hero-url-door.spec.js).
export default function KaisaHero({ onDemo, onSignup, onTryShop, lang: langProp, autoRun = false, promoteCta = true }) {
  const isMobile = useIsMobile()
  const autoLang = useLang()
  const lang = langProp || autoLang
  const c = COPY[lang] || COPY.en
  const [messages, setMessages] = useState(() => [{ role: 'kaisa', text: (COPY[lang] || COPY.en).greeting }])
  const [typing, setTyping] = useState(false)
  const [artifact, setArtifact] = useState(null) // { kind, palette }
  const [cta, setCta] = useState(null)
  const [running, setRunning] = useState(false)
  const [status, setStatus] = useState('preview') // key into COPY[lang].status

  const runIdRef = useRef(0)
  const timers = useRef([])
  const threadRef = useRef(null)

  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = [] }
  const wait = (ms) => new Promise((res) => { const id = setTimeout(res, ms); timers.current.push(id) })

  useEffect(() => () => clearTimers(), [])
  useEffect(() => {
    if (threadRef.current) threadRef.current.scrollTop = threadRef.current.scrollHeight
  }, [messages, typing, artifact, cta])

  const activeFlowRef = useRef(null)

  async function runFlow(flow, via = 'chip') {
    const myRun = ++runIdRef.current
    const counted = via !== 'auto'
    clearTimers()
    activeFlowRef.current = flow.id
    if (counted) trackActivation(KAISA_HERO.FLOW, { flow: flow.id, via, palette: flow.palette?.key })
    setRunning(true)
    setArtifact(null)
    setCta(null)
    setStatus('building')
    setMessages((m) => [...m, { role: 'user', text: flow.trigger }])
    await wait(350)
    for (const beat of flow.beats) {
      if (myRun !== runIdRef.current) return
      setTyping(true)
      await wait(beat.typing ?? 700)
      if (myRun !== runIdRef.current) return
      setTyping(false)
      setMessages((m) => [...m, { role: 'kaisa', text: beat.text }])
      await wait(beat.pause ?? 450)
    }
    if (myRun !== runIdRef.current) return
    setTyping(true)
    await wait(flow.buildMs ?? 900)
    if (myRun !== runIdRef.current) return
    setTyping(false)
    setArtifact({ kind: flow.artifact, palette: flow.palette })
    setMessages((m) => [...m, { role: 'kaisa', text: flow.done }])
    setCta(flow.cta)
    setStatus('done')
    setRunning(false)
    if (counted) trackActivation(KAISA_HERO.BUILT, { flow: flow.id })
  }

  // Every run rotates the palette wheel, so replaying ANY chip delivers a
  // visibly different brand. The chip label reflects the palette it will use
  // where that reads naturally (look = its domain, vibe = its descriptors).
  const spinRef = useRef(0)

  function startChip(chipId, via = 'chip') {
    if (!(COPY[lang]?.flows[chipId] || COPY.en.flows[chipId])) return
    // langs stays pinned to linen — its artifact carries hand-written EN/SV/FR
    // product translations, so the content and the brand must match.
    const p = chipId === 'langs' ? PALETTES.linen : PALETTE_ORDER[spinRef.current++ % PALETTE_ORDER.length]
    const label =
      chipId === 'look' ? c.lookTrigger(p.domain)
      : chipId === 'vibe' ? p.vibe
      : c.chipTrigger[chipId]
    return runFlow(buildFlow(chipId, p, label, lang), via)
  }

  // Autokörningen startar när panelen faktiskt SYNS (på mobil ligger den på
  // andra skärmen), en gång, och aldrig om besökaren redan klickat ett chip.
  const rootRef = useRef(null)
  const autoRanRef = useRef(false)
  useEffect(() => {
    if (!autoRun || !rootRef.current || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting) || autoRanRef.current) return
      autoRanRef.current = true
      io.disconnect()
      if (runIdRef.current === 0) startChip('look', 'auto')
    }, { threshold: 0.35 })
    io.observe(rootRef.current)
    return () => io.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRun])

  const doCta = (action) => {
    trackActivation(KAISA_HERO.CTA, { flow: activeFlowRef.current || 'unknown', action })
    if (action === 'demo') return onDemo?.()
    // 'tryShop' landar i gäst-onboardingen med URL-fältet synligt. Faller
    // tillbaka på demon om värden inte skickat in någon hanterare.
    if (action === 'tryShop') return (onTryShop || onDemo)?.()
    return onSignup?.()
  }

  // 🔑 PÅ MOBIL KOMMER CTA:N EFTER ARTEFAKTEN, INTE FÖRE.
  // Kolumnerna staplas på mobil, och eftersom CTA:n bor i chatt-kolumnen
  // hamnade den MELLAN Kaisas "Här är den — dina produkter, dina priser, ditt
  // varumärke" och det hon faktiskt byggt. Mätt på iPhone-viewport
  // 2026-08-25: 301 px av köp-uppmaning och chips innan beviset syntes.
  // Besökaren ombads alltså agera innan hon sett resultatet — på desktop står
  // artefakten bredvid och argumentet håller, på mobil vändes det bakvänt.
  // cta + chips — buttons only, no free text on the public page. The chips stay
  // after a run so the visitor can fire the next flow (or the same one again —
  // the palette wheel makes replays land on a new brand).
  const ctaBlock = (
      <div style={{ padding: '8px 12px 12px', borderTop: '1px solid var(--rule)', display: 'flex', flexDirection: 'column', gap: 8 }}>
        {cta && (
          <button
            onClick={() => doCta(cta.action)}
            className={promoteCta ? 'pl-mono pl-caps pl-cta-acid' : 'pl-mono pl-caps pl-cta-line'}
            style={{ padding: '12px 14px', fontSize: 11, fontWeight: 600, width: '100%', textAlign: 'center' }}
          >
            {cta.label}
          </button>
        )}
        {cta && (
          <div className="pl-mono pl-caps" style={{ fontSize: 8, color: 'var(--fg-4)', textAlign: 'center', letterSpacing: '0.08em' }}>
            {c.tryAnother}
          </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          {c.chips.map((chip) => (
            <button
              key={chip.id}
              onClick={() => startChip(chip.id)}
              disabled={running}
              className="pl-mono"
              style={{ textAlign: 'left', padding: '7px 9px', border: '1px solid var(--rule-2)', background: 'transparent', color: 'var(--fg-2)', fontSize: 10, opacity: running ? 0.5 : 1, cursor: running ? 'default' : 'pointer', lineHeight: 1.3 }}
              onMouseEnter={(e) => { if (!running) e.currentTarget.style.borderColor = 'var(--rule-3)' }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--rule-2)' }}
            >
              <span className="pl-caps" style={{ color: 'var(--fg)', letterSpacing: '0.04em' }}>{chip.label}</span>
              <br />
              <span style={{ color: 'var(--fg-4)', fontSize: 9 }}>{chip.hint}</span>
            </button>
          ))}
        </div>
        {cta && (
          <button onClick={() => doCta('demo')} className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-4)', background: 'transparent', border: 0, textAlign: 'center', cursor: 'pointer', padding: '10px 0' }}>
            {c.orOpenDemo}
          </button>
        )}
      </div>
  )

  return (
    <div ref={rootRef} style={{ background: 'var(--bg-2)', border: '1px solid var(--rule-2)', boxShadow: '0 30px 80px -20px rgba(0,0,0,0.6), 0 0 0 1px rgba(212,237,31,0.08)', position: 'relative', display: 'flex', flexDirection: 'column' }}>
      {/* chrome bar */}
      <div className="pl-mono" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderBottom: '1px solid var(--rule)', fontSize: 10, color: 'var(--fg-3)' }}>
        <div style={{ display: 'flex', gap: 5 }}>
          <span style={{ width: 9, height: 9, borderRadius: '50%', background: 'var(--rule-3)' }} />
          <span style={{ width: 9, height: 9, borderRadius: '50%', background: 'var(--rule-3)' }} />
          <span style={{ width: 9, height: 9, borderRadius: '50%', background: 'var(--rule-3)' }} />
        </div>
        <span style={{ color: 'var(--fg-4)' }}>·</span>
        <span className="pl-dot" />
        <span className="pl-caps" style={{ letterSpacing: '0.1em' }}>kaisa</span>
        <span style={{ color: 'var(--fg-4)' }}>· produlog assistant</span>
        <span style={{ flex: 1 }} />
        <span className={status === 'building' ? 'pl-acid' : ''}>{c.status[status]}</span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1.05fr', minHeight: isMobile ? 'auto' : 460 }}>
        {/* left: chat thread */}
        <div style={{ borderRight: isMobile ? 0 : '1px solid var(--rule)', borderBottom: isMobile ? '1px solid var(--rule)' : 0, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <div ref={threadRef} style={{ flex: 1, overflowY: 'auto', padding: '14px 14px 6px', display: 'flex', flexDirection: 'column', gap: 9, maxHeight: isMobile ? 260 : 340 }}>
            {messages.map((m, i) => (
              <div key={i} style={{ alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: '88%' }}>
                {m.role === 'kaisa' && (
                  <div className="pl-mono pl-caps" style={{ fontSize: 8, color: 'var(--fg-4)', marginBottom: 3, letterSpacing: '0.12em' }}>kaisa</div>
                )}
                <div
                  style={{
                    fontSize: 12.5,
                    lineHeight: 1.5,
                    padding: '8px 11px',
                    background: m.role === 'user' ? 'var(--bg-4)' : 'var(--bg-3)',
                    color: m.role === 'user' ? 'var(--fg)' : 'var(--fg)',
                    border: '1px solid var(--rule)',
                    borderRadius: 2,
                  }}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {typing && (
              <div style={{ alignSelf: 'flex-start' }}>
                <div className="pl-mono pl-caps" style={{ fontSize: 8, color: 'var(--fg-4)', marginBottom: 3, letterSpacing: '0.12em' }}>kaisa</div>
                <div style={{ padding: '8px 11px', background: 'var(--bg-3)', border: '1px solid var(--rule)', borderRadius: 2 }}>
                  <TypingDots />
                </div>
              </div>
            )}
          </div>

          {!isMobile && ctaBlock}
        </div>

        {/* right: artifact stage */}
        <div style={{ background: 'var(--bg-3)', padding: isMobile ? '24px 18px' : '26px 22px', position: 'relative', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: isMobile ? 260 : 'auto' }}>
          {status === 'building' && <div className="pl-scanline" />}
          {artifact ? (
            <div key={artifact.kind + artifact.palette.key} style={{ width: '100%', animation: 'pl-fade-up 0.5s ease-out' }}>
              {artifact.kind === 'cover' && <ArtifactCover p={artifact.palette} lang={lang} />}
              {artifact.kind === 'catalog' && <ArtifactCatalog p={artifact.palette} lang={lang} />}
              {artifact.kind === 'beforeafter' && <ArtifactBeforeAfter p={artifact.palette} lang={lang} />}
              {artifact.kind === 'langs' && <ArtifactLangs p={artifact.palette} lang={lang} />}
            </div>
          ) : (
            <div className="pl-mono pl-caps" style={{ textAlign: 'center', color: 'var(--fg-4)', fontSize: 10, lineHeight: 1.8, letterSpacing: '0.12em' }}>
              {running ? (
                <span className="pl-acid">{c.stageBuilding}</span>
              ) : (
                <>
                  <div style={{ fontSize: 30, marginBottom: 12, opacity: 0.5 }}>◳</div>
                  {c.stageIdle1}
                  <br />
                  <span style={{ fontSize: 9 }}>{isMobile ? (c.stageIdle2Mobile || c.stageIdle2) : c.stageIdle2}</span>
                </>
              )}
            </div>
          )}
        </div>

        {/* På mobil är detta grid-radens tredje barn: beviset står färdigt
            ovanför, och FÖRST därefter frågar vi. */}
        {isMobile && ctaBlock}
      </div>

      {/* footer strip */}
      <div className="pl-mono" style={{ borderTop: '1px solid var(--rule)', padding: '10px 14px', fontSize: 10, color: 'var(--fg-3)', display: 'flex', alignItems: 'center', flexWrap: 'wrap', rowGap: 6, gap: 10 }}>
        <span style={{ color: 'var(--accent)' }}>↳</span>
        <span>{c.footerNote}</span>
        <span style={{ flex: 1 }} />
        <button onClick={() => onDemo?.()} style={{ color: 'var(--accent)', padding: '10px 0' }}>{c.openDemo}</button>
      </div>
    </div>
  )
}
