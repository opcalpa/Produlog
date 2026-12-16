import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import useIsMobile from '../../hooks/useIsMobile'
import { useLang } from '../../i18n/useI18n'
import { landingCopy } from './landingCopy'
import { PAPER, PRODUCTS } from './catalogSampleData'

/* =========================================================================
   CatalogShowcase — startsidans andra sektion: du scrollar IN i katalogen.

   Calle 2026-12-16 (kväll): "man scrollar och scrollar in på en riktig
   katalog upplevelse ... nästan helt fönstertäckande, med snygg backdrop ...
   typ som en live demo fast kurerad, med få utvalda landningssideknappar som
   ändrar innehållet". Förebilder: Apples produktsidor (produkten låst i
   fönstret medan texten byts), Pitch/Linear (en riktig produkt i sidan,
   inte en bild av den), Condé Nast (videon växer från 87 till 100 % och
   bakgrunden byter färg), Nothing (få val och en svart knapp längst ner) och
   modehusen (liten text i ett typsnitt, bilden är rubriken, det inaktiva
   valet tonat till 45 %). Researchen: specs/startsida-research-2026-12-16/.

   Så funkar den: sektionen är flera skärmar hög och katalogen sitter fast
   (sticky) i fönstret. Scrollen växer uppslaget till nästan hela fönstret
   och bläddrar sedan genom tre uppslag: omslag + innehåll, historien,
   produkterna. På produktuppslaget tonar tre val in (kund, form, mått) som
   ändrar sidan direkt. Omslaget, innehållsförteckningen och historien
   svarar också på Calles fråga samma kväll ("ska man kunna aktivera en
   snygg front page, TOC och brand story?"): de VISAS av scrollen i stället
   för att bli tre knappar till i hjälten.

   Telefon: ett blad i taget i stället för ett uppslag, samma tre steg.
   prefers-reduced-motion: ingen växt och inga övertoningar.

   WOW-grinden: sektionen ligger under vecket och lägger inte till någon
   handling på första skärmen. Den ERSÄTTER inget; exemplen ligger kvar under.
   ========================================================================= */

const serif = { fontFamily: 'Fraunces, Georgia, serif' }
const sans = { fontFamily: 'Inter Tight, Inter, sans-serif' }
const img = (name) => `/demo-assets/maja/${name}`
const PAGE_W = 560
const PAGE_H = 740

// Kunden Hotell Strand får fyra av sex, i EUR (samma urval som exemplen).
const STRAND = ['101', '102', '103', '105']
// Var i scrollen (0–1) varje uppslag börjar.
const CHAPTER_AT = [0, 0.36, 0.6]
const GROW_UNTIL = 0.14
// Startsidans meny ligger fast överst; texten börjar under den.
const NAV_H = { d: 73, m: 69 }

function useReducedMotion() {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(mq.matches)
    const on = () => setReduced(mq.matches)
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [])
  return reduced
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const ease = (t) => 1 - Math.pow(1 - t, 3)

/* ---------- sidornas delar ------------------------------------------------ */

function Page({ children, bg = PAPER.bg, pad = 44, style }) {
  return (
    <div style={{ width: PAGE_W, height: PAGE_H, background: bg, color: PAPER.ink, padding: pad, boxSizing: 'border-box', position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column', ...sans, ...style }}>
      {children}
    </div>
  )
}

function Folio({ n, light }) {
  return <div style={{ position: 'absolute', bottom: 22, left: 0, right: 0, textAlign: 'center', fontSize: 10, letterSpacing: '0.2em', color: light ? 'rgba(255,255,255,.8)' : PAPER.dim }}>{n}</div>
}

function Masthead({ right }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase', color: PAPER.dim }}>
      <span>Maja Linen Studio</span>
      <span>{right}</span>
    </div>
  )
}

function Bleed({ src, pos = 'center', children }) {
  return (
    <Page pad={0}>
      <img src={src} alt="" loading="lazy" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: pos }} />
      {children}
    </Page>
  )
}

/* ---------- uppslag 1: omslag + innehåll --------------------------------- */

