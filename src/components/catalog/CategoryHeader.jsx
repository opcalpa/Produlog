import { useState } from 'react';
import { docTextScale } from './roleTypography';
import { chapterHeaderStyle, chapterHeaderThinned } from '../../lib/chapters';
import { categoryElementId, ROLE } from '../../lib/catalogOverrides';
import { furnitureColor, ensureReadable } from '../../utils/contrast';
import { sectionPaintsBand } from '../../lib/sectionStyles';

/** Blanda en färg mot bakgrunden — dämpning som PIGMENT i stället för opacitet. */
function fadeToward(hex, bgHex, amount) {
  const parse = (h) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(h || '').trim());
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  };
  const a = parse(hex); const b = parse(bgHex);
  if (!a || !b) return hex;
  const to = (v) => Math.round(v).toString(16).padStart(2, '0');
  return `#${to(a.r + (b.r - a.r) * amount)}${to(a.g + (b.g - a.g) * amount)}${to(a.b + (b.b - a.b) * amount)}`;
}
import useCatalogPageStore from '../../store/useCatalogPageStore';

// Stilarna som faktiskt MÅLAR bandet bor i registret (`sectionPaintsBand`),
// så inspektorn kan dölja BG där den inte når sidan — en lista, inte två.

/**
 * Vad som FAKTISKT ligger bakom kapitelrubrikens text: bandet om stilen målar
 * det, annars pappret.
 *
 * 🔑 Mätt 2026-09-11 (Calles goatlane-import från startsidan, nordic-minimal):
 * mallen sätter `groupHeaderBg: #1a1a1a` och härleder `groupHeaderColor: #fff`
 * ur den. Vit mot #1a1a1a klarar vakten — men nordic-minimal väljer stilen
 * `rule`, som aldrig målar bandet. "BUNDLE" och "SNEAKERS" blev vitt på vitt.
 * Samma fälla som 2026-09-07, en nivå längre in: då mätte vakten mot ett
 * genomskinligt band, nu mot ett band som finns i datan men inte på sidan.
 */
export function categoryHeaderTextBg(ds = {}, isSubGroup = false) {
  const style = isSubGroup ? null : (ds.categoryHeaderStyle || 'inline');
  const band = isSubGroup ? null : ds.groupHeaderBg;
  const paintsBand = sectionPaintsBand(style, { renderer: 'cards' }) && band && band !== 'transparent';
  return paintsBand ? band : (ds.catalogBgColor || ds.bgColor || '#ffffff');
}

/**
 * Editorial-quality category header component.
 * Renders category breaks in four styles: inline, banner, editorial, overlay.
 */
/**
 * Kapitelrubrikens bläck (huvudnivå), exakt som rubriken räknar fram det:
 * mallens färg, vänd bara om den är oläslig mot pappret/bandet. Sidhuvudets
 * linje ärver den när ingen egen färg är satt (Calle 2026-11-03: vit
 * sidhuvudslinje bredvid mörk kapitellinje på beige; de ska synka).
 */
/**
 * Sidhuvudets linjefärg när ingen egen är vald: neutralt mörkt bläck
 * (Calle 2026-11-05: "svart eller mörkgrå, det som är universellt snyggast").
 * Var kapitelbläcket, vars default är indigo #3730a3 (catalogDefaults).
 */
export function headerRuleInk(ds = {}) {
  return ds.headerRuleColor || '#1a1a1a';
}

export function chapterInk(ds = {}) {
  const raw = ds.groupHeaderColor || ds.headerColor || '#1a1a1a';
  return ensureReadable(raw, categoryHeaderTextBg(ds, false));
}

