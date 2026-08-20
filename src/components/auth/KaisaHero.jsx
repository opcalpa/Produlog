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
   surrounding LandingPage is English-only today, so this matches it. The
   free-text router accepts EN + SV keywords so a Swedish visitor still routes.
   Design tokens + accent are inherited from produlog-system.css; accent is on
   the CTA only (Renaida rule).
   ========================================================================= */

// Pre-baked brand palettes for "drop your look" + "vibe". No fetch happens —
// a typed URL/vibe is keyword-matched to one of these so the preview feels
// live while staying honest (it's a scripted preview; the real read is inside).
const PALETTES = {
  linen: { key: 'linen', vibe: 'warm · editorial · linen', paper: '#f3eee4', ink: '#1a1a1a', accent: '#c47a4a', sub: '#7a6a58', name: 'Maja Linen Studio' },
  brass: { key: 'brass', vibe: 'dark · architectural · brass', paper: '#ece9e3', ink: '#141416', accent: '#b78a3d', sub: '#4a4a4a', name: 'Nordbrenn Lighting' },
  clay: { key: 'clay', vibe: 'soft · matte · ceramic', paper: '#efe9df', ink: '#211d1a', accent: '#9c6b4a', sub: '#6b6258', name: 'Studio Argile' },
}

function pickPalette(text) {
  const s = (text || '').toLowerCase()
  if (/dark|black|architect|brass|lux|lighting|metal|bold|dramatic|smok|mörk|natt|lyx/.test(s)) return PALETTES.brass
  if (/clay|ceramic|matte|stone|earth|craft|quiet|grey|gray|lera|keramik|sten|mjuk/.test(s)) return PALETTES.clay
  return PALETTES.linen
}

function domainFrom(text) {
  const m = (text || '').match(/([a-z0-9-]+\.[a-z]{2,})(\/|\s|$)/i)
  return m ? m[1].toLowerCase() : null
}

// Free-text → nearest flow. EN + SV keywords. Returns a flow id or null.
function routeText(text) {
  const s = (text || '').toLowerCase().trim()
  if (!s) return null
  if (domainFrom(s) || /url|link|shop|site|store|website|butik|länk|sajt|hemsida|\.com|\.se|http/.test(s)) return 'look'
  if (/vibe|mood|feel|warm|dark|soft|editorial|aesthetic|style|känsla|stämning|stil/.test(s)) return 'vibe'
  if (/csv|excel|spreadsheet|sheet|row|column|price|kalkylark|rad|kolumn|pris|tabell/.test(s)) return 'sheet'
  if (/language|languages|translate|linesheet|wholesale|market|export|språk|översätt|grossist|marknad/.test(s)) return 'langs'
  return null
}