function CoverPage({ c }) {
  return (
    <Bleed src={img('cover.jpg')}>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '46%', background: 'linear-gradient(to top, rgba(26,22,18,.62), rgba(26,22,18,0))' }} />
      <div style={{ position: 'absolute', left: 44, right: 44, bottom: 56, color: '#fff' }}>
        <div style={{ fontSize: 11, letterSpacing: '0.28em', textTransform: 'uppercase', opacity: 0.85 }}>Maja Linen Studio</div>
        <div style={{ ...serif, fontStyle: 'italic', fontSize: 68, lineHeight: 0.98, letterSpacing: '-0.02em', marginTop: 12 }}>{c.coverTitle}</div>
        <div style={{ fontSize: 13, marginTop: 14, opacity: 0.85 }}>{c.coverSub}</div>
      </div>
    </Bleed>
  )
}

function TocPage({ c }) {
  return (
    <Page pad={56}>
      <img src={img('logo.svg')} alt="Maja Linen Studio" style={{ width: 150, alignSelf: 'center', marginTop: 8 }} />
      <div style={{ ...serif, fontSize: 34, letterSpacing: '-0.01em', margin: '64px 0 28px' }}>{c.tocTitle}</div>
      {c.toc.map(([name, page], i) => (
        <div key={name} style={{ display: 'grid', gridTemplateColumns: '36px 1fr auto', alignItems: 'baseline', padding: '15px 0', borderTop: `1px solid ${PAPER.dim}40`, fontSize: 15 }}>
          <span style={{ fontSize: 11, color: PAPER.accent, letterSpacing: '0.12em' }}>{String(i + 1).padStart(2, '0')}</span>
          <span style={{ ...serif, fontSize: 21 }}>{name}</span>
          <span style={{ fontSize: 12, color: PAPER.dim }}>{page}</span>
        </div>
      ))}
      <div style={{ marginTop: 'auto', fontSize: 11, lineHeight: 1.6, color: PAPER.dim, maxWidth: 300 }}>{c.tocNote}</div>
      <Folio n="2" />
    </Page>
  )
}

/* ---------- uppslag 2: historien ----------------------------------------- */

function StoryPage({ c }) {
  return (
    <Page pad={56}>
      <div style={{ fontSize: 10, letterSpacing: '0.24em', textTransform: 'uppercase', color: PAPER.accent }}>{c.storyKicker}</div>
      <div style={{ ...serif, fontSize: 44, lineHeight: 1.04, letterSpacing: '-0.02em', margin: '18px 0 26px' }}>{c.storyTitle}</div>
      {c.storyBody.map((t, i) => (
        <p key={i} style={{ fontSize: 14, lineHeight: 1.7, margin: '0 0 14px', color: '#3b332c', maxWidth: 400 }}>{t}</p>
      ))}
      <div style={{ marginTop: 'auto', display: 'grid', gridTemplateColumns: '1fr 150px', gap: 18, alignItems: 'end' }}>
        <div style={{ ...serif, fontStyle: 'italic', fontSize: 17, color: PAPER.dim }}>{c.storySign}</div>
        <img src={img('life-2.jpg')} alt="" loading="lazy" style={{ width: 150, height: 180, objectFit: 'cover', display: 'block' }} />
      </div>
      <Folio n="5" />
    </Page>
  )
}

/* ---------- uppslag 3: produkterna, som ändras --------------------------- */

function price(p, v) { return v.customer ? p.eur : p.sek }

function ProductTile({ p, v, ratio = '4 / 5', nameSize = 17 }) {
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ aspectRatio: ratio, overflow: 'hidden', background: '#e8dcc8' }}>
        <img src={img(`ml-${p.sku}.jpg`)} alt={p.name} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, marginTop: 10 }}>
        <span style={{ ...serif, fontSize: nameSize, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</span>
        <span data-showcase-price style={{ fontSize: 12, color: PAPER.accent, fontWeight: 600, whiteSpace: 'nowrap' }}>{price(p, v)}</span>
      </div>
      <div style={{ fontSize: 11, color: PAPER.dim, marginTop: 3, display: 'flex', gap: 10 }}>
        <span>ML-{p.sku}</span>
        {v.sizes && <span>{p.size}</span>}
      </div>
    </div>
  )
}

function GridLeft({ v, c, items }) {
  return (
    <Page>
      <Masthead right={v.customer ? c.forCustomer : c.chapterNo} />
      <div style={{ ...serif, fontStyle: 'italic', fontSize: 46, letterSpacing: '-0.02em', margin: '26px 0 6px' }}>{v.customer ? c.customerTitle : c.chapterTitle}</div>
      <div style={{ fontSize: 13, color: PAPER.dim, marginBottom: 26 }}>{v.customer ? c.customerSub : c.chapterSub}</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 22 }}>
        {items.map((p) => <ProductTile key={p.sku} p={p} v={v} ratio="2 / 3" />)}
      </div>
      <Folio n="6" />
    </Page>
  )
}

