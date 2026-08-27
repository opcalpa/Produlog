import LayoutThumb from './LayoutThumb';

// Väljaren som visar upplägg som BILD + kort titel, inte som en rad ord.
//
// Ett rutnät i två kolumner: miniatyren till vänster, titeln till höger, så
// att ett val tar ~48 px på höjden — ungefär vad en textrad med beskrivning
// tog förut. Beskrivningen finns kvar som `title` (hover), den bär inte
// längre hela förklaringen; det gör bilden.
//
// Används på TRE ställen med samma markup: Inspektorns sidupplägg
// (elementBodies), Table/Visual och dispositionerna (LayoutModeToggle). En
// komponent, så cellerna ser likadana ut vare sig valet gäller framsidan eller
// hela katalogen.

/**
 * @param {object} p
 * @param {string} p.kind      vilket register (se LayoutThumb)
 * @param {Array<{value:string,label:string,title?:string,disabled?:boolean,badge?:string}>} p.options
 * @param {string} p.value
 * @param {(v:string)=>void} p.onChange
 * @param {number} [p.columns]
 */
export default function LayoutThumbPicker({ kind, options, value, onChange, columns = 2, testId }) {
  return (
    <div data-layout-picker={testId || kind} style={{ display: 'grid', gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap: 4 }}>
      {options.map((o) => {
        const active = (value ?? '') === (o.value ?? '');
        const ready = !o.disabled;
        return (
          <button
            key={o.value ?? ''}
            type="button"
            disabled={!ready}
            onClick={() => ready && onChange(o.value)}
            title={o.title || o.label}
            aria-pressed={active}
            data-layout-option={o.value ?? ''}
            className="pl-mono"
            style={{
              display: 'flex', alignItems: 'center', gap: 7, textAlign: 'left',
              padding: '5px 7px 5px 5px', cursor: ready ? 'pointer' : 'default', minWidth: 0,
              background: active ? 'var(--accent-tint)' : 'transparent',
              color: active ? 'var(--accent)' : (ready ? 'var(--fg-2)' : 'var(--fg-4)'),
              border: '1px solid ' + (active ? 'var(--accent)' : 'var(--rule-2)'),
              opacity: ready ? 1 : 0.55,
            }}
          >
            <LayoutThumb kind={kind} value={o.value} width={30} />
            <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span style={{ fontSize: 10, lineHeight: 1.25, fontWeight: active ? 600 : 500, color: active ? 'var(--accent)' : 'var(--fg)', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                {o.label}
              </span>
              {o.badge && (
                <span style={{ fontSize: 8, letterSpacing: '.06em', textTransform: 'uppercase', color: 'var(--fg-4)' }}>{o.badge}</span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
