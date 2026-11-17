import useIsMobile from '../../hooks/useIsMobile'
import { useLang } from '../../i18n/useI18n'
import { landingCopy } from './landingCopy'
import { PAPER, PRODUCTS } from './catalogSampleData'

/* =========================================================================
   ExampleCatalogs — startsidans sektion två (kort
   `landing-one-purpose-three-sections`, 2026-11-17).

   Frågan den svarar på: "hur kan det bli en katalog per kund?". Svaret visas,
   inte förklaras: samma produkter (Majas, samma som hjälten) som tre olika
   kataloger. Hela kollektionen i webbutikens valuta, ett urval för en butik
   med orderantal i deras valuta, och en egen linje med kundens logga (det
   custom-studion gör). Allt tre finns i appen i dag.

   Bilderna är ritade här och inte länkar till läsrummet: det finns ännu inga
   publika exempel-delningar att peka på. När de finns: gör korten till länkar.
   ========================================================================= */

function Page({ children, label }) {
  return (
    <div
      role="img"
      aria-label={label}
      className="pl-paper"
      style={{
        background: PAPER.bg, color: PAPER.ink, aspectRatio: '5 / 6', padding: '14px 14px 12px',
        boxShadow: '0 24px 50px -22px rgba(0,0,0,0.6)', display: 'flex', flexDirection: 'column',
        overflow: 'hidden', fontFamily: 'Inter Tight, Inter, sans-serif',
      }}
    >
      {children}
    </div>
  )
}

function Masthead({ right }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 7, letterSpacing: '0.16em', textTransform: 'uppercase', color: PAPER.dim, marginBottom: 6 }}>
      <span>Maja Linen Studio</span>
      <span>{right}</span>
    </div>
  )
}

const serif = { fontFamily: 'Fraunces, Georgia, serif' }
const img = (sku) => `/demo-assets/maja/ml-${sku}.jpg`

// 1 · Hela kollektionen, webbutikens valuta.
function Collection({ c }) {
  return (
    <Page label={c.label}>
      <Masthead right="SEK" />
      <div style={{ ...serif, fontStyle: 'italic', fontSize: 17, margin: '0 0 8px' }}>{c.pageTitle}</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, alignContent: 'start' }}>
        {PRODUCTS.map((p) => (
          <div key={p.sku} style={{ minWidth: 0 }}>
            <div style={{ aspectRatio: '1 / 1', overflow: 'hidden', background: '#e8dcc8' }}>
              <img src={img(p.sku)} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            </div>
            <div style={{ ...serif, fontSize: 8, marginTop: 3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
            <div style={{ fontSize: 7.5, color: PAPER.accent, fontWeight: 600 }}>{p.sek}</div>
          </div>
        ))}
      </div>
    </Page>
  )
}

// 2 · Ett urval för en butik: fyra produkter, deras valuta, orderrad.
function Selection({ c }) {
  return (
    <Page label={c.label}>
      <Masthead right={c.customer} />
      <div style={{ ...serif, fontStyle: 'italic', fontSize: 17, margin: '0 0 8px' }}>{c.pageTitle}</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto auto', fontSize: 7, letterSpacing: '0.12em', textTransform: 'uppercase', color: PAPER.dim, borderBottom: `1px solid ${PAPER.dim}55`, paddingBottom: 4, gap: 8 }}>
        <span />
        <span>EUR</span>
        <span style={{ width: 34, textAlign: 'right' }}>{c.qty}</span>
      </div>
      {PRODUCTS.slice(0, 4).map((p) => (
        <div key={p.sku} style={{ display: 'grid', gridTemplateColumns: '34px 1fr auto auto', alignItems: 'center', gap: 8, padding: '6px 0', borderBottom: `1px solid ${PAPER.dim}33` }}>
          <div style={{ aspectRatio: '1 / 1', overflow: 'hidden', background: '#e8dcc8' }}>
            <img src={img(p.sku)} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ ...serif, fontSize: 9, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
            <div style={{ fontSize: 7, color: PAPER.dim }}>{p.size}</div>
          </div>
          <span style={{ fontSize: 8.5, color: PAPER.accent, fontWeight: 600 }}>{p.eur}</span>
          <span style={{ width: 34, height: 14, border: `1px solid ${PAPER.dim}66` }} />
        </div>
      ))}
    </Page>
  )
}

