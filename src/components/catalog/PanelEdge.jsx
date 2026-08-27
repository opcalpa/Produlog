import { useState } from 'react';
import { useT } from '../../i18n/useI18n';

// Linjens synliga bredd. Canvasens centrering räknar på den (rightReserve), så
// den måste vara EN siffra båda ställena — inte 6 här och 6 där.
export const PANEL_EDGE_W = 6;

// Panelrubrikernas rad — EN bar tvärs över editorn, bruten bara av
// bredd-justerarlinjerna.
//
// Calle 2026-08-27: "jag tycker inte PAGES och CATALOG är helt enhetliga? ska
// kännas som en och samma bar som endast bryts av bredd justerar linjen."
//
// 🔑 MÄTT, och det var värre än det såg ut: de tre raderna hade TRE bakgrunder
// (241/250/230), TRE vänstermarginaler (8/16/0 px), PAGES var centrerad medan de
// andra var vänsterställda, och Inspektorns rad saknade bottenlinje och var en
// pixel lägre. Att jag först bara mätte höjd och typografi räckte alltså inte —
// raderna låg på samma höjd och såg ändå inte ut som en bar.
//
// Stilen bor här i stället för i tre komponenter, av samma skäl som allt annat
// delat i den här kodbasen: tre kopior börjar avvika i tysthet.
//
// Höjden är EN siffra som toolbaren över canvasen också läser (Calle
// 2026-08-27: "hela övre baren … har samma vertikala storlek som nya meny
// rubrikbarsen … då skulle allt kännas som en rät linje över hela Design
// fönstret"). Fyra celler i en rad ska inte ha fyra höjder som råkar stämma.
export const PANEL_BAR_H = 33;

export const PANEL_TITLE_STYLE = {
  fontSize: 9,
  color: 'var(--fg-3)',
  letterSpacing: '0.12em',
  height: PANEL_BAR_H,
  boxSizing: 'border-box',
  display: 'flex',
  alignItems: 'center',
  padding: '0 16px',
  background: 'var(--bg-2)',
  borderBottom: '1px solid var(--rule)',
  textAlign: 'left',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  flexShrink: 0,
};

// Kanten som är BÅDE grepp och knapp — en 6 px linje med 12 px träffyta.
//
// Calle 2026-08-26: "om man bara klickar en gång på linjen så collapsar den
// istället, och finns kvar som tunn linje mot kanten så att man kan klicka på
// den för att förstora den igen, klicka på den eller klick-dra till önskad
// storlek, både från expanded till collapsed och vice versa."
//
// 🔑 HOPFÄLLD = BARA KANTEN. Inspektorns gamla hopfällda läge var en 92 px
// kolumn med en kort knapp överst; resten av kolumnen var tom bakgrund hela
// sidhöjden — den vita spalten på Calles skärmdump. Den kolumnen finns inte
// längre. Affordansen är linjen själv plus en chevron-pill som alltid syns när
// panelen är hopfälld (och vid hover när den är utfälld), så en hopfälld panel
// inte blir osynlig.
//
// Tillgänglighet: kanten är en riktig knapp med `aria-expanded`, och piltangent
// vänster/höger ändrar bredden 16 px i taget. Draget kräver mus; tangenterna gör
// samma sak utan.
export default function PanelEdge({ side, open, onMouseDown, onToggle, onNudge, style, name }) {
  const t = useT();
  const [hover, setHover] = useState(false);
  const showChevron = !open || hover;
  // Utfälld pekar chevronen mot kanten (fäll ihop), hopfälld inåt (fäll ut).
  const dir = side === 'left' ? (open ? '‹' : '›') : (open ? '›' : '‹');

  return (
    <div
      role="button"
      tabIndex={0}
      // Vilken panel kanten hör till. 🔑 Sedan SIDOR-listen fick en egen kant
      // (2026-08-27) finns det TRE, och ett test som adresserade dem på
      // ordningstal pekade plötsligt på fel panel — samma fälla som
      // kolumnlistans kryssrutor gick i samma dag.
      data-panel-edge={name}
      aria-expanded={open}
      aria-label={t(open ? 'panelCollapse' : 'panelExpand')}
      title={t('panelEdgeHint')}
      onMouseDown={onMouseDown}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggle?.(); return; }
        // Vänster/höger är relativa till PANELEN, inte till skärmen: på en
        // högerförankrad panel gör vänsterpilen den bredare.
        const grow = side === 'left' ? 'ArrowRight' : 'ArrowLeft';
        const shrink = side === 'left' ? 'ArrowLeft' : 'ArrowRight';
        if (e.key === grow) { e.preventDefault(); onNudge?.(16); }
        if (e.key === shrink) { e.preventDefault(); onNudge?.(-16); }
      }}
      style={{
        position: 'absolute', top: 0, bottom: 0,
        [side === 'left' ? 'right' : 'left']: -3,   // 12 px träffyta kring 6 px linje
        width: 12,
        cursor: 'col-resize',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        zIndex: 30,
        ...style,
      }}
    >
      {/* Själva linjen. Hopfälld är den mörkare — annars försvinner en panel
          som inte längre har någon bredd helt ur synfältet. */}
      <div style={{
        width: 6, height: '100%',
        background: hover ? 'var(--accent, #818cf8)' : (open ? 'var(--rule, #e2e0da)' : 'var(--fg-3, #8a8a80)'),
        transition: 'background 120ms ease-out',
      }} />
      {showChevron && (
        <span
          aria-hidden="true"
          style={{
            position: 'absolute', width: 20, height: 20, borderRadius: 10,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'var(--bg-2, #16161c)', color: 'var(--fg, #fff)',
            border: '1px solid var(--rule-2, #333)', fontSize: 11, lineHeight: 1,
            boxShadow: '0 1px 3px rgba(0,0,0,0.18)', pointerEvents: 'none',
          }}
        >
          {dir}
        </span>
      )}
    </div>
  );
}