function GridRight({ v, c, items }) {
  return (
    <Page>
      <Masthead right={v.customer ? 'EUR' : 'SEK'} />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 22, marginTop: 26 }}>
        {items.map((p) => <ProductTile key={p.sku} p={p} v={v} ratio={items.length > 2 ? '1 / 1' : '4 / 5'} nameSize={15} />)}
      </div>
      {v.customer && (
        <div style={{ marginTop: 'auto', marginBottom: 26, padding: '14px 16px', border: `1px solid ${PAPER.dim}55`, fontSize: 12, lineHeight: 1.55, color: '#3b332c' }}>{c.customerNote}</div>
      )}
      <Folio n="7" />
    </Page>
  )
}

function LookLeft({ v, c, p }) {
  return (
    <Bleed src={img(`ml-${p.sku}.jpg`)}>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '40%', background: 'linear-gradient(to top, rgba(26,22,18,.6), rgba(26,22,18,0))' }} />
      <div style={{ position: 'absolute', left: 40, right: 40, top: 36, display: 'flex', justifyContent: 'space-between', fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase', color: 'rgba(255,255,255,.85)' }}>
        <span>Maja Linen Studio</span><span>{v.customer ? c.forCustomer : c.chapterNo}</span>
      </div>
      <div style={{ position: 'absolute', left: 40, right: 40, bottom: 52, color: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
        <span style={{ ...serif, fontStyle: 'italic', fontSize: 40, letterSpacing: '-0.02em' }}>{p.name}</span>
        <span data-showcase-price style={{ fontSize: 14, whiteSpace: 'nowrap' }}>{v.sizes ? `${p.size} · ` : ''}{price(p, v)}</span>
      </div>
      <Folio n="6" light />
    </Bleed>
  )
}

function LookRight({ v, c, items }) {
  return (
    <Page pad={52}>
      <div style={{ ...serif, fontSize: 34, letterSpacing: '-0.01em', margin: '10px 0 24px' }}>{v.customer ? c.customerTitle : c.chapterTitle}</div>
      {items.map((p) => (
        <div key={p.sku} style={{ display: 'grid', gridTemplateColumns: '112px 1fr auto', gap: 20, alignItems: 'center', padding: '14px 0', borderTop: `1px solid ${PAPER.dim}40` }}>
          <img src={img(`ml-${p.sku}.jpg`)} alt={p.name} loading="lazy" style={{ width: 112, height: 112, objectFit: 'cover', display: 'block' }} />
          <div style={{ minWidth: 0 }}>
            <div style={{ ...serif, fontSize: 20 }}>{p.name}</div>
            <div style={{ fontSize: 11, color: PAPER.dim, marginTop: 4 }}>ML-{p.sku}{v.sizes ? ` · ${p.size}` : ''}</div>
          </div>
          <span data-showcase-price style={{ fontSize: 13, color: PAPER.accent, fontWeight: 600 }}>{price(p, v)}</span>
        </div>
      ))}
      <div style={{ marginTop: 'auto', marginBottom: 26, fontSize: 12, lineHeight: 1.6, color: v.customer ? '#3b332c' : PAPER.dim, ...(v.customer ? { padding: '14px 16px', border: `1px solid ${PAPER.dim}55` } : { ...serif, fontStyle: 'italic', fontSize: 15 }) }}>
        {v.customer ? c.customerNote : c.chapterSub}
      </div>
      <Folio n="7" />
    </Page>
  )
}

function productPages(v, c) {
  const items = v.customer ? PRODUCTS.filter((p) => STRAND.includes(p.sku)) : PRODUCTS
  if (v.layout === 'lookbook') {
    return [<LookLeft key="l" v={v} c={c} p={items[0]} />, <LookRight key="r" v={v} c={c} items={items.slice(1, 5)} />]
  }
  return [<GridLeft key="l" v={v} c={c} items={items.slice(0, 2)} />, <GridRight key="r" v={v} c={c} items={items.slice(2, 6)} />]
}

// Telefonen: ett blad per steg.
function MobileProductPage({ v, c }) {
  const items = v.customer ? PRODUCTS.filter((p) => STRAND.includes(p.sku)) : PRODUCTS
  if (v.layout === 'lookbook') return <LookLeft v={v} c={c} p={items[0]} />
  return (
    <Page pad={36}>
      <Masthead right={v.customer ? c.forCustomer : c.chapterNo} />
      <div style={{ ...serif, fontStyle: 'italic', fontSize: 40, letterSpacing: '-0.02em', margin: '20px 0 22px' }}>{v.customer ? c.customerTitle : c.chapterTitle}</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18 }}>
        {items.slice(0, 4).map((p) => <ProductTile key={p.sku} p={p} v={v} ratio="5 / 4" nameSize={16} />)}
      </div>
    </Page>
  )
}