export default function CategoryHeader({ row, documentStyles, imageLookup, isSubGroup, atPageTop = false }) {
  const ds = documentStyles || {};
  // Phase 4.7b — make the category break selectable (additive data-* only,
  // like 4.2 text cells: zero layout/paint change, never reaches bare/PDF
  // because the hover/badge CSS is scoped to .pl-design-canvas). Stable id
  // off the category data value so it survives reorder/regroup.
  const catEid = categoryElementId(isSubGroup ? 'sub' : 'cat', row.categoryName);
  // P1d.1 — catalog-scope description override. Primitive selector keeps
  // re-renders narrow (component only re-renders when THIS catEid's text changes).
  const descOverride = useCatalogPageStore((s) => s.overrides[catEid]?.text);
  const effectiveDescription = descOverride ?? row.categoryDescription;
  const style = isSubGroup ? 'inline' : chapterHeaderStyle(row, ds);
  const categoryImgSize = ds.categoryImageSize ?? 32;

  const libraryCategoryImage = imageLookup?.getCategoryImage(row.categoryName);
  // `categoryImageHidden` är ett VAL, inte frånvaro av data — se CatalogPage.
  // Ett kapitel som regeln gjort tunt (R1, `chapterHeaderStyle`) är en ENKEL
  // rubrik: bara text. Bilden hör till bandet. Mätt 2026-11-05 på Björk: den
  // tunna rubrikens 32 px-miniatyr bäddade in källans 1600×2133-PNG förlustfritt,
  // 2,9 MB för en ikon. Har hon själv valt den tunna stilen står bilden kvar.
  const thinnedByRule = !isSubGroup && chapterHeaderThinned(row, ds);
  const wantedImage = row.categoryImageHidden || thinnedByRule ? '' : (libraryCategoryImage || row.categoryImage);
  // En bild som inte laddar räknas som tom: rubriken ritas då som utan bild,
  // aldrig som en trasig ruta med alt-texten (kort `chapter-image-broken-vanbruun`,
  // "Alla Förlovni" i Inline). Samma rendering på skärm och i PDF.
  const [failedImage, setFailedImage] = useState('');
  const categoryImage = wantedImage && wantedImage !== failedImage ? wantedImage : '';
  const onImageError = () => setFailedImage(wantedImage);

  // Category header gets its own typography keys (groupHeader*) with
  // fallback to the generic header* set. Lets Vanessa restyle a section
  // header without bleeding into product-card headers, while existing
  // catalogs render identically until they opt in.
  // Two hierarchy levels (main category / sub category) each get their
  // own typography keys, so Vanessa can tune Main and Sub independently.
  // Fallback chain: subGroup* → group* → generic header* → fontFamily.
  // Existing catalogs that only set groupHeader* still render identically
  // for both levels (sub falls through to group), opt-in for divergence.
  const grpFontFamily = isSubGroup
    ? (ds.subGroupHeaderFontFamily || ds.groupHeaderFontFamily || ds.headerFontFamily || ds.fontFamily || 'Arial')
    : (ds.groupHeaderFontFamily || ds.headerFontFamily || ds.fontFamily || 'Arial');
  const grpFontSize = isSubGroup
    ? (ds.subGroupHeaderFontSize || ds.groupHeaderFontSize || ds.headerFontSize || 13)
    : (ds.groupHeaderFontSize || ds.headerFontSize || 13);
  const grpBg = isSubGroup
    ? (ds.subGroupHeaderBg ?? ds.groupHeaderBg ?? 'transparent')
    : (ds.groupHeaderBg ?? 'transparent');
  // 🔑 SAMMA KONTRASTVAKT SOM TABELLEN — EN renderare hade den, inte den andra.
  // Mätt 2026-09-01 (Calles goatlane-katalog): mallens accentmappning gav
  // bandet #181616 och rubriken #1a1a1a — SVART PÅ SVART, kapitelnamnet osynligt
  // på skärm och i PDF. PreviewTable:232 har kört `ensureReadable` på exakt det
  // här paret hela tiden; CategoryHeader (kort/rutnät) glömdes. Vakten vänder
  // bara text som är OLÄSLIG (< 2.5:1) mot sitt band — en medvetet dämpad
  // rubrik på ljus botten rörs inte, och transparent band lämnas åt sidfärgen.
  // Ett kapitel regeln gjort tunt får neutralt mörkt bläck, inte kapitelfärgen:
  // den var kalibrerad mot bandet (vit på bild) eller är catalogDefaults indigo.
  const grpColorRaw = isSubGroup
    ? (ds.subGroupHeaderColor || ds.groupHeaderColor || ds.headerColor || '#1a1a1a')
    : thinnedByRule ? '#1a1a1a' : (ds.groupHeaderColor || ds.headerColor || '#1a1a1a');
  // 🔑 OCH SAMMA VAKT NÄR BANDET ÄR GENOMSKINLIGT — spegelbilden av buggen
  // ovan, lämnad öppen av samma `if`. Mätt 2026-09-07 (Calles goatlane-import
  // från gästens startsida): kapitelrubriken renderades VIT PÅ VITT och
  // "SNEAKERS" var i praktiken osynlig. Färgen är uträknad för att vara läsbar
  // mot BANDET (`mapTemplateToDocumentStyles` härleder `groupHeaderColor` ur
  // accentfärgen) — men när bandet är genomskinligt är det inte bandet man
  // läser mot, det är PAPPRET. Att lämna färgen orörd där är att lita på ett
  // mått som inte gäller. Beskrivningen tio rader ned gjorde redan rätt
  // (`descBandBg` → `furnitureColor`); titeln gjorde det inte.
  //
  // Tröskeln är oförändrad: `ensureReadable` vänder bara text under 2.5:1, så
  // en medvetet dämpad rubrik på ljust papper rörs fortfarande inte.
  //
  // Och ett band i DATAN är inte ett band på SIDAN — se `categoryHeaderTextBg`.
  // Mot den stil som RITAS: ett tunt kapitel (R1) är inline fast dokumentet
  // säger overlay, och dess text läses mot pappret, inte mot ett band.
  const grpBgEffective = categoryHeaderTextBg(isSubGroup ? ds : { ...ds, categoryHeaderStyle: style }, isSubGroup);
  const grpColor = ensureReadable(grpColorRaw, grpBgEffective);

  const headerFont = grpFontFamily;
  const bodyFont = ds.fontFamily || 'Arial';
  const headerColor = grpColor;
  const headerBg = grpBg;
  const borderColor = ds.borderColor || '#e5e7eb';
  // Kort catalog-text-size-global: the catalog's Textstorlek reaches category headers too.
  const baseFontSize = grpFontSize * docTextScale(ds);

  // Description typography — same per-level fallback chain as title.
  // sub*Desc* → group*Desc* → bodyFont / headerColor + opacity. Null
  // descColor means "follow title color with 0.7 opacity" (current
  // default look); explicit color skips the opacity fade.
  const descFontFamily = isSubGroup
    ? (ds.subGroupHeaderDescFontFamily || ds.groupHeaderDescFontFamily || bodyFont)
    : (ds.groupHeaderDescFontFamily || bodyFont);
  const descFontSize = isSubGroup
    ? (ds.subGroupHeaderDescFontSize ?? ds.groupHeaderDescFontSize ?? null)
    : (ds.groupHeaderDescFontSize ?? null);
  const descColorRaw = isSubGroup
    ? (ds.subGroupHeaderDescColor ?? ds.groupHeaderDescColor ?? null)
    : (ds.groupHeaderDescColor ?? null);
  // 🔑 PIGMENT, INTE TRANSPARENS. Beskrivningen ärvde titelns färg och tonades
  // med opacity 0.7 — mätt 2026-08-26 gav det 3.18:1 på Luxury Noirs
  // accentband medan titeln (samma färg, full opacitet) klarade 4.5. Exakt
  // samma fälla som descOpacity i mallarna: en färg som "ser dämpad ut" på
  // skärm är borta i tryck. Dämpningen behålls när den fortfarande är läsbar,
  // annars renderas beskrivningen med full opacitet i en härledd ton.
  const descBandBg = grpBgEffective;
  const fadedDesc = descColorRaw || fadeToward(headerColor, descBandBg, 0.3);
  const descColor = descColorRaw || furnitureColor(descBandBg, fadedDesc, 4.5);
  const descOpacity = 1;

  // Subgroups — elegant text divider. Sub now picks its OWN presentation
  // (subCategoryHeaderStyle), falling back to the Main style then 'inline', so a
  // sub level can read differently from its Main (e.g. Main banner, Sub inline).
  if (isSubGroup) {
    const subStyle = ds.subCategoryHeaderStyle || ds.categoryHeaderStyle || 'inline';
    const isEditorialParent = subStyle === 'overlay' || subStyle === 'editorial' || subStyle === 'banner' || subStyle === 'full-page';

    // For editorial/overlay/banner: clean centered divider (no image)
    if (isEditorialParent) {
      return (
        <div
          data-style-target="group" data-style-label="Category header"
        data-element-id={catEid} data-role={ROLE.section}
          style={{
            gridColumn: '1 / -1',
            padding: '16px 0 8px',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <div style={{ flex: 1, height: '1px', backgroundColor: borderColor }} />
          <div style={{ textAlign: 'center', flexShrink: 0 }}>
            <div
              style={{
                fontFamily: headerFont,
                fontSize: `${baseFontSize * 0.8}px`,
                fontWeight: 400,
                color: ds.cellColor || '#6b7280',
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                lineHeight: 1.3,
              }}
            >
              {row.categoryName}
            </div>
            {effectiveDescription && (
              <div
                style={{
                  fontFamily: descFontFamily,
                  fontSize: `${descFontSize ?? (ds.fontSize || 11) * 0.8}px`,
                  fontStyle: 'italic',
                  color: descColorRaw || ds.cellColor || '#9ca3af',
                  opacity: descColorRaw ? 1 : 0.6,
                  marginTop: 3,
                }}
              >
                {effectiveDescription}
              </div>
            )}
          </div>
          <div style={{ flex: 1, height: '1px', backgroundColor: borderColor }} />
        </div>
      );
    }

    // For inline: compact indented row (original behavior)
    return (
      <div
        data-style-target="group" data-style-label="Category header"
        data-element-id={catEid} data-role={ROLE.section}
        style={{
          gridColumn: '1 / -1',
          padding: '6px 4px 6px 16px',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
        }}
      >
        {categoryImage && (
          <img
            src={categoryImage}
            onError={onImageError}
            alt={row.categoryName}
            style={{
              width: Math.round(categoryImgSize * 0.75),
              height: Math.round(categoryImgSize * 0.75),
              objectFit: 'cover',
              borderRadius: '4px',
            }}
          />
        )}
        <div>
          <div
            style={{
              fontFamily: headerFont,
              fontSize: `${baseFontSize * 0.9}px`,
              fontWeight: 500,
              color: headerColor,
              lineHeight: 1.3,
            }}
          >
            {row.categoryName}
          </div>
          {effectiveDescription && (
            <div style={{
              fontFamily: descFontFamily,
              fontSize: descFontSize ? `${descFontSize}px` : '0.85em',
              color: descColor,
              opacity: descOpacity,
              marginTop: 2,
            }}>
              {effectiveDescription}
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- INLINE (original compact style) ---
  // ── REGELN — tomrummet är dominant (Fable-domen §8) ──────────────────────
  //
  // Ingen bild, ingen fyllning, ingen ram: en hårlinje, spärrad versal och luft.
  // Källan: "space around an element signals importance more reliably than size
  // alone". Det här är den danska katalogtraditionens avdelare (Tekla/HAY/Frama)
  // och Nordic Grid-mallens ursprungliga önskan.
  if (style === 'rule') {
    return (
      <div
        data-style-target="group" data-style-label="Category header"
        data-element-id={catEid} data-role={ROLE.section}
        style={{
          gridColumn: '1 / -1',
          // En TUNN rubrik (R1) överst på en sida får ingen linje: den läste som en sidhuvudslinje
          // direkt under sidhuvudet (Björk-PDF:en 2026-11-05, Calle hade just
          // bett om att sidhuvudet INTE ska ha någon). Lägre än mätt = aldrig
          // överflöd.
          marginTop: atPageTop && thinnedByRule ? 0 : '34px',
          marginBottom: '14px',
          paddingTop: atPageTop && thinnedByRule ? 0 : '10px',
          borderTop: atPageTop && thinnedByRule ? 'none' : `1px solid ${headerColor}`,
          color: headerColor,
        }}
      >
        <div style={{
          fontFamily: headerFont,
          fontSize: `${baseFontSize * 0.95}px`,
          fontWeight: 500,
          letterSpacing: '0.18em',
          textTransform: 'uppercase',
          lineHeight: 1.2,
        }}>
          {row.categoryName}
        </div>
        {effectiveDescription && (
          <div style={{
            fontFamily: descFontFamily,
            fontSize: descFontSize ? `${descFontSize}px` : '0.8em',
            color: descColor,
            opacity: descOpacity,
            marginTop: 6,
            maxWidth: '46ch',
          }}>
            {effectiveDescription}
          </div>
        )}
      </div>
    );
  }

  // ── NUMRET — siffran är dominant (Fable-domen §8) ────────────────────────
  //
  // Källan säger att kapitelnumret är kapitelöppnarens MINIMIKRAV — det enda
  // som alltid finns. Här är det hela poängen: siffran är stor och tyst i
  // vänsterläget, titeln står bredvid den. Arkivets karaktär, ingen bild.
  if (style === 'numbered') {
    return (
      <div
        data-style-target="group" data-style-label="Category header"
        data-element-id={catEid} data-role={ROLE.section}
        style={{
          gridColumn: '1 / -1',
          marginTop: '30px',
          marginBottom: '12px',
          display: 'flex',
          alignItems: 'baseline',
          gap: '14px',
          color: headerColor,
        }}
      >
        <span style={{
          fontFamily: headerFont,
          fontSize: `${baseFontSize * 2.6}px`,
          fontWeight: 300,
          lineHeight: 0.9,
          opacity: 0.35,
          fontVariantNumeric: 'tabular-nums',
        }}>
          {String(row.chapterNo ?? 1).padStart(2, '0')}
        </span>
        <div>
          <div style={{
            fontFamily: headerFont,
            fontSize: `${baseFontSize * 1.15}px`,
            fontWeight: 600,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            lineHeight: 1.25,
          }}>
            {row.categoryName}
          </div>
          {effectiveDescription && (
            <div style={{
              fontFamily: descFontFamily,
              fontSize: descFontSize ? `${descFontSize}px` : '0.8em',
              color: descColor,
              opacity: descOpacity,
              marginTop: 4,
              maxWidth: '46ch',
            }}>
              {effectiveDescription}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (style === 'inline') {
    return (
      <div
        data-style-target="group" data-style-label="Category header"
        data-element-id={catEid} data-role={ROLE.section}
        style={{
          gridColumn: '1 / -1',
          backgroundColor: headerBg,
          color: headerColor,
          borderBottom: `1px solid ${borderColor}`,
          padding: '14px 4px 8px',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          marginTop: '8px',
        }}
      >
        {categoryImage && (
          <img
            src={categoryImage}
            onError={onImageError}
            alt={row.categoryName}
            style={{
              width: categoryImgSize,
              height: categoryImgSize,
              objectFit: 'cover',
              borderRadius: '4px',
            }}
          />
        )}
        <div>
          <div
            style={{
              fontFamily: headerFont,
              fontSize: `${baseFontSize * 1.1}px`,
              fontWeight: 600,
              color: headerColor,
              lineHeight: 1.3,
            }}
          >
            {row.categoryName}
          </div>
          {effectiveDescription && (
            <div style={{
              fontFamily: descFontFamily,
              fontSize: descFontSize ? `${descFontSize}px` : '0.85em',
              color: descColor,
              opacity: descOpacity,
              marginTop: 2,
            }}>
              {effectiveDescription}
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- BANNER (full-width hero image + centered text below) ---
  if (style === 'banner') {
    return (
      <div
        data-style-target="group" data-style-label="Category header"
        data-element-id={catEid} data-role={ROLE.section}
        style={{
          gridColumn: '1 / -1',
          marginTop: '16px',
          marginBottom: '8px',
        }}
      >
        {categoryImage && (
          <div style={{ width: '100%', overflow: 'hidden', borderRadius: '4px' }}>
            <img
              src={categoryImage}
            onError={onImageError}
              alt={row.categoryName}
              style={{
                width: '100%',
                height: '180px',
                objectFit: 'cover',
                display: 'block',
              }}
            />
          </div>
        )}
        <div
          style={{
            padding: categoryImage ? '16px 0 8px' : '8px 0',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              fontFamily: headerFont,
              fontSize: `${baseFontSize * 1.8}px`,
              fontWeight: 300,
              color: headerColor,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              lineHeight: 1.2,
            }}
          >
            {row.categoryName}
          </div>
          {effectiveDescription && (
            <div
              style={{
                fontFamily: descFontFamily,
                fontSize: `${descFontSize ?? (ds.fontSize || 11) * 1.05}px`,
                color: descColor,
                opacity: descOpacity,
                marginTop: '8px',
                lineHeight: 1.6,
                maxWidth: '480px',
                marginLeft: 'auto',
                marginRight: 'auto',
                fontStyle: 'italic',
              }}
            >
              {effectiveDescription}
            </div>
          )}
          <div
            style={{
              width: '40px',
              height: '1px',
              backgroundColor: borderColor,
              margin: '12px auto 0',
            }}
          />
        </div>
      </div>
    );
  }

  // --- EDITORIAL (split layout: image left 55%, text right 45%) ---
  if (style === 'editorial') {
    return (
      <div
        data-style-target="group" data-style-label="Category header"
        data-element-id={catEid} data-role={ROLE.section}
        style={{
          gridColumn: '1 / -1',
          display: 'flex',
          alignItems: 'stretch',
          marginTop: '16px',
          marginBottom: '8px',
          minHeight: '160px',
          overflow: 'hidden',
          borderRadius: '4px',
          backgroundColor: headerBg,
        }}
      >
        {categoryImage && (
          <div style={{ flex: '0 0 55%', overflow: 'hidden' }}>
            <img
              src={categoryImage}
            onError={onImageError}
              alt={row.categoryName}
              style={{
                width: '100%',
                height: '100%',
                minHeight: '160px',
                objectFit: 'cover',
                display: 'block',
              }}
            />
          </div>
        )}
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            padding: categoryImage ? '24px 28px' : '24px 4px',
          }}
        >
          <div
            style={{
              fontFamily: headerFont,
              fontSize: `${baseFontSize * 1.6}px`,
              fontWeight: 300,
              color: headerColor,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              lineHeight: 1.25,
              marginBottom: effectiveDescription ? '10px' : 0,
            }}
          >
            {row.categoryName}
          </div>
          {effectiveDescription && (
            <div
              style={{
                fontFamily: descFontFamily,
                fontSize: `${descFontSize ?? (ds.fontSize || 11)}px`,
                color: descColor,
                opacity: descOpacity,
                lineHeight: 1.65,
              }}
            >
              {effectiveDescription}
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- OVERLAY (full-width image with gradient + text overlay) ---
  if (style === 'overlay') {
    return (
      <div
        data-style-target="group" data-style-label="Category header"
        data-element-id={catEid} data-role={ROLE.section}
        style={{
          gridColumn: '1 / -1',
          position: 'relative',
          marginTop: '16px',
          marginBottom: '8px',
          borderRadius: '4px',
          overflow: 'hidden',
          minHeight: categoryImage ? '180px' : '80px',
          backgroundColor: categoryImage ? undefined : headerBg,
          display: 'flex',
          alignItems: 'flex-end',
        }}
      >
        {categoryImage && (
          <img
            src={categoryImage}
            onError={onImageError}
            alt={row.categoryName}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: 'block',
            }}
          />
        )}
        {categoryImage && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'linear-gradient(0deg, rgba(0,0,0,0.65) 0%, rgba(0,0,0,0.15) 50%, rgba(0,0,0,0.0) 100%)',
            }}
          />
        )}
        <div
          style={{
            position: 'relative',
            padding: '20px 24px',
            width: '100%',
          }}
        >
          <div
            style={{
              fontFamily: headerFont,
              fontSize: `${baseFontSize * 1.8}px`,
              fontWeight: 400,
              color: categoryImage ? '#ffffff' : headerColor,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              lineHeight: 1.2,
            }}
          >
            {row.categoryName}
          </div>
          {effectiveDescription && (
            <div
              style={{
                fontFamily: descFontFamily,
                fontSize: `${descFontSize ?? (ds.fontSize || 11)}px`,
                color: descColorRaw || (categoryImage ? 'rgba(255,255,255,0.85)' : (ds.cellColor || '#6b7280')),
                opacity: descColorRaw ? 1 : (categoryImage ? 1 : 1),
                lineHeight: 1.6,
                marginTop: '6px',
                maxWidth: '70%',
              }}
            >
              {effectiveDescription}
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- FULL PAGE (chapter opener — takes entire page) ---
  if (style === 'full-page') {
    return (
      <div
        data-style-target="group" data-style-label="Category header"
        data-element-id={catEid} data-role={ROLE.section}
        data-category-full-page
        style={{
          gridColumn: '1 / -1',
          width: '100%',
          height: '100%',
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
          overflow: 'hidden',
        }}
      >
        {categoryImage && (
          <img
            src={categoryImage}
            onError={onImageError}
            alt={row.categoryName}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: 'block',
            }}
          />
        )}
        {categoryImage && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'linear-gradient(0deg, rgba(0,0,0,0.7) 0%, rgba(0,0,0,0.2) 40%, rgba(0,0,0,0.0) 70%)',
            }}
          />
        )}
        {!categoryImage && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundColor: headerBg,
            }}
          />
        )}
        <div
          style={{
            position: 'relative',
            padding: '48px 40px',
            width: '100%',
          }}
        >
          <div
            style={{
              fontFamily: headerFont,
              fontSize: `${baseFontSize * 3}px`,
              fontWeight: 300,
              color: categoryImage ? '#ffffff' : headerColor,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              lineHeight: 1.1,
            }}
          >
            {row.categoryName}
          </div>
          {effectiveDescription && (
            <div
              style={{
                fontFamily: descFontFamily,
                fontSize: `${descFontSize ?? (ds.fontSize || 11) * 1.2}px`,
                color: descColorRaw || (categoryImage ? 'rgba(255,255,255,0.85)' : (ds.cellColor || '#6b7280')),
                lineHeight: 1.7,
                marginTop: '16px',
                maxWidth: '60%',
              }}
            >
              {effectiveDescription}
            </div>
          )}
          <div
            style={{
              width: '50px',
              height: '2px',
              backgroundColor: categoryImage ? 'rgba(255,255,255,0.5)' : borderColor,
              marginTop: '20px',
            }}
          />
        </div>
      </div>
    );
  }

  return null;
}

/** Returns the estimated height in px for a category header, used by pagination. */
export function getCategoryHeaderHeight(style, isSubGroup) {
  if (isSubGroup) return 36;
  switch (style) {
    case 'banner': return 260;
    case 'editorial': return 180;
    case 'overlay': return 200;
    case 'full-page': return Infinity; // triggers page break in pagination
    default: return 44;
  }
}
