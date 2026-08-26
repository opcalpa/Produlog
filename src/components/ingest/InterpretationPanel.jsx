import { useT } from '../../i18n/useI18n';

// "Vi läste av" — tolkningspanelen (kort `ingest-interpretation-panel`, skiva 1).
//
// Fram till nu har en URL-/mappimport bara funnits som en EFFEKT: färgerna bytte,
// typsnittet bytte, loggan dök upp. Ingen yta sa "det här SÅG vi". En fel accent
// (en CTA-knapp i stället för varumärkets färg) upptäcktes därför först på
// omslaget, och en RÄTT tolkning fick aldrig något förtroende.
//
// Panelen är en RENDERING av `result.read` från applyDesignSpec — ingen ny
// datamodell, inga egna avläsningar. Skiva 1 är läsbar: värde + källa per rad.
// Skiva 2 gör färgraderna klickbara (ColorField är kanon för färgval), skiva 3
// lägger bildfärgs-förslaget när accenten saknas, skiva 4 gör panelen nåbar i
// efterhand under DESIGN → Varumärke.
//
// Ärlighetsregeln: en rad som INTE gick att läsa visas som saknad, aldrig som
// en gissning. `read.dropped` bär de fallen (typsnitt vi inte kan ladda, en
// logga vi inte rörde för att hon redan valt en).

function Swatch({ hex }) {
  return (
    <span
      style={{
        width: 16, height: 16, borderRadius: 3, flex: '0 0 auto',
        background: hex || 'transparent',
        border: '1px solid var(--rule-2, #333)',
        boxShadow: hex ? 'inset 0 0 0 1px rgba(255,255,255,0.06)' : 'none',
      }}
    />
  );
}

function Row({ label, children }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 22 }}>
      {/* --fg-2, inte --fg-3: mätt i tråden gav --fg-3 3.25:1 mot panelens
          papper vid 9,5 px — under AA, och exakt samma fälla som descColor
          fallit i två gånger. --fg-2 ger 7,8:1 och hierarkin mot värdet
          (--fg, 15,8:1) håller ändå. */}
      <span className="pl-mono" style={{ fontSize: 9.5, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--fg-2, #ccc)', width: 74, flex: '0 0 auto' }}>
        {label}
      </span>
      <span style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 11.5, color: 'var(--fg, #fff)', minWidth: 0 }}>
        {children}
      </span>
    </div>
  );
}

function Missing({ text }) {
  return <span style={{ fontSize: 11, color: 'var(--fg-2, #ccc)', fontStyle: 'italic' }}>{text}</span>;
}

export default function InterpretationPanel({ read, host, compact = false }) {
  const t = useT();
  if (!read) return null;

  const colors = [
    ['ingestReadPaper', read.paper, 'paper'],
    ['ingestReadText', read.text, 'text'],
    ['ingestReadAccent', read.accent, 'accent'],
  ];
  // Fält hon äger lästes av — vi valde att inte röra dem. "Inget tydligt" vore
  // en lögn om precis det vi såg; källboken vet skillnaden, så säg den.
  const kept = read.kept || [];

  return (
    <div
      style={{
        border: '1px solid var(--rule-2, #333)', borderRadius: 10,
        background: 'var(--bg-2, #16161c)', padding: compact ? '9px 11px' : '11px 13px',
        display: 'flex', flexDirection: 'column', gap: 6, maxWidth: 340,
      }}
    >
      <div className="pl-mono" style={{ fontSize: 9.5, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--fg-2, #ccc)' }}>
        {host ? t('ingestReadTitleFrom', host) : t('ingestReadTitle')}
      </div>

      {colors.map(([key, hex, field]) => (
        <Row key={key} label={t(key)}>
          {hex ? (
            <>
              <Swatch hex={hex} />
              <span className="pl-mono" style={{ fontSize: 10.5, color: 'var(--fg-2, #ccc)' }}>{hex.toUpperCase()}</span>
            </>
          ) : (
            <Missing text={kept.includes(field) ? t('ingestReadKeptYours') : t('ingestReadNothing')} />
          )}
        </Row>
      ))}

      <Row label={t('ingestReadFonts')}>
        {read.headingFont || read.bodyFont ? (
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {[read.headingFont, read.bodyFont].filter(Boolean).join(' · ')}
          </span>
        ) : (
          <Missing text={read.dropped?.headingFont || read.dropped?.bodyFont ? t('ingestReadFontUnusable') : t('ingestReadNothing')} />
        )}
      </Row>

      <Row label={t('ingestReadLogo')}>
        {read.logo && read.logoApplied ? (
          <img src={read.logo} alt="" style={{ maxHeight: 18, maxWidth: 110, objectFit: 'contain' }} />
        ) : read.logoApplied ? (
          // Hydrerad tråd: bilden bär vi inte i sessionStorage, men loggan
          // landade — och att säga "inget tydligt" vore en lögn om det.
          <span style={{ fontSize: 11 }}>{t('ingestReadLogoAdded')}</span>
        ) : read.dropped?.logo ? (
          <Missing text={t('ingestReadLogoKept')} />
        ) : (
          <Missing text={t('ingestReadNothing')} />
        )}
      </Row>
    </div>
  );
}