/* ---------- sektionen ---------------------------------------------------- */

// Modehusens sätt (Calle 2026-12-16: "imponera på Condé Nast och Vogue,
// Acne, Eytys, Chimi", inte tech): ljust papper, mycket luft, liten text i
// versaler, val som är ord med en tunn linje under, inga piller.
const STONE = [236, 231, 222] // bakgrunden när man är inne i katalogen
const NIGHT = [11, 11, 13] // startsidans mörka botten
const INK = '#1c1915'
const MUTED = '#7a7066'
const STONE_CSS = `rgb(${STONE.join(',')})`
const caps = { fontSize: 11, letterSpacing: '0.16em', textTransform: 'uppercase' }

export default function CatalogShowcase() {
  const c = landingCopy(useLang()).showcase
  const isMobile = useIsMobile()
  const reduced = useReducedMotion()
  const sectionRef = useRef(null)
  const stageRef = useRef(null)
  const stickyRef = useRef(null)
  const innerRef = useRef(null)
  const [chapter, setChapter] = useState(0)
  const [play, setPlay] = useState(false) // valen syns
  const [fit, setFit] = useState(0.6)
  const [v, setV] = useState({ customer: false, layout: 'grid', sizes: false })
  const baseW = isMobile ? PAGE_W : PAGE_W * 2

  // Hur stort uppslaget får bli i fönstret (bredd och höjd, med plats för
  // texten ovanför och valen under).
  useLayoutEffect(() => {
    const measure = () => {
      const vw = window.innerWidth
      const vh = window.innerHeight
      const availW = vw * (isMobile ? 0.9 : 0.88)
      const availH = vh - (isMobile ? 236 + NAV_H.m : 244 + NAV_H.d)
      setFit(Math.max(0.2, Math.min(availW / baseW, availH / PAGE_H)))
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [isMobile, baseW])

  // Scrollen styr växten (direkt på stilen, utan att rita om React) och
  // vilket uppslag som visas (state, bara när det byts).
  useEffect(() => {
    let raf = 0
    const tick = () => {
      raf = 0
      const el = sectionRef.current
      const stage = stageRef.current
      if (!el || !stage) return
      const r = el.getBoundingClientRect()
      const travel = r.height - window.innerHeight
      const p = clamp(-r.top / Math.max(1, travel), 0, 1)
      const g = reduced ? 1 : 0.8 + 0.2 * ease(clamp(p / GROW_UNTIL, 0, 1))
      stage.style.transform = `scale(${(fit * g).toFixed(4)})`
      // Från startsidans mörker in i katalogens papper medan uppslaget växer.
      // ...och tillbaka i mörkret sista biten, så exemplen under tar vid.
      const out = reduced ? 0 : ease(clamp((p - 0.94) / 0.06, 0, 1))
      const t = (reduced ? 1 : ease(clamp(p / (GROW_UNTIL * 0.8), 0, 1))) * (1 - out)
      if (innerRef.current) innerRef.current.style.opacity = String(1 - out)
      const mix = NIGHT.map((n, i) => Math.round(n + (STONE[i] - n) * t))
      if (stickyRef.current) stickyRef.current.style.background = `rgb(${mix.join(',')})`
      stage.style.borderRadius = reduced ? '0' : `${(1 - ease(clamp(p / GROW_UNTIL, 0, 1))) * 18}px`
      const ch = p >= CHAPTER_AT[2] ? 2 : p >= CHAPTER_AT[1] ? 1 : 0
      setChapter((cur) => (cur === ch ? cur : ch))
      const on = p >= CHAPTER_AT[2] + 0.04
      setPlay((cur) => (cur === on ? cur : on))
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(tick) }
    tick()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [fit, reduced])

  // Klick på ett kapitel scrollar dit.
  const goTo = (i) => {
    const el = sectionRef.current
    if (!el) return
    const top = el.getBoundingClientRect().top + window.scrollY
    const travel = el.offsetHeight - window.innerHeight
    window.scrollTo({ top: top + travel * (CHAPTER_AT[i] + (i === 0 ? GROW_UNTIL + 0.02 : 0.03)), behavior: reduced ? 'auto' : 'smooth' })
  }
  const toHero = () => {
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
    setTimeout(() => document.getElementById('hero-shop-url')?.focus({ preventScroll: true }), reduced ? 0 : 600)
  }

  const spreads = isMobile
    ? [[<CoverPage key="c" c={c} />], [<StoryPage key="s" c={c} />], [<MobileProductPage key="p" v={v} c={c} />]]
    : [
      [<CoverPage key="c" c={c} />, <TocPage key="t" c={c} />],
      [<Bleed key="b" src={img('life-1.jpg')} />, <StoryPage key="s" c={c} />],
      productPages(v, c),
    ]
  const fade = reduced ? 'none' : 'opacity .7s ease, transform .9s cubic-bezier(.2,.7,.2,1)'
  const cap = c.chapters[chapter]
  const word = (on) => ({
    ...sans, ...caps, fontSize: isMobile ? 10.5 : 11, padding: isMobile ? '10px 6px' : '10px 8px', cursor: 'pointer', whiteSpace: 'nowrap',
    border: 0, background: 'transparent', color: INK, opacity: on ? 1 : 0.45, fontWeight: on ? 600 : 400,
    boxShadow: on ? `inset 0 -1px 0 ${INK}` : 'none', transition: 'opacity .25s, box-shadow .25s',
  })

  return (
    <section
      ref={sectionRef} data-landing-showcase data-showcase-chapter={chapter}
      data-showcase-customer={String(v.customer)} data-showcase-layout={v.layout} data-showcase-sizes={String(v.sizes)}
      style={{ position: 'relative', height: isMobile ? '430vh' : '520vh', background: '#0b0b0d', borderBottom: '1px solid var(--rule)' }}
    >
      <div ref={stickyRef} style={{ position: 'sticky', top: 0, height: '100vh', overflow: 'hidden', background: `rgb(${NIGHT.join(',')})`, color: INK }}>
        <div ref={innerRef} style={{ position: 'relative', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: isMobile ? `${NAV_H.m + 14}px 20px 16px` : `${NAV_H.d + 22}px 48px 24px`, boxSizing: 'border-box' }}>
          {/* Texten ovanför: vad uppslaget visar, och kapitlen att hoppa mellan. */}
          <div style={{ width: '100%', maxWidth: 1340, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 20, minHeight: isMobile ? 92 : 74 }}>
            <div key={chapter} style={{ animation: reduced ? 'none' : 'pl-showcase-in .6s ease both' }}>
              <div style={{ ...caps, ...sans, fontSize: 10.5, color: MUTED, marginBottom: 10 }}>
                {String(chapter + 1).padStart(2, '0')} / 03 · {cap.name}
              </div>
              <div style={{ ...serif, fontWeight: 400, fontSize: isMobile ? 22 : 27, lineHeight: 1.12, letterSpacing: '-0.015em', maxWidth: 640 }}>{cap.title}</div>
              {cap.sub && <div style={{ ...sans, fontSize: isMobile ? 13 : 14, color: MUTED, marginTop: 8, maxWidth: 560 }}>{cap.sub}</div>}
            </div>
            {!isMobile && (
              <nav aria-label={c.navLabel} style={{ display: 'flex', gap: 6, flex: 'none' }}>
                {c.chapters.map((ch, i) => (
                  <button key={ch.name} type="button" data-showcase-goto={i} aria-current={chapter === i ? 'step' : undefined} onClick={() => goTo(i)}
                    style={{ border: 0, background: 'transparent', cursor: 'pointer', padding: '6px 4px', ...sans, ...caps, fontSize: 10.5, color: chapter === i ? INK : MUTED, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 8, minWidth: 104 }}>
                    <span style={{ width: '100%', height: 1, background: chapter >= i ? INK : 'rgba(28,25,21,.18)', transition: 'background .4s' }} />
                    {ch.name}
                  </button>
                ))}
              </nav>
            )}
          </div>

          {/* Uppslaget. Ritat i full storlek och skalat, så typografin följer med. */}
          <div style={{ flex: 1, minHeight: 0, width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ width: baseW * fit, height: PAGE_H * fit, position: 'relative' }}>
              <div ref={stageRef} style={{ position: 'absolute', left: '50%', top: '50%', marginLeft: -baseW / 2, marginTop: -PAGE_H / 2, width: baseW, height: PAGE_H, transformOrigin: '50% 50%', overflow: 'hidden', boxShadow: '0 40px 90px -40px rgba(40,30,20,.45), 0 2px 6px rgba(40,30,20,.08)', transform: `scale(${fit * (reduced ? 1 : 0.8)})` }}>
                {spreads.map((pages, i) => (
                  <div key={i} aria-hidden={chapter !== i} style={{ position: 'absolute', inset: 0, display: 'flex', opacity: chapter === i ? 1 : 0, transform: chapter === i || reduced ? 'none' : `translateY(${i < chapter ? -14 : 14}px)`, transition: fade, pointerEvents: chapter === i ? 'auto' : 'none' }}>
                    {pages}
                    {!isMobile && <div aria-hidden="true" style={{ position: 'absolute', top: 0, bottom: 0, left: '50%', width: 60, transform: 'translateX(-50%)', background: 'linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,.10) 46%, rgba(0,0,0,.18) 50%, rgba(255,255,255,.06) 52%, rgba(0,0,0,0) 100%)', pointerEvents: 'none' }} />}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Valen: tonar in på produktuppslaget. */}
          <div data-showcase-controls style={{ minHeight: isMobile ? 96 : 62, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: isMobile ? 8 : 10, paddingTop: 14, opacity: play ? 1 : 0, transform: play || reduced ? 'none' : 'translateY(10px)', transition: reduced ? 'none' : 'opacity .5s ease, transform .5s ease', pointerEvents: play ? 'auto' : 'none' }} aria-hidden={!play}>
            <div role="group" aria-label={c.customerLabel} style={{ display: 'flex', gap: 6 }}>
              <button type="button" data-showcase-ctl="shop" aria-pressed={!v.customer} tabIndex={play ? 0 : -1} onClick={() => setV((s) => ({ ...s, customer: false }))} style={word(!v.customer)}>{c.shop}</button>
              <button type="button" data-showcase-ctl="customer" aria-pressed={v.customer} tabIndex={play ? 0 : -1} onClick={() => setV((s) => ({ ...s, customer: true }))} style={word(v.customer)}>{c.customer}</button>
            </div>
            {!isMobile && <span aria-hidden="true" style={{ width: 1, height: 14, background: 'rgba(28,25,21,.25)', margin: '0 14px' }} />}
            <div role="group" aria-label={c.layoutLabel} style={{ display: 'flex', gap: 6 }}>
              <button type="button" data-showcase-ctl="grid" aria-pressed={v.layout === 'grid'} tabIndex={play ? 0 : -1} onClick={() => setV((s) => ({ ...s, layout: 'grid' }))} style={word(v.layout === 'grid')}>{c.grid}</button>
              <button type="button" data-showcase-ctl="lookbook" aria-pressed={v.layout === 'lookbook'} tabIndex={play ? 0 : -1} onClick={() => setV((s) => ({ ...s, layout: 'lookbook' }))} style={word(v.layout === 'lookbook')}>{c.lookbook}</button>
              <button type="button" data-showcase-ctl="sizes" aria-pressed={v.sizes} tabIndex={play ? 0 : -1} onClick={() => setV((s) => ({ ...s, sizes: !s.sizes }))} style={word(v.sizes)}>{c.sizes}</button>
            </div>
            <button type="button" data-showcase-try tabIndex={play ? 0 : -1} onClick={toHero}
              style={{ ...sans, ...caps, fontSize: isMobile ? 10.5 : 11, border: 0, background: INK, color: STONE_CSS, cursor: 'pointer', marginLeft: isMobile ? 0 : 28, padding: isMobile ? '12px 16px' : '13px 22px' }}>
              {c.tryOwn}
            </button>
          </div>
        </div>
      </div>
      <style>{'@keyframes pl-showcase-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}'}</style>
    </section>
  )
}