// All visitor-facing copy lives here, bilingual. useLang() (the same store the
// whole app uses — it auto-detects `sv` browsers AND honours a stored choice)
// picks the variant, so a Swedish visitor gets a Swedish hero while the
// free-text router still accepts EN+SV keywords. Aesthetic descriptors
// (palette.vibe) stay in English on purpose — premium fashion vocabulary reads
// that way in both markets.
const COPY = {
  en: {
    greeting: "Hi — I'm Kaisa. Give me a look, a vibe, or a messy spreadsheet, and I'll build a page in seconds. Try one:",
    chips: [
      { id: 'look', label: 'Drop your look', hint: 'Paste a shop URL' },
      { id: 'vibe', label: 'Describe a vibe', hint: 'warm · editorial · linen' },
      { id: 'sheet', label: 'Messy spreadsheet', hint: 'a raw CSV row' },
      { id: 'langs', label: 'Every language', hint: 'one catalog, many markets' },
    ],
    chipTrigger: {
      look: 'Drop your look · maja-linen.com',
      vibe: 'warm · editorial · linen',
      sheet: 'Turn a messy spreadsheet into a card',
      langs: 'One catalog, every language',
    },
    lookTrigger: (dom) => `Read my look · ${dom}`,
    yourShop: 'your shop',
    flows: {
      look: (p, label) => ({
        beats: [
          { text: `Reading ${label.replace(/^.*?· /, '')}…`, typing: 900 },
          { text: `Got it — I'm seeing ${p.vibe}. Let me restyle a catalog page in that.`, typing: 800, pause: 400 },
        ],
        buildMs: 1100, artifact: 'catalog',
        done: 'Here it is — your products, in your brand.',
        cta: 'Do it with your real shop → Start free',
      }),
      vibe: (p) => ({
        beats: [
          { text: `${p.vibe} — nice. Setting the mood.`, typing: 750 },
          { text: 'Building a cover…', typing: 700, pause: 300 },
        ],
        buildMs: 1000, artifact: 'cover',
        done: 'A cover, on the vibe. Every page can follow it.',
        cta: 'Turn your products into this → Start free',
      }),
      sheet: () => ({
        beats: [
          { text: "Here's a raw row straight from a spreadsheet — no images, no styling.", typing: 800 },
          { text: 'Watch.', typing: 650, pause: 300 },
        ],
        buildMs: 1000, artifact: 'beforeafter',
        done: 'Same data. A finished product card. Multiply that by your whole list.',
        cta: 'Drop your CSV → Start free',
      }),
      langs: () => ({
        beats: [
          { text: 'One catalog, every market. Translations live as real columns — no re-layout.', typing: 850 },
          { text: 'Flipping languages…', typing: 700, pause: 300 },
        ],
        buildMs: 900, artifact: 'langs',
        done: 'EN, SV, FR — one source of truth. Wholesale linesheets work the same way.',
        cta: 'Sell in every language → Start free',
      }),
    },
    fallback: "This preview is scripted — but I do exactly this for real inside Produlog, on your own products. Want to try it?",
    fallbackCta: 'Build it for real → Start free',
    status: { preview: 'scripted preview', building: 'building…', done: 'done ✓' },
    stageIdle1: 'Kaisa builds it here',
    stageIdle2: 'pick a prompt on the left →',
    stageBuilding: 'building your artifact…',
    footerNote: "scripted preview · the real Kaisa reads your own brand once you're in",
    openDemo: 'open full demo →',
    orOpenDemo: 'or open the full demo →',
    placeholderIdle: 'or type a URL, a vibe, anything…',
    placeholderCta: 'ask for something else…',
    before: 'before · raw row', after: 'after · styled card',
    langsFoot: 'one source · every market',
    collection: 'The collection', pieces: (n) => `${n} pieces`,
  },
  sv: {
    greeting: 'Hej — jag är Kaisa. Ge mig en look, en känsla eller ett stökigt kalkylark, så bygger jag en sida på några sekunder. Testa en:',
    chips: [
      { id: 'look', label: 'Släpp din look', hint: 'Klistra in en shop-URL' },
      { id: 'vibe', label: 'Beskriv en känsla', hint: 'varm · redaktionell · linne' },
      { id: 'sheet', label: 'Stökigt kalkylark', hint: 'en rå CSV-rad' },
      { id: 'langs', label: 'Alla språk', hint: 'en katalog, många marknader' },
    ],
    chipTrigger: {
      look: 'Släpp din look · maja-linen.com',
      vibe: 'varm · redaktionell · linne',
      sheet: 'Gör ett stökigt kalkylark till ett kort',
      langs: 'En katalog, alla språk',
    },
    lookTrigger: (dom) => `Läs min look · ${dom}`,
    yourShop: 'din shop',
    flows: {
      look: (p, label) => ({
        beats: [
          { text: `Läser ${label.replace(/^.*?· /, '')}…`, typing: 900 },
          { text: `Klart — jag ser ${p.vibe}. Låt mig stajla om en katalogsida i den stilen.`, typing: 800, pause: 400 },
        ],
        buildMs: 1100, artifact: 'catalog',
        done: 'Här är den — dina produkter, i ditt varumärke.',
        cta: 'Gör det med din riktiga shop → Kom igång gratis',
      }),
      vibe: (p) => ({
        beats: [
          { text: `${p.vibe} — snyggt. Sätter stämningen.`, typing: 750 },
          { text: 'Bygger ett omslag…', typing: 700, pause: 300 },
        ],
        buildMs: 1000, artifact: 'cover',
        done: 'Ett omslag, på känslan. Varje sida kan följa det.',
        cta: 'Förvandla dina produkter till detta → Kom igång gratis',
      }),
      sheet: () => ({
        beats: [
          { text: 'Här är en rå rad rakt ur ett kalkylark — inga bilder, ingen styling.', typing: 800 },
          { text: 'Kolla här.', typing: 650, pause: 300 },
        ],
        buildMs: 1000, artifact: 'beforeafter',
        done: 'Samma data. Ett färdigt produktkort. Multiplicera med hela din lista.',
        cta: 'Släpp din CSV → Kom igång gratis',
      }),
      langs: () => ({
        beats: [
          { text: 'En katalog, alla marknader. Översättningar lever som riktiga kolumner — ingen omlayout.', typing: 850 },
          { text: 'Växlar språk…', typing: 700, pause: 300 },
        ],
        buildMs: 900, artifact: 'langs',
        done: 'EN, SV, FR — en källa. Grossist-linesheets funkar likadant.',
        cta: 'Sälj på alla språk → Kom igång gratis',
      }),
    },
    fallback: 'Den här förhandsvisningen är scriptad — men jag gör precis detta på riktigt inne i Produlog, på dina egna produkter. Vill du testa?',
    fallbackCta: 'Bygg det på riktigt → Kom igång gratis',
    status: { preview: 'scriptad förhandsvisning', building: 'bygger…', done: 'klar ✓' },
    stageIdle1: 'Kaisa bygger den här',
    stageIdle2: 'välj en prompt till vänster →',
    stageBuilding: 'bygger din artefakt…',
    footerNote: 'scriptad förhandsvisning · riktiga Kaisa läser ditt eget varumärke när du är inne',
    openDemo: 'öppna full demo →',
    orOpenDemo: 'eller öppna hela demot →',
    placeholderIdle: 'eller skriv en URL, en känsla, vad som helst…',
    placeholderCta: 'be om något annat…',
    before: 'före · rå rad', after: 'efter · stajlat kort',
    langsFoot: 'en källa · varje marknad',
    collection: 'Kollektionen', pieces: (n) => `${n} delar`,
  },
}