// 3 · En egen linje: förklädet med kundens logga på bröstet.
function CustomLine({ c }) {
  return (
    <Page label={c.label}>
      <Masthead right={c.customer} />
      <div style={{ ...serif, fontStyle: 'italic', fontSize: 17, margin: '0 0 8px' }}>{c.pageTitle}</div>
      <div style={{ position: 'relative', flex: 1, minHeight: 0, overflow: 'hidden', background: '#e8dcc8' }}>
        <img src={img('103')} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '60% 50%', display: 'block' }} />
        {/* Loggan sitter på det vita förklädets bröst (mätt i ml-103.jpg:
            mitten av förklädet ligger på cirka 59 % i sidled). */}
        <div aria-hidden style={{
          position: 'absolute', left: '59%', top: '52%', transform: 'translate(-50%, -50%) rotate(-1deg)',
          ...serif, fontSize: 9, lineHeight: 1.05, letterSpacing: '0.12em', textAlign: 'center',
          color: '#2c4a5a', border: '1px solid #2c4a5a', borderRadius: '50%', width: 42, height: 42,
          display: 'flex', alignItems: 'center', justifyContent: 'center', mixBlendMode: 'multiply', opacity: 0.85,
        }}>
          {c.logo}
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }}>
        <span style={{ ...serif, fontSize: 9 }}>Hanna Apron</span>
        <span style={{ fontSize: 8.5, color: PAPER.accent, fontWeight: 600 }}>59 €</span>
      </div>
    </Page>
  )
}

export default function ExampleCatalogs() {
  const isMobile = useIsMobile()
  const c = landingCopy(useLang()).examples
  const items = [
    { key: 'collection', Comp: Collection, copy: c.collection },
    { key: 'selection', Comp: Selection, copy: c.selection },
    { key: 'custom', Comp: CustomLine, copy: c.custom },
  ]
  return (
    <section data-landing-examples style={{ borderBottom: '1px solid var(--rule)' }}>
      <div style={{ maxWidth: 1340, margin: '0 auto', padding: isMobile ? '44px 20px 40px' : '80px 48px 72px' }}>
        <h2 className="pl-display" style={{ fontSize: isMobile ? 28 : 44, margin: '0 0 12px', lineHeight: 1.1 }}>{c.title}</h2>
        <p style={{ fontSize: isMobile ? 15 : 17, color: 'var(--fg-2)', margin: isMobile ? '0 0 24px' : '0 0 40px', maxWidth: 560, lineHeight: 1.5, fontWeight: 300 }}>{c.body}</p>
        {/* På telefonen en remsa man drar i sidled (bara remsan rullar, aldrig
            sidan), så tre kataloger inte blir tre skärmar. */}
        <div
          data-examples-strip
          style={isMobile
            ? { display: 'grid', gridAutoFlow: 'column', gridAutoColumns: '72%', gap: 14, overflowX: 'auto', scrollSnapType: 'x mandatory', scrollPaddingInline: 20, margin: '0 -20px', padding: '0 20px 8px' }
            : { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 32, maxWidth: 980 }}
        >
          {items.map(({ key, Comp, copy }) => (
            <figure key={key} data-example={key} style={{ margin: 0, scrollSnapAlign: 'start', minWidth: 0 }}>
              <Comp c={copy} />
              <figcaption style={{ marginTop: 12 }}>
                <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--fg)' }}>{copy.caption}</div>
                <div style={{ fontSize: 13, color: 'var(--fg-3)', marginTop: 2 }}>{copy.sub}</div>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  )
}