/* ------------------------------------------------------------------ atoms */

function Swatch({ p, i = 0, ratio = '3 / 4', big = false }) {
  const shades = ['#e8dcc8', '#d8c8ae', '#c4b494', '#b0a080', '#948060']
  const letters = ['L', 'A', 'S', 'E', 'K', 'N']
  return (
    <div
      style={{
        aspectRatio: ratio,
        width: '100%',
        background: shades[i % shades.length],
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundImage: 'repeating-linear-gradient(135deg, transparent 0, transparent 9px, rgba(0,0,0,0.05) 9px, rgba(0,0,0,0.05) 10px)',
      }}
    >
      <span style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontSize: big ? 52 : 20, color: p.accent, opacity: 0.85 }}>
        {letters[i % letters.length]}
      </span>
    </div>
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
      <div style={{ position: 'absolute', inset: '34px 18px 54px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Swatch p={p} i={0} ratio="1 / 1.15" big />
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
  const products = ['Lina Bedlinen', 'Astrid Cloth', 'Hanna Apron', 'Saga Towel', 'Ebba Throw', 'Kerstin Drape']
  const prices = ['€189', '€129', '€59', '€24', '€149', '€229']
  return (
    <div className="pl-paper" style={{ width: '100%', maxWidth: 280, margin: '0 auto', aspectRatio: '210 / 250', background: p.paper, color: p.ink, position: 'relative', overflow: 'hidden', fontFamily: 'Inter Tight, sans-serif', boxShadow: '0 20px 50px -14px rgba(0,0,0,0.55)' }}>
      <div className="pl-mono pl-caps" style={{ position: 'absolute', top: 14, left: 18, right: 18, display: 'flex', justifyContent: 'space-between', fontSize: 7, color: p.sub, opacity: 0.8, letterSpacing: '0.15em' }}>
        <span>{p.name}</span>
        <span>Issue 04</span>
      </div>
      <div style={{ padding: '40px 18px 20px', height: '100%', display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 10 }}>
          <div style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontSize: 17, letterSpacing: '-0.02em' }}>{c.collection}</div>
          <div className="pl-mono pl-caps" style={{ fontSize: 6, color: p.sub }}>{c.pieces(6)}</div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, flex: 1 }}>
          {products.map((name, i) => (
            <div key={i}>
              <Swatch p={p} i={i} />
              <div style={{ fontFamily: 'Fraunces, serif', fontSize: 8, marginTop: 3, lineHeight: 1.15 }}>{name}</div>
              <div className="pl-mono" style={{ fontSize: 6, color: p.accent, marginTop: 1 }}>{prices[i]}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="pl-mono" style={{ position: 'absolute', bottom: 10, left: 0, right: 0, textAlign: 'center', fontSize: 6, color: p.sub, opacity: 0.7, letterSpacing: '0.18em' }}>— 06 —</div>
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
          ML-101,<span style={{ color: 'var(--fg-2)' }}>Lina Bedlinen Set</span>,Bedroom,,,<span style={{ color: 'var(--fg-2)' }}>€189</span>
        </div>
      </div>
      <div className="pl-mono" style={{ color: 'var(--accent)', textAlign: 'center', fontSize: 16, lineHeight: 1 }}>↓</div>
      <div style={{ width: '100%' }}>
        <div className="pl-mono pl-caps" style={{ fontSize: 8, color: 'var(--fg-4)', marginBottom: 5 }}>{c.after}</div>
        <div className="pl-paper" style={{ background: p.paper, color: p.ink, padding: 12, boxShadow: '0 16px 40px -12px rgba(0,0,0,0.5)', maxWidth: 150, margin: '0 auto' }}>
          <Swatch p={p} i={0} />
          <div style={{ fontFamily: 'Fraunces, serif', fontStyle: 'italic', fontSize: 15, letterSpacing: '-0.02em', marginTop: 8, lineHeight: 1 }}>Lina Bedlinen Set</div>
          <div className="pl-mono pl-caps" style={{ fontSize: 6.5, color: p.sub, marginTop: 5, letterSpacing: '0.15em' }}>Bedroom</div>
          <div style={{ fontFamily: 'Fraunces, serif', fontSize: 15, color: p.accent, marginTop: 6 }}>€189</div>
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
        <Swatch p={p} i={0} ratio="3 / 2" />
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
    cta: { label: f.cta, action: 'signup' },
  }
}

/* --------------------------------------------------------------- widget */

export default function KaisaHero({ onDemo, onSignup }) {
  const isMobile = useIsMobile()
  const lang = useLang()
  const c = COPY[lang] || COPY.en
  const [messages, setMessages] = useState(() => [{ role: 'kaisa', text: (COPY[lang] || COPY.en).greeting }])
  const [typing, setTyping] = useState(false)
  const [artifact, setArtifact] = useState(null) // { kind, palette }
  const [cta, setCta] = useState(null)
  const [input, setInput] = useState('')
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
    clearTimers()
    activeFlowRef.current = flow.id
    trackActivation(KAISA_HERO.FLOW, { flow: flow.id, via })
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
    trackActivation(KAISA_HERO.BUILT, { flow: flow.id })
  }

  function startChip(chipId) {
    const label = c.chipTrigger[chipId]
    if (COPY[lang]?.flows[chipId] || COPY.en.flows[chipId]) return runFlow(buildFlow(chipId, PALETTES.linen, label, lang))
  }

  function submitText(e) {
    e?.preventDefault()
    const text = input.trim()
    if (!text || running) return
    setInput('')
    const id = routeText(text)
    if (id === 'look') {
      const dom = domainFrom(text) || c.yourShop
      return runFlow(buildFlow('look', pickPalette(text), c.lookTrigger(dom), lang), 'text')
    }
    if (id === 'vibe') return runFlow(buildFlow('vibe', pickPalette(text), text, lang), 'text')
    if (id === 'sheet') return runFlow(buildFlow('sheet', pickPalette(text), text, lang), 'text')
    if (id === 'langs') return runFlow(buildFlow('langs', PALETTES.linen, text, lang), 'text')
    // Warm fallback — never a dead end. Nudge to the real thing behind login.
    const myRun = ++runIdRef.current
    clearTimers()
    activeFlowRef.current = 'fallback'
    trackActivation(KAISA_HERO.FALLBACK, {})
    setArtifact(null)
    setMessages((m) => [...m, { role: 'user', text }])
    ;(async () => {
      setTyping(true)
      await wait(700)
      if (myRun !== runIdRef.current) return
      setTyping(false)
      setMessages((m) => [...m, { role: 'kaisa', text: c.fallback }])
      setCta({ label: c.fallbackCta, action: 'signup' })
    })()
  }

  const doCta = (action) => {
    trackActivation(KAISA_HERO.CTA, { flow: activeFlowRef.current || 'unknown', action })
    return action === 'demo' ? onDemo?.() : onSignup?.()
  }

  return (
    <div style={{ background: 'var(--bg-2)', border: '1px solid var(--rule-2)', boxShadow: '0 30px 80px -20px rgba(0,0,0,0.6), 0 0 0 1px rgba(212,237,31,0.08)', position: 'relative', display: 'flex', flexDirection: 'column' }}>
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

          {/* chips + cta + input */}
          <div style={{ padding: '8px 12px 12px', borderTop: '1px solid var(--rule)', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {cta ? (
              <button
                onClick={() => doCta(cta.action)}
                className="pl-mono pl-caps pl-cta-acid"
                style={{ padding: '12px 14px', fontSize: 11, fontWeight: 600, width: '100%', textAlign: 'center' }}
              >
                {cta.label}
              </button>
            ) : (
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
            )}

            <form onSubmit={submitText} style={{ display: 'flex', gap: 6 }}>
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={cta ? c.placeholderCta : c.placeholderIdle}
                className="pl-input pl-mono"
                style={{ flex: 1, padding: '9px 11px', fontSize: 11, minWidth: 0 }}
              />
              <button type="submit" disabled={running || !input.trim()} className="pl-mono pl-caps" style={{ padding: '9px 12px', fontSize: 10, border: '1px solid var(--rule-2)', color: 'var(--fg-2)', background: 'transparent', opacity: running || !input.trim() ? 0.4 : 1, cursor: running || !input.trim() ? 'default' : 'pointer' }}>
                ↵
              </button>
            </form>
            {cta && (
              <button onClick={() => doCta('demo')} className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-4)', background: 'transparent', border: 0, textAlign: 'center', cursor: 'pointer' }}>
                {c.orOpenDemo}
              </button>
            )}
          </div>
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
                  <span style={{ fontSize: 9 }}>{c.stageIdle2}</span>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* footer strip */}
      <div className="pl-mono" style={{ borderTop: '1px solid var(--rule)', padding: '10px 14px', fontSize: 10, color: 'var(--fg-3)', display: 'flex', alignItems: 'center', flexWrap: 'wrap', rowGap: 6, gap: 10 }}>
        <span style={{ color: 'var(--accent)' }}>↳</span>
        <span>{c.footerNote}</span>
        <span style={{ flex: 1 }} />
        <button onClick={() => onDemo?.()} style={{ color: 'var(--accent)' }}>{c.openDemo}</button>
      </div>
    </div>
  )
}
