/* Per-element body panels (text / image / logo / card / section / free / cover)
   for the catalog Inspector. Extracted verbatim from EditorInspector.jsx —
   no behaviour change. */

import { useEffect, useMemo, useState } from 'react';
import CommitNumberField from './CommitNumberField';
import { useT } from '../../../i18n/useI18n';
import useCatalogPageStore from '../../../store/useCatalogPageStore';
import useTableStore from '../../../store/useTableStore';
import useProfileStore from '../../../store/useProfileStore';
import useCatalogSelectionStore from '../../../hooks/useCatalogSelection';
import useAutoScrim from '../../../hooks/useAutoScrim';
import useCoverCrop from '../../../hooks/useCoverCrop';
import PageImagePicker from '../PageImagePicker';
import ColorField from '../ColorField';
import ImageColorControl from '../ImageColorControl';
import FontPicker from '../FontPicker';
import { templatePresetKey } from '../../../lib/coverTreatments';
import { categoryColumnsOf } from '../../../lib/categoryColumns';
import { categoryMetaKey } from '../../../lib/categoryMetaKeys';
import useUiPrefsStore from '../../../store/useUiPrefsStore';
import useImageLookup from '../../../hooks/useImageLookup';
import { effectiveChapterStyles } from '../../../lib/chapters';
import { flipCandidates } from '../../../lib/chapterFlips';
import {
  ROW, LABEL, FIELD, FONT_TRIGGER, CHROME_HEAD, ChromeToggle, ChromeSeg, HintMark,
} from '../panelControls';
import useGoogleFontsLoad, { FONT_WEIGHTS, preloadAllFonts } from '../../../hooks/useGoogleFonts';
import {
  supportedFields,
  effectiveControls,
  globalPatch,
  overridePatch,
  SPACING_RANGE,
  OPACITY_RANGE,
  TEXT_TRANSFORMS,
  colorIsExplicit,
  cssColorToHex,
} from '../../../lib/inspectorTextStyle';
import { pickRenderer } from '../../../lib/layoutNormalize';
import { roleLabel, rowIdFromElementId, findFreeElement, cardIdOf } from './helpers';
import { CardFeaturedControl, SectionFormatControl, PageTextField } from './controls';
import { PAGE_LAYOUTS } from '../../../lib/pageLayouts';
import LayoutThumbPicker from '../LayoutThumbPicker';
import { SECTION_STYLES, SUB_SECTION_STYLES, isImagelessSection, sectionPaintsBand } from '../../../lib/sectionStyles';
import { categoryHeaderTextBg } from '../CategoryHeader';
import { ensureReadable } from '../../../utils/contrast';
import { notice } from '../../../lib/notice';
import { isRowAnchorPageId, rowIdFromAnchorPageId } from '../../../lib/rowAnchorPages';
import { nameColumnIndex } from '../../../utils/cardColumns';
import { nameStyle, priceStyle, metaStyle, descStyle, scopedCardStyles } from '../roleTypography';

// Kortets texter — de fyra roller vars storlek Text-gruppen styr. Att gruppen
// surfas från dem är ingen bekvämlighet: kortnoden går knappt att markera.
const CARD_TEXT_ROLES = ['productName', 'productPrice', 'productMeta', 'productDesc'];

// Arketyperna bor i ETT register (src/lib/pageLayouts.js) i stället för i två
// listor här plus en if-sats nedan som visste vilken som gällde. Det var den
// beskrivningen som gjorde att bara två av fem sidtyper hade upplägg alls:
// att lägga till en tredje krävde en ny gren, inte en ny rad.

// Per-page-type config for the one SpecialPageBody. Each composed special page
// (Front / Back / Brand / Collection) selects as role `cover`; the body adapts
// which controls + which data source (page vs profile) to use. Text on the
// Brand / Collection pages lives in the Profile (one source of truth), so those
// fields write straight to the profile — same value used everywhere.
const PAGE_CFG = {
  front: {
    archetype: 'cover',
    image: { src: 'page', key: 'heroImage', focus: true, scrim: true },
    text: [
      { label: 'elEyebrow', src: 'page', key: 'frontEyebrow', ph: 'elPhCatalogue2026' },
      { label: 's3Title', src: 'page', key: 'frontTitle', phProfile: 'brandName', phFallback: 'elPhCoverTitle' },
    ],
    // 🔑 TITELN MÅSTE GÅ ATT SLÄCKA (Calle 2026-09-05, goatlane).
    // Hans logotyp BÄR varumärkesnamnet som ordmärke, och omslaget skrev då
    // "GOATLANE" två gånger — en gång som logga, en gång som titel. Att tömma
    // fältet hjälpte inte: `FrontCoverContent.jsx:144` läste
    // `frontTitle || brandName || companyName`, så en tom titel FÖLL TILLBAKA
    // på varumärkesnamnet. Titeln var därmed den enda texten på omslaget som
    // inte gick att ta bort — eyebrow (`??`) och baksidans rubrik (`??`) kunde
    // båda tömmas. Samma "tomt ≠ dölj"-klass som `reference_disconnected_control`.
    // Växeln ligger bland sina syskon i Elements, med exakt samma gest och
    // default-PÅ-semantik (`!== false`) som Logotyp och Kontakt.
    toggles: [
      { label: 's3Title', key: 'includeTitle' },
    ],
    logo: true,
    contact: true,
  },
  back: {
    image: { src: 'page', key: 'heroImage', focus: true, scrim: true },
    text: [
      { label: 'elHeading', src: 'page', key: 'backHeading', ph: 'elPhThankYou' },
      { label: 'elMessage', src: 'page', key: 'backMessage', ph: 'elPhClosingNote', multiline: true },
    ],
    logo: true,
    contact: true,
  },
  brand: {
    archetype: 'brand',
    image: { src: 'profile', key: 'brandImage', focus: true, scrim: false },
    text: [
      { label: 'elName', src: 'profile', key: 'brandName', ph: 'elPhBrandName' },
      { label: 'elStory', src: 'profile', key: 'brandStory', ph: 'elPhBrandStory', multiline: true },
    ],
    logo: false,
  },
  season: {
    image: { src: 'profile', key: 'seasonImage', focus: true, scrim: false },
    text: [
      { label: 'elSubtitle', src: 'profile', key: 'seasonSubtitle', ph: 'elPhCollectionSubtitle' },
      { label: 's3Title', src: 'profile', key: 'seasonTitle', ph: 'elPhCollectionTitle' },
      { label: 's3Description', src: 'profile', key: 'seasonDescription', ph: 'elPhCollectionDescription', multiline: true },
    ],
    logo: false,
  },
  toc: {
    // Contents has no image/archetype/logo — just its title, what the list
    // shows, and the divider. All page-level booleans (default ON → !== false).
    text: [
      { label: 's3Title', src: 'page', key: 'tocTitle', ph: 'elPhContents' },
    ],
    toggles: [
      { label: 'elSubcategories', key: 'tocShowSub' },
      { label: 'elPageNumbers', key: 'tocShowPageNumbers' },
    ],
    logo: false,
  },
};

// Whole-page composition controls. Selected by clicking the empty area of a
// composed special page on the canvas (role `cover`). Everything that decides
// "how the page looks" lives here so the left panel can stay about
// presence/content. Page-level styling persists via setPageColors; Brand /
// Collection text persists to the Profile (its single source of truth).
export function CoverBody({ single, onSnapshot }) {
  const t = useT();
  const specialPages = useCatalogPageStore((s) => s.specialPages);
  const documentStyles = useCatalogPageStore((s) => s.documentStyles);
  const setPageColors = useCatalogPageStore((s) => s.setPageColors);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);
  const brandLogo = useProfileStore((s) => s.brandLogo);
  const profile = useProfileStore();
  const setField = useProfileStore((s) => s.setFieldByUser);
  const setBrandLogo = useProfileStore((s) => s.setBrandLogoByUser);
  const clearBrandLogo = () => useProfileStore.getState().setBrandLogoByUser('');

  const pageId = single.id.replace(/::cover$/, '');
  const page = specialPages?.[pageId] || {};
  const cfg = PAGE_CFG[page.type] || PAGE_CFG.front;
  const set = (patch) => { onSnapshot?.(); setPageColors(pageId, patch); };
  const setProfile = (k, v) => { onSnapshot?.(); setField(k, v); };

  // Image source — page (front/back hero) or profile (brand/season). Some
  // pages (Contents) have no image at all → img is undefined, section hidden.
  const img = cfg.image;
  const imgVal = img ? ((img.src === 'profile' ? profile[img.key] : page[img.key]) || '') : '';
  const setImg = (d) => { if (!img) return; if (img.src === 'profile') setProfile(img.key, d); else set({ [img.key]: d }); };
  const hasImage = Boolean(imgVal);

  // Upplägget för DEN HÄR sidtypen, ur registret. `layoutFallback` bär den
  // regel renderaren följde innan varianterna fanns — Brand Story väljer
  // fortfarande `image-top` bara när det finns en bild, och den kunskapen hör
  // hemma hos sidan, inte i registret.
  const kind = PAGE_CFG[page.type] ? page.type : 'front';
  const layoutCfg = PAGE_LAYOUTS[kind] || null;
  const layoutFallback = kind === 'brand' ? (hasImage ? 'image-top' : 'text-only') : '';

  // Omslagets FAKTISKA komposition, samma kaskad som renderaren följer
  // (FrontCoverContent.jsx:58-59: sidan → mallen → regeln ur coverAlign).
  // Kontroller som bara gäller en gren måste fråga den här, inte sidans egen
  // nyckel — annars försvinner de så fort mallen är den som valt.
  const effectiveCoverLayout = page.coverLayout || documentStyles.coverLayout
    || (documentStyles.coverAlign === 'left' ? 'bottom-left' : 'center');

  // "Mörka bilden" visas på varje framsida och baksida med en bild, i alla
  // upplägg (Calle 2026-12-03: en flyttad logga kan ligga på fotot även när
  // mallen själv inte lägger text där). Automatiken gäller bara uppläggen där
  // mallen lägger text på fotot; i övriga är förvalet Av. Läses ur den
  // EFFEKTIVA kompositionen, inte sidans nyckel, så mallens val räknas.
  const onPhoto = kind !== 'front'
    || !['panel', 'split-left', 'band-bottom', 'type-led'].includes(effectiveCoverLayout);
  const showScrim = !!(img && img.scrim) && hasImage;
  const autoScrim = useAutoScrim(showScrim && onPhoto ? imgVal : null, showScrim && onPhoto);
  const scrim = page.coverScrim;
  const effectiveScrim = scrim ?? (onPhoto ? autoScrim : 0);

  const px = page.heroPosX ?? 50;
  const py = page.heroPosY ?? 50;
  const startCrop = useCoverCrop((st) => st.start);

  const colorRow = (label, key, emptyLabel) => (
    <div style={ROW}>
      <span className="pl-mono pl-caps" style={LABEL}>{label}</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <ColorField value={page[key] || (key === 'customBg' ? '#ffffff' : '#1e293b')} onChange={(hex) => set({ [key]: hex })} title={label} />
        {page[key]
          ? <button onClick={() => set({ [key]: '' })} className="pl-mono pl-caps" style={{ fontSize: 9, padding: '2px 4px', cursor: 'pointer', background: 'transparent', color: 'var(--fg-3)', border: '1px solid var(--rule-2)' }}>reset</button>
          : <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-4)' }}>{emptyLabel}</span>}
      </div>
    </div>
  );

  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ padding: 16 }}>
        {/* Upplägg — EN väljare, driven av registret. Varje sidtyp som
            deklarerar en nyckel får den automatiskt; det var så Innehåll,
            Collection och Baksidan fick sina utan en rad UI-kod var. */}
        {layoutCfg && (
          <>
            <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>
              {t(layoutCfg.titleKey)}
            </div>
            {/* Bild + kort titel i stället för en dropdown med ord (Calle
                2026-08-27: "valen blir mer tilltalande att prova på då"). */}
            <div style={{ marginBottom: 6 }}>
              <LayoutThumbPicker
                kind={kind}
                value={page[layoutCfg.key] ?? layoutFallback}
                onChange={(v) => set({ [layoutCfg.key]: v })}
                options={layoutCfg.options.map((o) => ({ value: o.v, label: t(o.label) }))}
              />
            </div>
            {/* Placeringen är DOKUMENTBRED, inte sidans: Innehåll, Collection
                och baksidan läser samma `coverAlign` (TocAutoContent:24,
                SeasonContent:78, BackCoverContent:48). En kontroll som såg
                ut att gälla framsidan men flyttade fyra sidor hade ljugit,
                så det står i klartext under väljaren. */}
            {kind === 'front' && (
              <>
                <ChromeSeg
                  label={t('elCoverAlign')}
                  value={documentStyles.coverAlign === 'left' ? 'left' : 'center'}
                  options={[
                    { value: 'left', label: t('elAlignLeft') },
                    { value: 'center', label: t('elAlignCenter') },
                  ]}
                  onChange={(v) => { onSnapshot?.(); setDocumentStyle({ coverAlign: v }); }}
                />
                <p className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', lineHeight: 1.5, margin: '-2px 0 8px' }}>
                  {t('elCoverAlignHint')}
                </p>
              </>
            )}
            {/* Ramen visas BARA på type-led — det är den enda renderargren som
                läser nyckeln (FrontCoverContent:258-259). Handarbetsgrindens
                omvändning: en kontroll vars nyckel den aktiva renderaren
                ignorerar får inte finnas i panelen. */}
            {kind === 'front' && effectiveCoverLayout === 'type-led' && (
              <ChromeToggle
                label={t('elCoverFrame')}
                on={page.coverFrame ?? documentStyles.coverFrame ?? false}
                onChange={(v) => set({ coverFrame: v })}
              />
            )}
          </>
        )}

        {/* Image + focal point */}
        {img && <div className="pl-mono pl-caps" style={CHROME_HEAD}>{t('s3Image')}</div>}
        {img && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>{t('s3Photo')}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <PageImagePicker testId="page-photo" value={imgVal} onChange={setImg} onClear={() => setImg('')} />
              <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)' }}>
                {hasImage ? t('elChangeRemove') : t('elAddPhoto')}
              </span>
            </div>
          </div>
        )}
        {img && hasImage && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>{t('s3Color')}</span>
            <ImageColorControl
              value={page.imgColor}
              src={imgVal}
              templatePreset={templatePresetKey(documentStyles)}
              onChange={(c) => set({ imgColor: c })}
              documentStyles={documentStyles}
              onDocumentStyleChange={(patch) => { onSnapshot?.(); setDocumentStyle(patch); }}
            />
          </div>
        )}
        {/* Utsnitt: ERSÄTTER rutnätet Fokus 3×3 (kort cover-image-crop-zoom,
            dom 2026-12-03). Samma data (heroPosX/Y) plus zoom (heroScale). */}
        {img && img.focus && hasImage && (
          <>
            <div style={ROW}>
              <span className="pl-mono pl-caps" style={LABEL}>{t('elCrop')}</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                <button type="button" data-testid="crop-image" onClick={() => startCrop(page.id)}
                  title={t('elCropHint')} className="pl-mono pl-caps"
                  style={{ fontSize: 10, padding: '5px 8px', cursor: 'pointer', background: 'transparent', color: 'var(--fg)', border: '1px solid var(--rule-2)' }}>
                  {t('elCropImage')}
                </button>
                {(px !== 50 || py !== 50 || (page.heroScale ?? 1) !== 1) && (
                  <button type="button" onClick={() => set({ heroPosX: 50, heroPosY: 50, heroScale: 1 })} className="pl-mono pl-caps"
                    style={{ fontSize: 9, padding: '2px 4px', cursor: 'pointer', background: 'transparent', color: 'var(--fg-3)', border: '1px solid var(--rule-2)' }}>{t('elCropReset')}</button>
                )}
              </div>
            </div>
            <div style={ROW}>
              <span className="pl-mono pl-caps" style={LABEL}>{t('elZoom')}</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                <input type="range" min={100} max={300} step={5} value={Math.round((page.heroScale ?? 1) * 100)}
                  data-testid="crop-zoom"
                  onChange={(e) => set({ heroScale: Number(e.target.value) / 100 })}
                  style={{ flex: 1, minWidth: 0, accentColor: 'var(--accent)' }} />
                <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)', width: 38, textAlign: 'right' }}>{Math.round((page.heroScale ?? 1) * 100)}%</span>
              </div>
            </div>
          </>
        )}
        {showScrim && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>{t('s3Dim')}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <input type="range" min={0} max={0.7} step={0.02} value={effectiveScrim ?? 0.3}
                onChange={(e) => set({ coverScrim: parseFloat(e.target.value) })}
                style={{ flex: 1, minWidth: 0, accentColor: 'var(--accent)' }} />
              <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)', width: 44, textAlign: 'right' }}>
                {scrim == null
                  ? (!onPhoto ? t('elDimOff') : autoScrim != null ? t('elAutoValue', Math.round(autoScrim * 100)) : t('elAuto'))
                  : `${Math.round(scrim * 100)}%`}
              </span>
              {scrim != null && (
                <button onClick={() => set({ coverScrim: null })} className="pl-mono pl-caps"
                  style={{ fontSize: 9, padding: '2px 4px', cursor: 'pointer', background: 'transparent', color: 'var(--fg-3)', border: '1px solid var(--rule-2)' }}>{onPhoto ? t('elAuto') : t('elDimOff')}</button>
              )}
            </div>
          </div>
        )}

        {/* Text content */}
        {(cfg.text || []).length > 0 && <div className="pl-mono pl-caps" style={CHROME_HEAD}>{t('s3Text')}</div>}
        {(cfg.text || []).map((f) => {
          const val = f.src === 'profile' ? profile[f.key] : page[f.key];
          const ph = f.phProfile ? (profile[f.phProfile] || t(f.phFallback)) : t(f.ph);
          // Ingen onSnapshot per tecken här: PageTextField tar ett ångra-steg per fältbesök
          // (kort undo-covers-text-and-brand).
          const onChange = (v) => (f.src === 'profile' ? setProfile(f.key, v) : setPageColors(pageId, { [f.key]: v }));
          return <PageTextField key={f.key} label={t(f.label)} value={val} placeholder={ph} multiline={f.multiline} onChange={onChange} />;
        })}

        {/* Colours */}
        <div className="pl-mono pl-caps" style={CHROME_HEAD}>{t('s3Colours')}</div>
        {colorRow(t('s3Background'), 'customBg', t('elTheme'))}
        {colorRow(t('s3Text'), 'customTextColor', t('elAuto'))}

        {/* Elements — show/hide toggles (reachable even when off; click the part
            itself for its detailed styling). */}
        <div className="pl-mono pl-caps" style={CHROME_HEAD}>{t('s3Elements')}</div>
        {/* 🔑 EN AV/PÅ-KNAPP FÖR NÅGOT SOM INTE FINNS ÄR EN ÅTERVÄNDSGRÄND.
            Calle 2026-09-01, nyskapat varumärke: LOGO stod OFF och gick inte
            att slå på, och under den en text som pekade till en ANNAN sida
            ("lägg till i Profil"). Loggväljaren fanns på tre ställen —
            Profil ▸ Brand assets, DESIGN ▸ Varumärke (som t.o.m. kan hämta
            från sajten) och LogoBody i den här inspektorn — men LogoBody nås
            bara genom att markera loggan PÅ omslaget, och när ingen logga finns
            renderas ingen logga att markera. Alla dörrar var alltså stängda
            precis i det läge man behöver dem.
            Väljaren ligger nu HÄR, bland syskonen, med exakt samma gest som
            fotorutan några rader upp (PageImagePicker: bibliotek · ladda upp ·
            ta bort) — ingen ny väljare, ingen ny panel. Målet är varumärkets
            logga (profilen), inte en per-sida-swap: det är den som saknades och
            den som visas på ALLA omslag. Per-sida-bytet bor kvar i LogoBody. */}
        {cfg.logo && (
          <>
            <div style={ROW}>
              <span className="pl-mono pl-caps" style={LABEL}>{t('s3Logo')}</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <PageImagePicker
                  testId="brand-logo"
                  maxSize={600}
                  value={brandLogo}
                  onChange={(d) => { onSnapshot?.(); setBrandLogo(d); }}
                  onClear={() => { onSnapshot?.(); clearBrandLogo(); }}
                  // Fjärde dörren, bara för loggan (Calle 2026-09-01: "rakt av,
                  // snabb inspo och Wow är detta ju"). Hämtningen bor i
                  // afterImport så avläsningen har EN väg in i appen; rutan
                  // skriver den sedan genom samma onChange som biblioteket och
                  // uppladdningen — loggan får aldrig två vägar in i profilen.
                  onFetchFromSite={async (siteUrl) => {
                    const { fetchSiteLogo } = await import('../../../lib/afterImport');
                    return fetchSiteLogo(siteUrl);
                  }}
                />
                <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)' }}>
                  {brandLogo ? t('elChangeRemove') : t('elAddLogo')}
                </span>
              </div>
            </div>
            {/* Visnings-växeln har bara mening när det FINNS en logga att visa —
                annars är den den där låsta OFF-knappen igen. */}
            {brandLogo ? (
              <ChromeToggle label={t('s3Show')} on={page.includeLogo !== false}
                onChange={(v) => set({ includeLogo: v })} />
            ) : (
              <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', marginBottom: 8, lineHeight: 1.5 }}>
                {t('elAddBrandLogoHint')}
              </div>
            )}
          </>
        )}
        {/* Contact block show/hide — same pattern as Logo. Off removes the whole
            module (incl. the empty "+ Contact details" placeholder) from the
            cover; flipping it back on is the discoverable re-add path. Values
            stay in Profile, so toggling is lossless. */}
        {cfg.contact && (
          <ChromeToggle label={t('s3Contact')} on={page.includeContact !== false}
            onChange={(v) => set({ includeContact: v })} />
        )}
        {/* Page-type-specific show/hide toggles (e.g. Contents list options). */}
        {/* `testId` → `data-toggle`: testerna ska aldrig fästa i etiketttext.
            Smoke blev röd 2026-08-27 på just det. */}
        {(cfg.toggles || []).map((tg) => (
          <ChromeToggle key={tg.key} label={t(tg.label)} on={page[tg.key] !== false}
            testId={tg.key} onChange={(v) => set({ [tg.key]: v })} />
        ))}
        <ChromeToggle label={t('s3Divider')} on={page.showRule !== false}
          onChange={(v) => set({ showRule: v })} />

        <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', marginTop: 12, lineHeight: 1.5 }}>
          {t('elClickTitleDividerHint')}{img ? ' ' + t('elClickContactHint') : ''}
        </div>
      </div>
    </div>
  );
}

// Controls for a free user-added overlay object (text / shape / image). Writes
// straight to the element via updateElement; per-element only (no global scope).
// Ett fritt objekt på en produktsida är ankrat i en PRODUKT, inte i ett
// sidnummer (produktsidor är härledda och byter innehåll vid ompaginering).
// Det måste sägas rakt ut, för det förklarar både varför objektet flyttar sig
// och varför det kan försvinna när användaren filtrerar.
function RowAnchorNote({ pageId }) {
  const t = useT();
  const { headers, rows } = useTableStore();
  if (!isRowAnchorPageId(pageId)) return null;
  const rowId = rowIdFromAnchorPageId(pageId);
  const row = (rows || []).find((r) => String(r?.id) === String(rowId));
  const ni = nameColumnIndex(headers);
  const name = row && ni >= 0 ? String(row.cells?.[ni] ?? '').trim() : '';
  return (
    <div
      className="pl-mono"
      data-row-anchor-note
      style={{ fontSize: 10, lineHeight: 1.5, color: 'var(--fg-4)', marginBottom: 12 }}
    >
      {name ? t('freeObjAnchorNamed', name) : t('freeObjAnchor')}
    </div>
  );
}

export function FreeElementBody({ single, onSnapshot }) {
  const t = useT();
  const specialPages = useCatalogPageStore((s) => s.specialPages);
  const updateElement = useCatalogPageStore((s) => s.updateElement);
  const removeElement = useCatalogPageStore((s) => s.removeElement);
  const clearSel = useCatalogSelectionStore((s) => s.clear);
  const found = findFreeElement(specialPages, single.id);
  if (!found) return <div className="pl-mono" style={{ padding: '14px 16px', fontSize: 11, color: 'var(--fg-4)' }}>{t('elObjectNotFound')}</div>;
  const { pageId, el } = found;
  const set = (patch) => { onSnapshot?.(); updateElement(pageId, single.id, patch); };
  const del = () => { onSnapshot?.(); removeElement(pageId, single.id); clearSel(); };
  const slider = (label, key, min, max, val) => (
    <div style={ROW}>
      <span className="pl-mono pl-caps" style={LABEL}>{label}</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <input type="range" min={min} max={max} value={Math.round(val)} onChange={(e) => set({ [key]: Number(e.target.value) })} style={{ flex: 1, accentColor: 'var(--accent)' }} />
        <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-3)', width: 34, textAlign: 'right' }}>{Math.round(val)}</span>
      </div>
    </div>
  );

  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ padding: 16 }}>
        <RowAnchorNote pageId={pageId} />
        {el.type === 'text' && (
          <>
            <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>{t('s3Text')}</div>
            <textarea value={el.content || ''} placeholder={t('elTypePlaceholder')} onChange={(e) => set({ content: e.target.value })} rows={2} style={{ ...FIELD, resize: 'vertical', marginBottom: 8 }} />
            <div style={ROW}>
              <span className="pl-mono pl-caps" style={LABEL}>{t('s3Font')}</span>
              <FontPicker value={el.fontFamily || 'Arial'} onChange={(v) => set({ fontFamily: v })} triggerClassName="" triggerStyle={FONT_TRIGGER} />
            </div>
            {slider(t('s3Size'), 'fontSize', 8, 96, el.fontSize || 16)}
            <div style={ROW}>
              <span className="pl-mono pl-caps" style={LABEL}>{t('s3Weight')}</span>
              <select value={String(el.fontWeight || 400)} onChange={(e) => set({ fontWeight: Number(e.target.value) })} className="pl-mono" style={FIELD}>{FONT_WEIGHTS.map((w) => <option key={w.value} value={String(w.value)}>{t(`fw${w.value}`)}</option>)}</select>
            </div>
            <div style={ROW}>
              <span className="pl-mono pl-caps" style={LABEL}>{t('s3Align')}</span>
              <div style={{ display: 'flex', gap: 4 }}>{['left', 'center', 'right'].map((a) => (
                <button key={a} onClick={() => set({ textAlign: a })} className="pl-mono" style={{ flex: 1, padding: '5px 0', fontSize: 9, cursor: 'pointer', background: el.textAlign === a ? 'var(--accent)' : 'transparent', color: el.textAlign === a ? 'var(--bg)' : 'var(--fg-3)', border: '1px solid ' + (el.textAlign === a ? 'var(--accent)' : 'var(--rule-2)') }}>{a[0].toUpperCase()}</button>
              ))}</div>
            </div>
            <div style={ROW}><span className="pl-mono pl-caps" style={LABEL}>{t('s3Color')}</span><ColorField value={el.color || '#111111'} onChange={(hex) => set({ color: hex })} /></div>
          </>
        )}
        {el.type === 'shape' && (
          <>
            <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>{t('s3Shape')}</div>
            <div style={ROW}><span className="pl-mono pl-caps" style={LABEL}>{t('s3Fill')}</span><ColorField value={el.fill || '#3B82F6'} onChange={(hex) => set({ fill: hex })} /></div>
            {slider(t('s3Border'), 'strokeWidth', 0, 12, el.strokeWidth || 0)}
            {(el.strokeWidth || 0) > 0 && <div style={ROW}><span className="pl-mono pl-caps" style={LABEL}>{t('s3Stroke')}</span><ColorField value={el.stroke || '#000000'} onChange={(hex) => set({ stroke: hex })} /></div>}
            {el.shape !== 'circle' && slider(t('s3Radius'), 'borderRadius', 0, 60, el.borderRadius || 0)}
          </>
        )}
        {el.type === 'image' && (
          <>
            <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>{t('s3Image')}</div>
            <div style={ROW}><span className="pl-mono pl-caps" style={LABEL}>{t('s3Photo')}</span><PageImagePicker value={el.src || ''} onChange={(d) => set({ src: d })} onClear={() => set({ src: '' })} /></div>
          </>
        )}
        {/* PLACERING — framför eller bakom sidans innehåll. Objektens inbördes
            ordning har redan fyra knappar (Flytta fram/bak); det här är den
            andra frågan: ska objektet ligga ovanpå korten eller under dem, som
            en vattenstämpel. Valet bor per objekt (`layer`), saknas det räknas
            det som 'front' — alltså exakt där varje befintligt objekt låg. */}
        <div className="pl-mono pl-caps" style={CHROME_HEAD}>{t('s3Placement')}</div>
        <ChromeSeg
          seg="free-layer"
          label={t('s3Layer')}
          value={el.layer || 'front'}
          options={[
            { value: 'front', label: t('layerFront') },
            { value: 'back', label: t('layerBack'), title: t('layerBackHint') },
          ]}
          onChange={(v) => set({ layer: v })}
        />
        {(el.layer || 'front') === 'back' && (
          <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', marginTop: -4, marginBottom: 10, lineHeight: 1.5 }}>
            {t('layerBackHint')}
          </div>
        )}
        <div className="pl-mono pl-caps" style={CHROME_HEAD}>{t('s3Size')}</div>
        {/* Width up to 1300 so a free line can span a landscape-A4 page
            (~1123px); height down to 1 for hairline rules. */}
        {slider(t('s3Width'), 'width', 1, 1300, el.width || 100)}
        {slider(t('s3Height'), 'height', 1, 900, el.height || 100)}
        <button onClick={del} className="pl-mono pl-caps" style={{ marginTop: 14, width: '100%', padding: 8, fontSize: 10, cursor: 'pointer', background: 'transparent', color: 'var(--bad)', border: '1px solid var(--bad)' }}>{t('elDeleteObject')}</button>
        <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', marginTop: 10, lineHeight: 1.5 }}>{t('elFreeDragHint')}{el.type === 'text' ? ' ' + t('elDoubleClickEdit') : ''}</div>
      </div>
    </div>
  );
}

// "Gör kapitlet mer →" (kort `template-building-blocks-flip`).
//
// Mallen äger FORMEN, varumärket äger identiteten. En flip skriver därför bara
// `documentStyles.chapterStyles[nyckel]` med formnycklar — papper, typsnitt och
// accent rörs aldrig (allow-listan i chapters.js gör det omöjligt).
//
// Chippen visar VAD SOM HÄNDER som huvudrad och mallens namn litet under:
// mallnamnet ensamt vore delvis osant (flippen tar inte dess typsnitt eller
// papper), men det bär igenkänningen från galleriet. Beslutsunderlaget med tre
// namngivningar ligger i Design/chapter-flip-decisions.html — byt rad 1/2 här
// om Calle väljer annat.
function ChapterFlips({ value, onSnapshot, folded = false }) {
  const t = useT();
  const headers = useTableStore((s) => s.headers);
  const documentStyles = useCatalogPageStore((s) => s.documentStyles);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);

  // Kapitelnyckeln härleds med SAMMA helper som kategoribilder använder —
  // aldrig genom att parsa element-id:t, som bär värdet men inte rollen.
  const chapterKey = useMemo(() => {
    const cols = categoryColumnsOf(headers || []);
    if (!cols.length) return null;
    return categoryMetaKey(cols[0].header, value);
  }, [headers, value]);

  const current = useMemo(
    () => effectiveChapterStyles(documentStyles, chapterKey),
    [documentStyles, chapterKey],
  );
  const candidates = useMemo(() => flipCandidates(current, { limit: 3 }), [current]);
  const hasOwnForm = !!(chapterKey && documentStyles?.chapterStyles?.[chapterKey]);

  if (!chapterKey || !candidates.length) return null;

  function apply(patch) {
    onSnapshot?.();
    setDocumentStyle({
      chapterStyles: { ...(documentStyles.chapterStyles || {}), [chapterKey]: patch },
    });
  }

  function reset() {
    onSnapshot?.();
    const next = { ...(documentStyles.chapterStyles || {}) };
    delete next[chapterKey];
    setDocumentStyle({ chapterStyles: next });
  }

  const body = (
    <div style={{ marginTop: folded ? 4 : 14, marginBottom: 4 }}>
      {!folded && (
        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>
          {t('inspChapterFlip')}
        </div>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
        {candidates.map((c) => (
          <button
            key={c.id}
            onClick={() => apply(c.patch)}
            style={{
              display: 'flex', alignItems: 'center', gap: 9, width: '100%', textAlign: 'left',
              background: 'transparent', border: '1px solid var(--rule-2)', borderRadius: 8,
              padding: '8px 9px', color: 'var(--fg)', cursor: 'pointer', font: 'inherit',
            }}
            title={folded ? `${t(c.descKey)} (${c.axes.join(' · ')})` : c.axes.join(' · ')}
          >
            <FlipThumb patch={c.patch} />
            <span style={{ minWidth: 0 }}>
              {/* Dispositionens NAMN som huvudrad (Lookbook, Provark…) och vad
                  den gör under — inte "3 per rad · 1:1". Namnet är det man
                  känner igen från tryck; siffrorna är Inspektorns sak. */}
              <span style={{ fontSize: 12, lineHeight: 1.3, display: 'block' }}>{t(c.labelKey)}</span>
              {!folded && <span style={{ fontSize: 10.5, color: 'var(--fg-2)', lineHeight: 1.35, display: 'block' }}>{t(c.descKey)}</span>}
            </span>
          </button>
        ))}
      </div>
      {hasOwnForm && (
        <button
          onClick={reset}
          className="pl-mono pl-caps"
          style={{
            marginTop: 8, fontSize: 9, padding: '4px 8px', background: 'transparent',
            border: '1px solid var(--rule-2)', borderRadius: 6, color: 'var(--fg-2)', cursor: 'pointer',
          }}
        >
          {t('inspChapterFlipReset')}
        </button>
      )}
    </div>
  );
  if (!folded) return body;
  return <InspFold id="chapterFlip" label={t('inspChapterFlip')}>{body}</InspFold>;
}

// Miniatyr av formen — visar dispositionen innan man klickar. Kostar 42 px av
// inspektorns 280, vilket är hela skälet att alternativet "bara text" finns i
// beslutsunderlaget.
function FlipThumb({ patch }) {
  const perRow = Math.min(Number(patch.cardsPerRow) || 3, 4);
  const ratio = patch.productImageRatio || '3:4';
  const h = ratio === '1:1' ? 1 : ratio === '4:3' ? 0.75 : ratio === '16:9' ? 0.56 : 1.33;
  const rows = perRow >= 3 ? 3 : 2;
  return (
    <span
      aria-hidden
      style={{
        width: 42, height: 59, flex: '0 0 auto', border: '1px solid var(--rule-2)',
        borderRadius: 3, background: 'var(--bg-3)', padding: 4,
        display: 'grid', gap: 2,
        gridTemplateColumns: `repeat(${perRow}, 1fr)`,
        gridAutoRows: `${Math.max(4, Math.round(10 * h))}px`,
        overflow: 'hidden',
      }}
    >
      {Array.from({ length: perRow * rows }, (_, i) => (
        <span key={i} style={{ background: 'var(--fg-4)', borderRadius: 1, display: 'block' }} />
      ))}
    </span>
  );
}

// Saknar det markerade kapitlet bild? Sant BARA när vi vet: värdet matchar ett
// riktigt värde i den primära kategorikolumnen (en översatt etikett gör inte
// det, och då tiger vi hellre än gissar), kategoritabellen har ingen bild under
// kapitelnyckeln, och biblioteket ger ingen heller — samma två källor som
// CategoryHeader läser (`libraryCategoryImage || row.categoryImage`).
function useChapterLacksImage(value, enabled) {
  const headers = useTableStore((s) => s.headers);
  const rows = useTableStore((s) => s.rows);
  const categoryImages = useTableStore((s) => s.categoryImages);
  const productImageType = useUiPrefsStore((s) => s.catalogProductImageType);
  const categoryImageType = useUiPrefsStore((s) => s.catalogCategoryImageType);
  const catalogImageRole = useCatalogPageStore((s) => s.documentStyles?.catalogImageRole);
  const imageLookup = useImageLookup(productImageType, categoryImageType, catalogImageRole || 'main');
  return useMemo(() => {
    if (!enabled) return false;
    const col = categoryColumnsOf(headers || [])[0];
    if (!col) return false;
    const known = (rows || []).some((r) => String(r?.cells?.[col.index] ?? '').trim() === value);
    if (!known) return false;
    if (categoryImages?.[categoryMetaKey(col.header, value)]) return false;
    return !imageLookup?.getCategoryImage(value);
  }, [enabled, headers, rows, categoryImages, imageLookup, value]);
}

export function SectionBody({ single, onSnapshot, onEditData }) {
  const t = useT();
  const documentStyles = useCatalogPageStore((s) => s.documentStyles);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);

  const m = /^cat-(cat|sub)::(.*)$/.exec(single.id);
  const value = m ? m[2] : single.id;
  const isSub = m && m[1] === 'sub';

  // Grupperingen ÄR dokumentdata (documentStyles.grouping) sedan 2026-08-26, så
  // bandets innehållsflaggor skrivs härifrån utan ny plumbing — samma nyckel
  // CatalogPage läser när den bygger grupp-raderna. Merge, aldrig ersätt:
  // objektet bär också primary/secondary, och att skriva över dem hade slagit
  // sönder kapitelindelningen.
  // Vilken renderare är aktiv? Behandlingarna betyder olika saker i tabell och
  // kort, och en av dem finns bara i kort-läget.
  const isTableRenderer = pickRenderer(documentStyles) === 'table';

  // 🔑 KAPITLETS EGET VÄRDE FÖRST (Calle 2026-11-03: "Nu kan jag inte genom
  // inspector ändra hur jag visar upp Main Category"). Renderaren läser
  // kapitlets EFFEKTIVA stil (`effectiveChapterStyles`), så ett kapitel som fått
  // en egen presentation via en äldre "Gör kapitlet mer" ritades med den — medan
  // panelen visade och skrev dokumentets. Väljaren markerade Regel, sidan visade
  // ett målat band, och klicken hamnade på en nivå kapitlet inte läste.
  // Nu: äger kapitlet sin presentation läses och skrivs den där.
  const tableHeaders = useTableStore((s) => s.headers);
  const chapterKey = useMemo(() => {
    if (isSub) return null;
    const cols = categoryColumnsOf(tableHeaders || []);
    return cols.length ? categoryMetaKey(cols[0].header, value) : null;
  }, [isSub, tableHeaders, value]);
  const ownChapterForm = chapterKey ? documentStyles?.chapterStyles?.[chapterKey] : null;
  const ownBand = ownChapterForm?.categoryHeaderStyle;
  const activeBand = isSub
    ? (documentStyles?.subCategoryHeaderStyle ?? 'inline')
    : (ownBand ?? documentStyles?.categoryHeaderStyle ?? 'inline');
  const setBand = (raw) => {
    onSnapshot?.();
    if (isSub) { setDocumentStyle({ subCategoryHeaderStyle: raw }); return; }
    if (ownBand !== undefined) {
      setDocumentStyle({
        chapterStyles: { ...(documentStyles.chapterStyles || {}), [chapterKey]: { ...ownChapterForm, categoryHeaderStyle: raw } },
      });
      return;
    }
    setDocumentStyle({ categoryHeaderStyle: raw });
  };
  // Når BG sidan med den här karaktären? Annars döljs fältet med skälet synligt.
  const bandPaints = sectionPaintsBand(activeBand, { renderer: isTableRenderer ? 'table' : 'cards', isSub });
  const imagelessBand = !isSub && isImagelessSection(activeBand, { renderer: isTableRenderer ? 'table' : 'cards' });
  const grouping = documentStyles?.grouping || {};
  // 🔑 VÄXELN SA "ON" OCH BANDET VAR SVART (Calle 2026-09-11, goatlane +
  // Overlay). Växeln är hennes preferens och ska stå kvar — men utan en bild att
  // visa måste panelen säga det, annars är det kryssrutan som ljög igen.
  const lacksImage = useChapterLacksImage(value, !isSub && !imagelessBand && grouping.showPrimaryImage !== false);
  const setGrouping = (patch) => {
    onSnapshot?.();
    setDocumentStyle({ grouping: { ...grouping, ...patch } });
  };

  // Per-level keys. Sub falls through to Main, Main falls through to the
  // generic header* — same chain CategoryHeader.jsx reads. Lets Vanessa
  // restyle one level without bleeding into the other.
  const prefix = isSub ? 'subGroupHeader' : 'groupHeader';
  const family = isSub
    ? (documentStyles?.subGroupHeaderFontFamily ?? documentStyles?.groupHeaderFontFamily ?? documentStyles?.headerFontFamily ?? documentStyles?.fontFamily ?? 'Arial')
    : (documentStyles?.groupHeaderFontFamily ?? documentStyles?.headerFontFamily ?? documentStyles?.fontFamily ?? 'Arial');
  const size = isSub
    ? (documentStyles?.subGroupHeaderFontSize ?? documentStyles?.groupHeaderFontSize ?? documentStyles?.headerFontSize ?? 13)
    : (documentStyles?.groupHeaderFontSize ?? documentStyles?.headerFontSize ?? 13);
  const color = isSub
    ? (documentStyles?.subGroupHeaderColor ?? documentStyles?.groupHeaderColor ?? documentStyles?.headerColor ?? '#1a1a1a')
    : (documentStyles?.groupHeaderColor ?? documentStyles?.headerColor ?? '#1a1a1a');
  const bg = isSub
    ? (documentStyles?.subGroupHeaderBg ?? documentStyles?.groupHeaderBg ?? '#ffffff')
    : (documentStyles?.groupHeaderBg ?? '#ffffff');

  // Description keys — parallel chain. Null color means "follow title
  // color with 0.7 opacity" (the default), so we show a placeholder
  // value but mark the field empty.
  const descFamily = isSub
    ? (documentStyles?.subGroupHeaderDescFontFamily ?? documentStyles?.groupHeaderDescFontFamily ?? documentStyles?.fontFamily ?? 'Arial')
    : (documentStyles?.groupHeaderDescFontFamily ?? documentStyles?.fontFamily ?? 'Arial');
  const descSize = isSub
    ? (documentStyles?.subGroupHeaderDescFontSize ?? documentStyles?.groupHeaderDescFontSize ?? documentStyles?.fontSize ?? 11)
    : (documentStyles?.groupHeaderDescFontSize ?? documentStyles?.fontSize ?? 11);
  const descColorRaw = isSub
    ? (documentStyles?.subGroupHeaderDescColor ?? documentStyles?.groupHeaderDescColor ?? '')
    : (documentStyles?.groupHeaderDescColor ?? '');
  const descColorShown = descColorRaw || color;

  const setKey = (suffix, val) => { onSnapshot?.(); setDocumentStyle({ [`${prefix}${suffix}`]: val }); };
  // Färgen sidan FAKTISKT ritar: kontrastvakten vänder en oläslig titel mot det
  // som ligger bakom (bandet om det målas, annars pappret). Skiljer de sig säger
  // panelen det, i stället för att visa #ffffff över en mörk titel.
  const shownColor = isSub || !/^#[0-9a-f]{6}$/i.test(color)
    ? color
    : ensureReadable(color, categoryHeaderTextBg({ ...documentStyles, categoryHeaderStyle: activeBand }, false));

  return (
    <div style={{ flex: 1, overflow: 'auto', padding: 16 }}>
      {/* Namnet står redan på domraden ovanför (och nivån i rubrikraden), så
          kroppen upprepar det inte (kort `insp-section-body-declutter`). */}

      {/* ORDNINGEN ÄR OMKASTAD MED FLIT (Calles goatlane-test 2026-09-01).
          Panelen ledde med sektionens PRODUKT-kontroller (Cards/Rows, "Gör
          kapitlet mer") och la bandets egna reglage sist — Calle klickade det
          svarta bandet, läste toppen och drog slutsatsen att "kategori-delen i
          sig" inte gick att styra alls. Det han klickade på var BANDET, så
          bandets egna saker (Presentation · Titel · Bg · Beskrivning) leder,
          och det som gäller produkterna UNDER kapitlet följer efter. Samma
          regel som allt annat: kontrollen bor på objektet man tog i. */}

      {/* Presentation — how this category level is laid out on the page. Moved
          here from the left Layout panel (scope = what you select). Main gets the
          full set; Sub maps to its two real treatments (compact row / divider)
          and writes its own key so it can differ from Main. */}
      <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 6, marginTop: 4 }}>{t('s3Presentation')}</div>
      {/* Fem ord blev fem bilder (Calle 2026-09-02). Samma väljare som
          OMSLAGSSTIL använder, samma nycklar som förut — bara formen byts, så
          Handarbetsgrinden är oberörd. Underkategorins teckningar prefixas
          `sub-` eftersom dess två val ser annorlunda ut än huvudkategorins
          med samma namn. */}
      <LayoutThumbPicker
        kind="section"
        testId={isSub ? 'sub-section-style' : 'section-style'}
        value={isSub ? `sub-${activeBand}` : activeBand}
        options={(isSub ? SUB_SECTION_STYLES : SECTION_STYLES).map((o) => ({
          value: isSub ? `sub-${o.value}` : o.value,
          label: t(o.labelKey),
          // HANDARBETSGRINDENS OMVÄNDNING, tillämpad ärligt: `full-page` kräver
          // en sidbrytning vid varje kapitel, och tabellens paginerare
          // (usePagination) har ingen sådan notion. Att erbjuda valet där hade
          // varit en knapp som inte gör något — Calle mätte exakt det
          // 2026-09-02 på HELA väljaren. Den blockeras i stället för att tigas
          // ihjäl, med skälet synligt på hover.
          disabled: isTableRenderer && o.value === 'full-page',
          title: isTableRenderer && o.value === 'full-page' ? t('elFullPageTableHint') : undefined,
        }))}
        onChange={(v) => setBand(isSub ? v.replace(/^sub-/, '') : v)}
      />
      {/* Tunna kapitel (kort `chapters-thin-pack-rules`, R1): ett bildband är
          förtjänat av volym. Avgörs när sidan ritas, mot kapitlets egna kort per
          rad, så den följer varje layoutbyte. Bara där den gör något: ett
          huvudkapitel med ett bildband, i kort-renderarna. */}
      {!isSub && !isTableRenderer && ['overlay', 'banner', 'editorial'].includes(activeBand) && (
        <div data-thin-chapters style={{ margin: '4px 0 8px' }} title={t('elThinChapters')}>
          <ChromeToggle label={t('elThinChaptersShort')} on={documentStyles?.thinChapterHeader === 'inline'}
            onChange={(v) => { onSnapshot?.(); setDocumentStyle({ thinChapterHeader: v ? 'inline' : 'band' }); }} />
        </div>
      )}
      {ownBand !== undefined && (
        <div data-section-band-chapter-only className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', margin: '2px 0 10px', lineHeight: 1.5 }}>
          {t('elBandChapterOnly')}
        </div>
      )}

      {/* VAD BANDET BÄR — bild och beskrivning på/av (Calle 2026-09-02:
          "ifall bild ska vara inkluderad? ifall Category beskrivning ska vara
          inkluderad?"). Flaggorna bor i `documentStyles.grouping`, alltså
          samma dokumentdata som kapitelindelningen, och gallringen sker där
          grupp-raden BYGGS (CatalogPage) — därför gäller de båda renderarna,
          kort som tabell, utan en vakt per renderare.
          `showPrimaryImage` fanns redan (LayoutPanels "Img"-knapp skrev den);
          det som saknades var en väg hit, till objektet man tog i.
          Beskrivningens flagga är ny och default PÅ — nollregression. */}
      {/* 🔑 EN VÄXEL SOM IGNORERAS TYST ÄR KRYSSRUTAN SOM LJÖG (2026-08-28).
          Tre karaktärer ÄGER sin bildlöshet — det är deras dominanta element
          som gör dem till egna karaktärer. Att låta en bild smyga in där hade
          återskapat exakt "alla bär allt"-felet som gjorde de fyra
          behandlingarna omöjliga att skilja åt. Alltså blockeras växeln, med
          skälet synligt — samma prejudikat som `full-page` i tabell-läget. */}
      {imagelessBand ? (
        <div style={ROW} title={t('elImagelessHint')} data-section-imageless>
          <span className="pl-mono pl-caps" style={LABEL}>{t('elShowImage')}</span>
          <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-4)' }}>{t('elImagelessShort')} ⓘ</span>
        </div>
      ) : (
        <ChromeToggle
          testId="section-show-image"
          label={t('elShowImage')}
          on={grouping.showPrimaryImage !== false}
          onChange={(v) => setGrouping({ showPrimaryImage: v })}
        />
      )}
      {lacksImage && (
        <div data-section-no-image className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', margin: '-4px 0 10px', lineHeight: 1.5 }}>
          {t('elChapterNoImage')}
        </div>
      )}
      <ChromeToggle
        testId="section-show-description"
        label={t('elShowDescription')}
        on={grouping.showDescription !== false}
        onChange={(v) => setGrouping({ showDescription: v })}
      />
      {/* VÄXELN SÄGER "VISA" — MEN VAR SKRIVS DET? (Calle 2026-09-02.)
          Bilden och beskrivningen går redan att byta och skriva: DATA-fliken en
          rad ovanför bär hela CategoryRowInspector (bild, beskrivning, namn).
          Det som saknades var en väg dit FRÅN växeln som talar om dem.
          En LÄNK, aldrig en kopia av redigeringen här: två ytor som skriver
          samma fält är där paritetsdriften föds — samma skäl som
          kategori-kontrollerna inte flyttas tillbaka till vänstermenyn.
          Länken namnger destinationen, så klicket inte känns som en gissning. */}
      {onEditData && (
        <button
          type="button"
          onClick={onEditData}
          data-section-edit-data
          title={`${t('elSectionEditsPre', isSub ? t('elCatHeaderSub') : t('elCatHeaderMain'))} ${t('navTables')} ${t('elSectionEditsPost')}`}
          className="pl-mono"
          style={{
            display: 'block', width: '100%', textAlign: 'left', marginBottom: 10,
            fontSize: 10, color: 'var(--accent)', background: 'transparent',
            border: 0, padding: '2px 0', cursor: 'pointer',
          }}
        >
          {t('elEditCategoryData')}
        </button>
      )}

      <InspFold id="sectionTitle" label={t('s3Title')} state={`${String(family).split(',')[0].replace(/["']/g, '')} ${size}`}>

      <div style={ROW}>
        <span className="pl-mono pl-caps" style={LABEL}>{t('s3Family')}</span>
        <FontPicker value={family} onChange={(v) => setKey('FontFamily', v)} triggerClassName="" triggerStyle={FONT_TRIGGER} />
      </div>

      <div style={ROW}>
        <span className="pl-mono pl-caps" style={LABEL}>{t('s3Size')}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <input type="range" min={8} max={48} value={size}
            onChange={(e) => setKey('FontSize', Number(e.target.value))}
            style={{ flex: 1, accentColor: 'var(--accent)' }} />
          <CommitNumberField min={8} max={72} value={size}
            onCommit={(v) => setKey('FontSize', v)}
            className="pl-mono" style={{ ...FIELD, width: 48, padding: '4px 6px' }} />
        </div>
      </div>

      <div style={ROW}>
        <span className="pl-mono pl-caps" style={LABEL}>{t('s3Color')}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <ColorField value={/^#[0-9a-f]{6}$/i.test(color) ? color : '#1a1a1a'} onChange={(hex) => setKey('Color', hex)} title={t('s3TextColor')} />
          <input value={color} onChange={(e) => setKey('Color', e.target.value)}
            className="pl-mono" style={FIELD} />
          {/* Kontrastvakten vände färgen: en ⓘ, inte ett stycke. */}
          {shownColor !== color && (
            <span data-section-color-flipped title={t('elColorFlipped', shownColor)}
              className="pl-mono" style={{ fontSize: 11, color: 'var(--fg-3)', cursor: 'help', flexShrink: 0 }}>ⓘ</span>
          )}
        </div>
      </div>

      {bandPaints ? (
        <div style={ROW}>
          <span className="pl-mono pl-caps" style={LABEL}>{t('elBg')}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <ColorField value={/^#[0-9a-f]{6}$/i.test(bg) ? bg : '#ffffff'} onChange={(hex) => setKey('Bg', hex)} title={t('s3Background')} />
            <input value={bg} onChange={(e) => setKey('Bg', e.target.value)}
              className="pl-mono" style={FIELD} />
          </div>
        </div>
      ) : (
        <div data-section-no-band style={ROW} title={t('elBandNoBg')}>
          <span className="pl-mono pl-caps" style={LABEL}>{t('elBg')}</span>
          <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-4)' }}>{t('elBandNoBgShort')} ⓘ</span>
        </div>
      )}
      </InspFold>

      <InspFold id="sectionDesc" label={t('s3Description')} state={`${String(descFamily).split(',')[0].replace(/["']/g, '')} ${descSize}`}>

      <div style={ROW}>
        <span className="pl-mono pl-caps" style={LABEL}>{t('s3Family')}</span>
        <FontPicker value={descFamily} onChange={(v) => setKey('DescFontFamily', v)} triggerClassName="" triggerStyle={FONT_TRIGGER} />
      </div>

      <div style={ROW}>
        <span className="pl-mono pl-caps" style={LABEL}>{t('s3Size')}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <input type="range" min={8} max={32} value={descSize}
            onChange={(e) => setKey('DescFontSize', Number(e.target.value))}
            style={{ flex: 1, accentColor: 'var(--accent)' }} />
          <CommitNumberField min={8} max={48} value={descSize}
            onCommit={(v) => setKey('DescFontSize', v)}
            className="pl-mono" style={{ ...FIELD, width: 48, padding: '4px 6px' }} />
        </div>
      </div>

      <div style={ROW}>
        <span className="pl-mono pl-caps" style={LABEL}>{t('s3Color')}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <ColorField value={/^#[0-9a-f]{6}$/i.test(descColorShown) ? descColorShown : '#666666'} onChange={(hex) => setKey('DescColor', hex)} title={t('elDescriptionColor')} />
          <input value={descColorRaw} placeholder={t('elFollowsTitle70')}
            onChange={(e) => setKey('DescColor', e.target.value)}
            className="pl-mono" style={FIELD} />
        </div>
      </div>
      </InspFold>

      {/* Sektionens PRODUKTER — allt nedanför gäller det som visas UNDER
          bandet, inte bandet självt. Rubriken säger det, så gränsen syns. */}
      <InspFold id="sectionProducts" label={t('elSectionProducts')}>
        <SectionFormatControl value={value} onSnapshot={onSnapshot} />
      </InspFold>

      {/* "Gör kapitlet mer →" — kapitlets FORM byts, identiteten rörs aldrig.
          Bara på primära kapitel: underkategorier ärver sitt kapitels form
          (beslut (d), Calle 2026-08-26). */}
      {!isSub && <ChapterFlips value={value} onSnapshot={onSnapshot} folded />}

      {/* DÖLJ RUBRIKERNA (Calle 2026-11-03: "snabbt kunna Hide hela
          category-indelningen"). En knapp, inte en växel: när rubriken försvinner
          försvinner också objektet man står på, så en växel här hade aldrig gått
          att slå på igen. Vägen tillbaka bor i Gruppera efter, och notisen
          säger var. Dölja ≠ avgruppera — ordningen i kapitel står kvar. */}
      <button
        type="button"
        data-section-hide-headers
        onClick={() => {
          setGrouping(isSub ? { showSecondaryHeader: false } : { showPrimaryHeader: false });
          // Nästa steg ÅT henne, inte ett råd: objektet hon stod på finns inte
          // längre, så markeringen flyttas till produktsidorna och Gruppera
          // efter fälls upp — där Rubrik-knappen tar tillbaka dem. Utan det
          // fälldes inspektorn ihop och vägen tillbaka var en text att minnas.
          useCatalogSelectionStore.getState().select('page::page', 'page');
          setTimeout(() => {
            const g = document.getElementById('style-section-groupby');
            if (g && !g.querySelector('[data-groupby-header]')) g.querySelector('button')?.click();
            g?.scrollIntoView?.({ block: 'nearest' });
          }, 80);
          notice(t('elHideHeadersDone'));
        }}
        className="pl-mono"
        style={{
          display: 'block', width: '100%', textAlign: 'left', marginTop: 14,
          fontSize: 10, color: 'var(--fg-3)', background: 'transparent',
          border: 0, padding: '2px 0', cursor: 'pointer',
        }}
      >
        {isSub ? t('elHideSubHeaders') : t('elHideMainHeaders')}
      </button>
    </div>
  );
}

// 🔑 HOPFÄLLD GRUPP SOM MINNS (kort `insp-section-body-declutter`): summaryn
// bär läget ("Lora 22"), så man ser om den är rörd utan att öppna den. Öppet
// läge i useUiPrefsStore.inspectorOpenSections — samma minne som Kortets texter.
function InspFold({ id, label, state, children }) {
  const openMap = useUiPrefsStore((st) => st.inspectorOpenSections);
  const setPref = useUiPrefsStore((st) => st.setPref);
  const open = !!openMap?.[id];
  return (
    <details
      data-insp-section={id}
      open={open}
      onToggle={(e) => { const v = e.currentTarget.open; if (v !== open) setPref('inspectorOpenSections', { ...(openMap || {}), [id]: v }); }}
      style={{ margin: '6px 0 0', borderTop: '1px solid var(--rule)' }}
    >
      <summary className="pl-mono pl-caps" style={{ ...CHROME_HEAD, cursor: 'pointer', listStyle: 'revert', margin: 0, padding: '9px 0' }}>
        {state ? `${label} · ${state}` : label}
      </summary>
      <div style={{ paddingBottom: 8 }}>{children}</div>
    </details>
  );
}

// "Mer": allt som inte behövs för det vanliga, stängt tills man öppnar det.
// Läget minns per panel (samma minne som de andra vikningarna).
function MoreFold({ id, children }) {
  const t = useT();
  const openMap = useUiPrefsStore((st) => st.inspectorOpenSections);
  const setPref = useUiPrefsStore((st) => st.setPref);
  const open = !!openMap?.[id];
  return (
    <details data-insp-more={id} open={open}
      onToggle={(e) => { const v = e.currentTarget.open; if (v !== open) setPref('inspectorOpenSections', { ...(openMap || {}), [id]: v }); }}
      style={{ margin: '12px 0 0', borderTop: '1px solid var(--rule)' }}>
      <summary style={{ cursor: 'pointer', listStyle: 'revert', padding: '9px 0', fontSize: 12, color: 'var(--fg-3)' }}>{t('lookMore')}</summary>
      <div style={{ paddingBottom: 8 }}>{children}</div>
    </details>
  );
}

// Fyra typsnitt som rutor: det som står nu, varumärkets och mallens, sedan
// några lugna förslag. Alla typsnitt finns kvar under Mer.
const FONT_TILE_FALLBACK = ['Playfair Display', 'Inter', 'Cormorant Garamond', 'Lora', 'DM Sans'];
function FontTiles({ value, ds, accent, onPick }) {
  const list = [...new Set([value, ds?.headingFont, ds?.fontFamily, ds?.nameFontFamily, ...FONT_TILE_FALLBACK].filter(Boolean))].slice(0, 4);
  useGoogleFontsLoad(list);
  return (
    <div data-font-tiles style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6, marginBottom: 12 }}>
      {list.map((f) => {
        const on = f === value;
        return (
          <button key={f} type="button" data-font-tile={f} aria-pressed={on} title={f} onClick={() => { if (!on) onPick(f); }}
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, padding: '6px 2px', borderRadius: 6, cursor: 'pointer', background: 'transparent',
              border: `1px solid ${on ? accent : 'var(--rule-2)'}`, boxShadow: on ? `inset 0 0 0 1px ${accent}` : 'none', color: on ? 'var(--fg)' : 'var(--fg-3)', minWidth: 0 }}>
            <span style={{ fontFamily: `'${f}', serif`, fontSize: 18, lineHeight: 1.2, color: 'var(--fg)' }}>Aa</span>
            <span style={{ fontSize: 10, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.split(' ')[0]}</span>
          </button>
        );
      })}
    </div>
  );
}

export function TextBody({ single, extraIds = [], scope, hasOverride, onSnapshot }) {
  const t = useT();
  const documentStyles = useCatalogPageStore((s) => s.documentStyles);
  const overrides = useCatalogPageStore((s) => s.overrides);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);
  const setOverride = useCatalogPageStore((s) => s.setOverride);
  const clearOverride = useCatalogPageStore((s) => s.clearOverride);

  const role = single.role;
  const ids = [single.id, ...extraIds];
  const overridePartial = overrides[single.id] && overrides[single.id].overrides;
  const eff = effectiveControls(role, scope, documentStyles, overridePartial);
  const fields = supportedFields(role, scope);
  const isOverride = scope === 'override';
  const accent = isOverride ? 'var(--warn)' : 'var(--accent)';
  const metaNoGlobal = !isOverride && fields.length === 0;

  // Färgen som RITAS när ingen valt en (kort cat-inspector-follows-the-page):
  // sidan räknar fram en kontrastfärg, så panelen mäter den i DOM:en i stället för
  // att visa rollens grundfärg (#1a1a1a för en vit rubrik på mörk botten).
  const explicitColor = colorIsExplicit(role, scope, documentStyles, overridePartial);
  const [drawnColor, setDrawnColor] = useState(null);
  useEffect(() => {
    if (explicitColor) { setDrawnColor(null); return; }
    const node = document.querySelector(`[data-element-id="${CSS.escape(single.id)}"]`);
    setDrawnColor(node ? cssColorToHex(getComputedStyle(node).color) : null);
  }, [explicitColor, single.id, documentStyles, overrides]);
  const shownColor = !explicitColor && drawnColor ? drawnColor : eff.color;

  const apply = (field, value) => {
    onSnapshot?.();
    if (field === 'fontFamily') preloadAllFonts();
    if (isOverride) {
      const patch = overridePatch(field, value);
      if (patch) ids.forEach((id) => setOverride(id, role, patch));
    } else {
      const patch = globalPatch(role, field, value);
      if (patch) setDocumentStyle(patch); // document-wide — affects all
    }
  };

  const onClear = () => {
    onSnapshot?.();
    ids.forEach((id) => clearOverride(id));
  };

  if (metaNoGlobal) {
    return (
      <div style={{ flex: 1, overflow: 'auto', padding: 20 }}>
        <div style={{ padding: 14, background: 'var(--bg-3)', border: '1px solid var(--rule)', borderLeft: '2px solid var(--warn)' }}>
          <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--warn)', marginBottom: 6 }}>{t('elNoGlobalStyle')}</div>
          <div style={{ fontSize: 12, lineHeight: 1.55, color: 'var(--fg-2)' }}>
            {roleLabel(t, role)} {t('elHasNoDocStylePre')} <span style={{ color: 'var(--warn)' }}>{t('elJustThis')}</span> {t('elOverridePerElement')}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ padding: 16 }}>
        {/* 🔑 DÖRRFORMEN (Calle 2026-12-15, skissen "en modell, två ingångar"):
            typsnitt som rutor, storlek, skiftläge och färg syns; resten bor
            under EN rad Mer. Inget är borttaget, bara undanlagt. */}
        {fields.includes('fontFamily') && (
          <FontTiles value={eff.fontFamily} ds={documentStyles} accent={accent} onPick={(v) => apply('fontFamily', v)} />
        )}
        {fields.includes('sizeVariant') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>{t('elSizeStep')}</span>
            <div style={{ display: 'flex', gap: 4 }}>
              {['S', 'M', 'L'].map((v) => {
                const on = eff.sizeVariant === v;
                return (
                  <button key={v} onClick={() => apply('sizeVariant', v)} className="pl-mono pl-caps"
                    style={{
                      flex: 1, padding: '6px 0', fontSize: 10, cursor: 'pointer',
                      background: on ? accent : 'transparent',
                      color: on ? 'var(--bg)' : 'var(--fg-3)',
                      border: '1px solid ' + (on ? accent : 'var(--rule-2)'),
                      fontWeight: on ? 600 : 400,
                    }}>{v}</button>
                );
              })}
            </div>
          </div>
        )}

        {fields.includes('fontSize') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>{fields.includes('sizeVariant') ? t('elExactPx') : t('s3Size')}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="range" min={6} max={72} value={eff.fontSize}
                onChange={(e) => apply('fontSize', Number(e.target.value))}
                style={{ flex: 1, accentColor: accent }} />
              <CommitNumberField min={6} max={72} value={eff.fontSize}
                onCommit={(v) => apply('fontSize', v)}
                className="pl-mono" style={{ ...FIELD, width: 52 }} />
            </div>
          </div>
        )}

        {/* ── Skiftläge · spärr · opacitet (katalogbrett) ────────────────────
            Sex mallar skrev produktnamnen i VERSALER och ingen kontroll kunde
            ta tillbaka dem. Produktnamnet är hennes DATA, mallens versaler är
            form ovanpå — utan väg tillbaka är det en bugg, inte en stil
            (`tpl-name-transform-control`, spec §9 hål A + S1 + S2).
            Varje kontroll visas bara för de roller vars renderare läser
            nyckeln; priset har ingen transform och får därför ingen ruta. */}
        {fields.includes('transform') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>{t('elTextCase')}</span>
            <div style={{ display: 'flex', gap: 4 }}>
              {TEXT_TRANSFORMS.map((v) => {
                const on = eff.transform === v;
                const label = v === 'none' ? t('elCaseAsWritten') : v === 'uppercase' ? t('elCaseUpper') : t('elCaseTitle');
                return (
                  <button key={v} onClick={() => apply('transform', v)} className="pl-mono"
                    title={label}
                    style={{
                      // nowrap: "Som skrivet" bröts på två rader och gjorde
                      // knapparna 44 px höga (mätt 2026-11-05).
                      flex: 1, padding: '5px 2px', fontSize: 9, cursor: 'pointer', whiteSpace: 'nowrap', overflow: 'hidden',
                      background: on ? accent : 'transparent',
                      color: on ? 'var(--bg)' : 'var(--fg-3)',
                      border: '1px solid ' + (on ? accent : 'var(--rule-2)'),
                      fontWeight: on ? 600 : 400,
                    }}>{label}</button>
                );
              })}
            </div>
          </div>
        )}

        {fields.includes('color') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>{t('s3Color')}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <ColorField value={/^#[0-9a-f]{6}$/i.test(shownColor) ? shownColor : '#000000'} onChange={(hex) => apply('color', hex)} title={t('s3TextColor')} />
              <input value={shownColor} onChange={(e) => apply('color', e.target.value)}
                className="pl-mono" style={FIELD} />
              {!explicitColor && drawnColor && (
                <span className="pl-mono" style={{ fontSize: 10, color: 'var(--fg-4)' }} title={t('elAuto')}>{t('elAuto')}</span>
              )}
            </div>
          </div>
        )}

        <MoreFold id="text-more">
          {fields.includes('fontFamily') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>{t('s3Family')}</span>
            <FontPicker value={eff.fontFamily} onChange={(v) => apply('fontFamily', v)} triggerClassName="" triggerStyle={FONT_TRIGGER} />
          </div>
        )}

        {fields.includes('fontWeight') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>{t('s3Weight')}</span>
            <select className="pl-mono" style={FIELD} value={eff.fontWeight}
              onChange={(e) => apply('fontWeight', e.target.value)}>
              {FONT_WEIGHTS.map((w) => (
                <option key={w.value} value={String(w.value)}>{t(`fw${w.value}`)}</option>
              ))}
            </select>
          </div>
        )}

        {fields.includes('italic') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>{t('s3Italic')}</span>
            <button onClick={() => apply('italic', !eff.italic)} className="pl-mono"
              style={{
                width: 34, height: 28, fontStyle: 'italic', fontSize: 14, cursor: 'pointer',
                background: eff.italic ? accent : 'transparent',
                color: eff.italic ? 'var(--bg)' : 'var(--fg-2)',
                border: '1px solid ' + (eff.italic ? accent : 'var(--rule-2)'),
              }}>I</button>
          </div>
        )}

        {fields.includes('lineHeight') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>{t('s3LineHeight')}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="range" min={0.8} max={2.4} step={0.05} value={eff.lineHeight}
                onChange={(e) => apply('lineHeight', Number(e.target.value))}
                style={{ flex: 1, accentColor: accent }} />
              <span className="pl-mono" style={{ fontSize: 11, width: 32, textAlign: 'right' }}>{Number(eff.lineHeight).toFixed(2)}</span>
            </div>
          </div>
        )}

        {fields.includes('letterSpacing') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>{t('s3Letter')}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="range" min={-3} max={12} step={0.5} value={eff.letterSpacing}
                onChange={(e) => apply('letterSpacing', Number(e.target.value))}
                style={{ flex: 1, accentColor: accent }} />
              <span className="pl-mono" style={{ fontSize: 11, width: 38, textAlign: 'right' }}>{eff.letterSpacing}px</span>
            </div>
          </div>
        )}

        {/* Enheten står UTSKRIVEN: det globala scopet är em/100, "Bara detta"
            skriver px. Två enheter för samma sak får inte konverteras tyst. */}
        {fields.includes('spacing') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>{t('s3Letter')}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="range" min={SPACING_RANGE.min} max={SPACING_RANGE.max} value={eff.spacing}
                onChange={(e) => apply('spacing', Number(e.target.value))}
                style={{ flex: 1, accentColor: accent }} />
              <span className="pl-mono" style={{ fontSize: 11, width: 44, textAlign: 'right' }}>{(eff.spacing / 100).toFixed(2)}em</span>
            </div>
          </div>
        )}

        {fields.includes('opacity') && (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>{t('s3Opacity')}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="range" min={OPACITY_RANGE.min} max={OPACITY_RANGE.max} value={eff.opacity}
                onChange={(e) => apply('opacity', Number(e.target.value))}
                style={{ flex: 1, accentColor: accent }} />
              <span className="pl-mono" style={{ fontSize: 11, width: 44, textAlign: 'right' }}>{eff.opacity}%</span>
            </div>
          </div>
        )}
        {/* KORTETS TEXTER SOM GRUPP, surfad HÄR och inte bara på kortet.
            Mätt 2026-08-27: kortnoden är helt täckt av sina barn — noll punkter
            inne i ett kort träffar `productCard` (elementFromPoint över hela
            ytan). Rollen går alltså knappt att markera med musen, och en
            kontroll som bara bor där finns i praktiken inte. Samma väg som
            CardFeaturedControl redan tar: kortets sak nås genom kortets text.
            Scope-växeln ovanför styr vart det skrivs — Alla = katalogen,
            Bara detta = det här kortet. */}
        {/* Tabellen läser skalan sedan tbl-meta-font-not-read (cellerna får
            rollstilarna, som går via cardTextSizePx; mätt 2026-11-13: 10 → 15 px
            vid 150 %). Villkoret `!== 'table'` dolde alltså en fungerande
            kontroll just där Calle letade (kort catalog-text-size-global). */}
        {CARD_TEXT_ROLES.includes(role) && (
          <CardTextGroup
            scope={scope}
            ds={documentStyles}
            ov={(overrides[cardIdOf(single.id)] && overrides[cardIdOf(single.id)].overrides) || {}}
            setDs={(patch) => setDocumentStyle(patch)}
            setOv={(patch) => ids.forEach((id) => setOverride(cardIdOf(id), 'productCard', patch))}
            onSnapshot={onSnapshot}
            clearBoth={() => {
              onSnapshot?.();
              if (isOverride) ids.forEach((id) => setOverride(cardIdOf(id), 'productCard', { cardTextScale: null, cardTextUniform: null }));
              else setDocumentStyle({ cardTextScale: null, cardTextUniform: null });
            }}
          />
        )}

        {/* The product title is the most guessable place (besides the image) to
            make ONE card bigger — so when a title is selected with "Just this"
            scope, surface the same per-card featured sizes. */}
        {role === 'productName' && isOverride && (
          <>
            <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 10 }}>{t('elCardSize')}</div>
            <div title={t('elFeatureCard', ids.length > 1 ? t('elNSelected', ids.length) : '')} style={{ marginBottom: 12 }}>
              <CardFeaturedControl ids={ids} onSnapshot={onSnapshot} />
            </div>
          </>
        )}

        {/* Kortets delar nås HÄR av samma skäl som Text-gruppen ovanför:
            kortnoden är täckt av sina barn och går knappt att markera. Bara i
            "Alla"-läget — nycklarna är katalogbreda, och en katalogbred växel i
            "Bara detta" hade varit en lögn genom placering. */}
        {CARD_TEXT_ROLES.includes(role) && !isOverride && pickRenderer(documentStyles) !== 'table' && (
          <CardPartsGroup ds={documentStyles} setDs={(patch) => { onSnapshot?.(); setDocumentStyle(patch); }} />
        )}

        </MoreFold>
        {/* Fältets ETIKETT ("NAMN:", "SKU:") bodde här till 2026-11-05. Den är
            dokumentets, inte rollens, och flyttade till Innehåll → Produktinfo,
            bredvid knappen som slår på den (FieldLabelStyle.jsx, kort
            `insp-field-label-next-to-labels`). */}
      </div>

      {isOverride && hasOverride && (
        <div style={{ padding: '14px 16px', borderTop: '1px solid var(--rule)', background: 'rgba(255,138,92,0.05)' }}>
          <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--warn)', marginBottom: 8 }}>{t('elHasOverride', t('elNounElement'))}</div>
          <button onClick={onClear} className="pl-mono pl-caps"
            style={{ fontSize: 10, width: '100%', padding: 8, cursor: 'pointer', background: 'transparent', color: 'var(--warn)', border: '1px solid var(--warn)' }}>
            {t('elClearOverride')}
          </button>
        </div>
      )}

      {/* Stycket "Redigerar den katalogövergripande stilen … växla till Bara detta"
          upprepade räckviddsväljaren och bor nu som title på segmentet på
          domraden (kort `insp-text-body-declutter`). */}
    </div>
  );
}

const IMG_RATIOS = ['1:1', '3:4', '4:3', '16:9'];
// Samma fyra filter som Bilder-dörren (LookDoors FILTERS), samma nycklar.
const IMG_FILTERS = [
  { id: 'none', label: 'lookFilterNone', patch: { photoBW: false, photoSaturation: 100 }, css: 'none' },
  { id: 'bw', label: 'lookFilterBW', patch: { photoBW: true, photoSaturation: 100 }, css: 'grayscale(1)' },
  { id: 'muted', label: 'lookFilterMuted', patch: { photoBW: false, photoSaturation: 60 }, css: 'saturate(.6)' },
  { id: 'vivid', label: 'lookFilterVivid', patch: { photoBW: false, photoSaturation: 130 }, css: 'saturate(1.3)' },
];
const RATIO_CSS = { '1:1': '1 / 1', '3:4': '3 / 4', '4:3': '4 / 3', '16:9': '16 / 9' };
const CSS_RATIO = { '1 / 1': '1:1', '3 / 4': '3:4', '4 / 3': '4:3', '16 / 9': '16:9' };

export function ImageBody({ single, extraIds = [], scope, hasOverride, onSnapshot, onReplaceImage }) {
  const t = useT();
  const documentStyles = useCatalogPageStore((s) => s.documentStyles);
  const overrides = useCatalogPageStore((s) => s.overrides);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);
  const setOverride = useCatalogPageStore((s) => s.setOverride);
  const clearOverride = useCatalogPageStore((s) => s.clearOverride);

  const ids = [single.id, ...extraIds];
  const ov = (overrides[single.id] && overrides[single.id].overrides) || {};
  const isOverride = scope === 'override';
  const accent = isOverride ? 'var(--warn)' : 'var(--accent)';

  // Effective values (override wins when in override scope).
  const ratio = isOverride && ov.aspectRatio
    ? (CSS_RATIO[ov.aspectRatio] || documentStyles.productImageRatio || '3:4')
    : (documentStyles.productImageRatio || '3:4');

  let fx = documentStyles.productImageFocalX ?? 50;
  let fy = documentStyles.productImageFocalY ?? 50;
  if (isOverride && typeof ov.objectPosition === 'string') {
    const m = ov.objectPosition.match(/(-?\d+(?:\.\d+)?)%\s+(-?\d+(?:\.\d+)?)%/);
    if (m) { fx = parseFloat(m[1]); fy = parseFloat(m[2]); }
  }
  const opacity = ov.opacity != null ? Math.round(Number(ov.opacity) * 100) : 100;
  const bw = typeof ov.filter === 'string' && ov.filter.includes('grayscale');
  // The rendered photo URL for the filter-gallery thumbnails. Selection is
  // already DOM-resolved in this app, so reading the live <img> by element-id
  // is consistent and avoids re-deriving the image cascade here. Prefer a
  // replaced image, else the on-canvas <img>'s src.
  const liveSrc = (overrides[single.id] && overrides[single.id].imgSrc)
    || (typeof document !== 'undefined'
      && document.querySelector(`[data-element-id="${single.id}"]`)?.getAttribute('src'))
    || undefined;

  const [cropOpen, setCropOpen] = useState(false);
  const before = () => onSnapshot?.();
  const setGlobal = (patch) => { before(); setDocumentStyle(patch); };
  const setOv = (patch) => { before(); ids.forEach((id) => setOverride(id, single.role, patch)); };

  const onRatio = (v) => {
    if (isOverride) setOv({ aspectRatio: RATIO_CSS[v] });
    else setGlobal({ productImageRatio: v });
  };
  const onFocus = (nx, ny) => {
    if (isOverride) setOv({ objectPosition: `${nx}% ${ny}%` });
    else setGlobal({ productImageFocalX: nx, productImageFocalY: ny });
  };

  // Image SIZE — the lever differs by layout. In Table, it's the literal image
  // column width (px). In the Visual grid there is no per-image width (each
  // image fills its card), so "size" is the column count, inverted: a bigger
  // image ⇒ fewer per row. We surface BOTH on one intuitive Size slider and
  // echo the resulting "/ row" so it ties back to the left Layout panel. This
  // is a catalog-wide layout setting, so it always writes globally (the grid
  // can't make one card a different width without the Featured mechanism).
  const renderer = pickRenderer(documentStyles);
  const isTableLayout = renderer === 'table';
  const cpr = documentStyles.cardsPerRow ?? 3;
  const pis = documentStyles.productImageSize ?? 40;

  // 🔑 DÖRRFORMEN (Calle 2026-12-15): Byt bild och Beskär överst, bildens
  // filter som rutor, storleken, och resten under Mer. Under Alla skriver
  // rutorna katalogens filter (samma nycklar som Bilder-dörren), under Bara den
  // här bildens egen färg.
  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ padding: 16 }}>
        <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
          <button type="button" data-img-replace onClick={() => onReplaceImage?.(single.id, single.role)}
            style={{ flex: '1 1 0', height: 32, borderRadius: 5, cursor: 'pointer', background: 'var(--bg-3)', color: 'var(--fg)', border: '1px solid var(--rule-2)', fontSize: 12 }}>
            {t('elReplaceImage')}
          </button>
          <button type="button" data-img-crop aria-expanded={cropOpen} onClick={() => setCropOpen((o) => !o)}
            style={{ flex: '1 1 0', height: 32, borderRadius: 5, cursor: 'pointer', background: cropOpen ? 'var(--fg)' : 'var(--bg-3)', color: cropOpen ? 'var(--bg)' : 'var(--fg)', border: '1px solid var(--rule-2)', fontSize: 12 }}>
            {t('elCropShort')}
          </button>
        </div>

        {cropOpen && (
          <div data-img-crop-box style={{ padding: '10px 10px 4px', marginBottom: 14, border: '1px solid var(--rule-2)', borderRadius: 6 }}>
        <div style={ROW}>
          <span className="pl-mono pl-caps" style={LABEL}>{t('elRatio')}</span>
          <div style={{ display: 'flex', gap: 4 }}>
            {IMG_RATIOS.map((r) => (
              <button key={r} onClick={() => onRatio(r)} className="pl-mono"
                style={{
                  flex: 1, padding: '5px 0', fontSize: 9, cursor: 'pointer',
                  background: ratio === r ? accent : 'transparent',
                  color: ratio === r ? 'var(--bg)' : 'var(--fg-3)',
                  border: '1px solid ' + (ratio === r ? accent : 'var(--rule-2)'),
                }}>{r}</button>
            ))}
          </div>
        </div>

        <div style={ROW}>
          <span className="pl-mono pl-caps" style={LABEL}>{t('elFocusX')}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input type="range" min={0} max={100} value={fx}
              onChange={(e) => onFocus(Number(e.target.value), fy)}
              style={{ flex: 1, accentColor: accent }} />
            <span className="pl-mono" style={{ fontSize: 11, width: 34, textAlign: 'right' }}>{fx}%</span>
          </div>
        </div>
        <div style={ROW}>
          <span className="pl-mono pl-caps" style={LABEL}>{t('elFocusY')}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input type="range" min={0} max={100} value={fy}
              onChange={(e) => onFocus(fx, Number(e.target.value))}
              style={{ flex: 1, accentColor: accent }} />
            <span className="pl-mono" style={{ fontSize: 11, width: 34, textAlign: 'right' }}>{fy}%</span>
          </div>
        </div>

          </div>
        )}

        {isOverride ? (
          <ImageColorControl
            value={ov.imgColor}
            src={liveSrc}
            templatePreset={documentStyles.photoBW ? 'bw' : 'true'}
            onChange={(c) => setOv({ imgColor: c, filter: bw ? null : ov.filter })}
          />
        ) : (
          <div data-img-filter-tiles style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6, marginBottom: 14 }}>
            {IMG_FILTERS.map((f) => {
              const on = Object.entries(f.patch).every(([k, v]) => (documentStyles[k] ?? (k === 'photoBW' ? false : 100)) === v);
              return (
                <button key={f.id} type="button" data-img-filter={f.id} aria-pressed={on} onClick={() => { if (!on) setGlobal(f.patch); }}
                  style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: 4, borderRadius: 6, cursor: 'pointer', background: 'transparent', minWidth: 0,
                    border: `1px solid ${on ? 'var(--fg)' : 'var(--rule-2)'}`, boxShadow: on ? 'inset 0 0 0 1px var(--fg)' : 'none', color: on ? 'var(--fg)' : 'var(--fg-3)', fontSize: 10 }}>
                  <span style={{ display: 'block', width: '100%', height: 30, borderRadius: 3, background: liveSrc ? `center / cover no-repeat url("${liveSrc}")` : 'linear-gradient(135deg,#c9bfae,#8d7f6a)', filter: f.css }} />
                  <span style={{ maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t(f.label)}</span>
                </button>
              );
            })}
          </div>
        )}

        {isTableLayout ? (
          <div style={ROW}>
            <span className="pl-mono pl-caps" style={LABEL}>{t('s3Size')}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="range" min={24} max={140} step={2} value={pis}
                onChange={(e) => setGlobal({ productImageSize: Number(e.target.value) })}
                style={{ flex: 1, accentColor: 'var(--accent)' }} />
              <span className="pl-mono" style={{ fontSize: 11, width: 42, textAlign: 'right' }}>{pis}px</span>
            </div>
          </div>
        ) : isOverride ? (
          // "Just this" in the visual grid = make THIS card bigger (featured).
          // A single image can't have its own width without spanning cells.
          <>
            <div title={t('elFeatureCard', ids.length > 1 ? t('elNSelected', ids.length) : '')} style={{ marginBottom: 12 }}>
              <CardFeaturedControl ids={ids} onSnapshot={onSnapshot} />
            </div>
          </>
        ) : (
          <>
            <div style={ROW} title={`${t('elCatalogWideGridPre')} ${t('elJustThis')} ${t('elFeatureOneCard')}`}>
              <span className="pl-mono pl-caps" style={LABEL}>{t('lookProductsPerRow')}<HintMark text={`${t('elCatalogWideGridPre')} ${t('elJustThis')} ${t('elFeatureOneCard')}`} /></span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {/* Higher slider = bigger image = fewer columns (value = 7 − cardsPerRow). */}
                <input type="range" min={1} max={6} step={1} value={7 - cpr}
                  onChange={(e) => setGlobal({ cardsPerRow: 7 - Number(e.target.value) })}
                  style={{ flex: 1, accentColor: 'var(--accent)' }} />
                <span className="pl-mono" style={{ fontSize: 11, width: 42, textAlign: 'right' }}>{t('lookPerRow', cpr)}</span>
              </div>
            </div>
          </>
        )}


        {isOverride && (
          <MoreFold id="image-more">
            <div style={ROW}>
              <span className="pl-mono pl-caps" style={LABEL}>{t('s3Opacity')}</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input type="range" min={0} max={100} value={opacity}
                  onChange={(e) => setOv({ opacity: Number(e.target.value) / 100 })}
                  style={{ flex: 1, accentColor: accent }} />
                <span className="pl-mono" style={{ fontSize: 11, width: 34, textAlign: 'right' }}>{opacity}%</span>
              </div>
            </div>
          </MoreFold>
        )}
      </div>

      {isOverride && hasOverride && (
        <div style={{ padding: '14px 16px', borderTop: '1px solid var(--rule)', background: 'rgba(255,138,92,0.05)' }}>
          <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--warn)', marginBottom: 8 }}>{t('elHasOverride', t('elNounImage'))}</div>
          <button onClick={() => { before(); ids.forEach((id) => clearOverride(id)); }} className="pl-mono pl-caps"
            style={{ fontSize: 10, width: '100%', padding: 8, cursor: 'pointer', background: 'transparent', color: 'var(--warn)', border: '1px solid var(--warn)' }}>
            {t('elClearOverride')}
          </button>
        </div>
      )}

      {/* Stycket "Redigerar den katalogövergripande stilen … växla till Bara detta"
          upprepade räckviddsväljaren och bor nu som title på segmentet på
          domraden (kort `insp-text-body-declutter`). */}
    </div>
  );
}

// Cover logo (Front / Back). The brand logo is the default; a swap and a size
// scale ride the SAME per-element override map as product images (imgSrc +
// overrides.logoScale), so no page-context plumbing is needed and undo/persist
// cover it for free. Components render `overrides[id]?.imgSrc || brandLogo` at
// `overrides[id]?.overrides.logoScale`.
export function LogoBody({ single, hasOverride, onSnapshot, onReplaceImage }) {
  const t = useT();
  const overrides = useCatalogPageStore((s) => s.overrides);
  const setOverride = useCatalogPageStore((s) => s.setOverride);
  const clearOverride = useCatalogPageStore((s) => s.clearOverride);

  const entry = overrides[single.id];
  const scale = entry?.overrides?.logoScale ?? 1;
  const swapped = !!entry?.imgSrc;

  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ padding: 16 }}>
        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 10 }}>{t('s3Source')}<HintMark text={swapped ? t('elCustomLogoSet') : t('elShowingBrandLogo')} /></div>
        <button onClick={() => onReplaceImage?.(single.id, 'pageLogo')} title={swapped ? t('elCustomLogoSet') : t('elShowingBrandLogo')} className="pl-mono pl-caps"
          style={{ fontSize: 10, width: '100%', padding: 9, cursor: 'pointer', background: 'transparent', color: 'var(--fg)', border: '1px solid var(--rule-2)' }}>
          {swapped ? t('elReplaceLogo') : t('elUseDifferentLogo')}
        </button>

        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', margin: '16px 0 10px' }}>{t('s3Size')}</div>
        <div style={ROW}>
          <span className="pl-mono pl-caps" style={LABEL}>{t('elScale')}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input type="range" min={50} max={Math.max(220, Math.round(scale * 100))} value={Math.round(scale * 100)}
              onChange={(e) => { onSnapshot?.(); setOverride(single.id, 'pageLogo', { logoScale: Number(e.target.value) / 100 }); }}
              style={{ flex: 1, accentColor: 'var(--warn)' }} />
            <span className="pl-mono" style={{ fontSize: 11, width: 38, textAlign: 'right' }}>{Math.round(scale * 100)}%</span>
          </div>
        </div>

        {/* Loggans färg — för en logga som flyttats ut på ett foto där mallens
            ljus/mörk-val blir oläsligt (Calle 2026-12-03, Studio Argile). */}
        <div style={ROW}>
          <span className="pl-mono pl-caps" style={LABEL}>{t('elLogoTone')}</span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, minWidth: 0 }} data-testid="logo-tone">
            {[['', 'elLogoToneTemplate'], ['light', 'elLogoToneLight'], ['dark', 'elLogoToneDark'], ['original', 'elLogoToneOriginal']].map(([v, k]) => {
              const on = (entry?.overrides?.logoTone || '') === v;
              return (
                <button key={k} onClick={() => { onSnapshot?.(); setOverride(single.id, 'pageLogo', { logoTone: v || null }); }}
                  aria-pressed={on} className="pl-mono pl-caps"
                  style={{ fontSize: 9, padding: '4px 6px', cursor: 'pointer', background: on ? 'var(--fg)' : 'transparent', color: on ? 'var(--bg)' : 'var(--fg-2)', border: '1px solid var(--rule-2)' }}>
                  {t(k)}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {hasOverride && (
        <div style={{ padding: '14px 16px', borderTop: '1px solid var(--rule)', background: 'rgba(255,138,92,0.05)' }}>
          <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--warn)', marginBottom: 8 }}>{t('elLogoCustomised')}</div>
          <button onClick={() => { onSnapshot?.(); clearOverride(single.id); }} className="pl-mono pl-caps"
            style={{ fontSize: 10, width: '100%', padding: 8, cursor: 'pointer', background: 'transparent', color: 'var(--warn)', border: '1px solid var(--warn)' }}>
            {t('elResetBrandLogo')}
          </button>
        </div>
      )}
    </div>
  );
}

// Kortets texter som EN grupp (kort `product-card-typography-scale`).
//
// Calle: "öka text storleken generellt för mina product cards texter, allihopa
// samtidigt, som dom relaterade skillnaderna dom har … eller styra dom alla
// till en och samma size."
//
// A−/A+ skalar ±10 % (samma gest som i Pages/Keynote). "Samma storlek" är ett
// TILLSTÅND, inte en engångsknapp: slår man av det kommer skillnaderna tillbaka.
// Raden längst ned visar de EFFEKTIVA storlekarna, LÄSTA ur resolvern — aldrig
// härledda här (reference_measure_dont_derive).
export function CardTextGroup({ scope, ds, ov, setDs, setOv, onSnapshot, clearBoth }) {
  const t = useT();
  const openMap = useUiPrefsStore((st) => st.inspectorOpenSections);
  const setOpenPref = useUiPrefsStore((st) => st.setPref);
  const openCardText = !!openMap?.cardText;
  const isOverride = scope === 'override';
  const docScale = ds.cardTextScale == null ? 1 : ds.cardTextScale;
  const ownScale = isOverride ? (ov.cardTextScale == null ? 1 : ov.cardTextScale) : docScale;
  const uniform = isOverride
    ? (ov.cardTextUniform !== undefined ? ov.cardTextUniform : ds.cardTextUniform)
    : ds.cardTextUniform;

  const write = (patch) => { onSnapshot?.(); (isOverride ? setOv : setDs)(patch); };
  const bump = (f) => {
    const next = Math.min(2, Math.max(0.5, Math.round(ownScale * f * 100) / 100));
    write({ cardTextScale: next });
  };

  // Effektiva storlekar — samma resolver som renderarna, samma nycklar.
  const eff = scopedCardStyles(ds, isOverride ? { cardTextScale: ov.cardTextScale, cardTextUniform: ov.cardTextUniform } : null);
  const px = (s) => String(s.fontSize || '').replace('px', '');
  const sizes = [
    [t('roleProductName'), px(nameStyle(eff))],
    [t('rolePrice'), px(priceStyle(eff))],
    [t('roleMeta'), px(metaStyle(eff))],
    [t('roleDescription'), px(descStyle(eff))],
  ];

  // 🔑 HOPFÄLLD MED LÄGET I RUBRIKEN (kort `insp-text-body-declutter`). Gruppen
  // används ibland, inte vid varje val, och tog fem rader + en storlekslista i
  // varje textval. Stängd säger summaryn ändå hur det ligger till ("100 %" eller
  // "samma storlek 12 px"), så man vet om den är rörd utan att öppna den. Öppet läge
  // minns (useUiPrefsStore.inspectorOpenSections.cardText).
  const summaryState = uniform != null
    ? t('cardTextSameN', uniform)
    : `${Math.round(ownScale * 100)} %`;
  return (
    <details
      data-insp-card-text
      open={openCardText}
      onToggle={(e) => { const v = e.currentTarget.open; if (v !== openCardText) setOpenPref('inspectorOpenSections', { ...(openMap || {}), cardText: v }); }}
      style={{ margin: '0 0 14px' }}
    >
      <summary className="pl-mono pl-caps" title={pickRenderer(ds) !== 'grid' ? t('elCardPartsGridOnly') : undefined}
        style={{ ...CHROME_HEAD, cursor: 'pointer', listStyle: 'revert', marginBottom: 0 }}>
        {t('cardTextGroupTitle')} <span style={{ color: 'var(--fg-4)', textTransform: 'none' }}>· {summaryState}</span>
      </summary>
      <div style={{ paddingTop: 10 }}>
      <div style={ROW} data-card-text-scale={String(ownScale)}>
        <span className="pl-mono pl-caps" style={LABEL}>{t('cardTextSize')}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button onClick={() => bump(1 / 1.1)} data-card-text="smaller" className="pl-mono"
            style={{ width: 26, height: 24, cursor: 'pointer', background: 'var(--bg-3)', color: 'var(--fg)', border: '1px solid var(--rule-2)', fontSize: 11 }}>A−</button>
          <span className="pl-mono" data-card-text-readout style={{ flex: 1, textAlign: 'center', fontSize: 11, color: 'var(--fg-2)' }}>
            {Math.round(ownScale * 100)}%
          </span>
          <button onClick={() => bump(1.1)} data-card-text="larger" className="pl-mono"
            style={{ width: 26, height: 24, cursor: 'pointer', background: 'var(--bg-3)', color: 'var(--fg)', border: '1px solid var(--rule-2)', fontSize: 13 }}>A+</button>
        </div>
      </div>
      <ChromeSeg
        seg="card-text-uniform"
        label={t('cardTextSame')}
        value={uniform == null ? 'off' : 'on'}
        options={[{ value: 'off', label: t('optOff') }, { value: 'on', label: t('optOn') }]}
        onChange={(v) => write({
          // PÅ startar från namnets effektiva storlek — det är kortets ledande
          // text, och den enda utgångspunkt som inte ser slumpmässig ut.
          cardTextUniform: v === 'on' ? (Number(px(nameStyle(eff))) || 12) : null,
        })}
      />
      {uniform != null && (
        <div style={ROW}>
          <span className="pl-mono pl-caps" style={LABEL}>{t('s3Size')}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input type="range" min={6} max={40} value={uniform}
              onChange={(e) => write({ cardTextUniform: Number(e.target.value) })}
              style={{ flex: 1, accentColor: 'var(--accent)' }} />
            <span className="pl-mono" style={{ fontSize: 11, width: 38, textAlign: 'right' }}>{uniform}px</span>
          </div>
        </div>
      )}
      <div className="pl-mono" data-card-text-sizes style={{ fontSize: 9, color: 'var(--fg-4)', margin: '0 0 10px', lineHeight: 1.6 }}>
        {sizes.map(([n, v]) => `${n} ${v}`).join(' · ')}
      </div>
      {(ownScale !== 1 || uniform != null) && (
        <button onClick={clearBoth} data-card-text="reset" className="pl-mono pl-caps"
          style={{ width: '100%', padding: 6, marginBottom: 14, fontSize: 9, cursor: 'pointer', background: 'transparent', color: 'var(--fg-3)', border: '1px solid var(--rule-2)' }}>
          {t('cardTextReset')}
        </button>
      )}
      </div>
    </details>
  );
}

/**
 * Kortets delar — kickern över namnet och linjen under det.
 *
 * `cardEyebrow` och `cardRule` sattes BARA av Luxury Noir och gick inte att
 * tända någon annanstans; linjens färg, tjocklek och längd HADE kontroller, men
 * bara när linjen redan fanns (`tpl-card-anatomy-toggles`, spec §9 S4).
 *
 * 🔑 SURFAD PÅ KORTETS TEXT, inte bara på kortet. Mätt 2026-08-27: kortnoden är
 * helt täckt av sina barn — noll punkter inne i ett kort träffar `productCard`,
 * så en kontroll som bara bor i CardBody finns i praktiken inte. Samma väg som
 * CardTextGroup och CardFeaturedControl redan tar. Ögonverifierat 2026-08-31:
 * första försöket la den bara i CardBody och gick inte att nå med musen.
 *
 * Skrivs alltid dokumentbrett: delarna är kortmallens anatomi, inte ett enskilt
 * korts undantag. Visas bara i rutnätsläget — PreviewGrid (:397, :443) är enda
 * renderaren som läser nycklarna, och en kontroll vars nyckel den aktiva
 * renderaren ignorerar får inte stå i panelen (Handarbetsgrindens omvändning).
 */
function CardPartsGroup({ ds, setDs }) {
  const t = useT();
  // Utanför rutnätet finns inga delar att styra. Förklaringen (när överraden
  // och linjen syns) var ett synligt stycke i varje textval; den bor nu som
  // title på "Kortets texter" (ui-proffs regel 16: mekanik bakom ⓘ).
  if (pickRenderer(ds) !== 'grid') return null;
  return (
    <>
      <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 10 }}>{t('elCardParts')}</div>
      <ChromeToggle label={t('elCardEyebrow')} on={!!ds.cardEyebrow} onChange={(v) => setDs({ cardEyebrow: v })} />
      <ChromeToggle label={t('elCardRule')} on={!!ds.cardRule} onChange={(v) => setDs({ cardRule: v })} />
      <div className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', margin: '0 0 16px', lineHeight: 1.5 }}>
        {t('elCardPartsHint')}
      </div>
    </>
  );
}

export function CardBody({ single, extraIds = [], scope, hasOverride, onSnapshot }) {
  const t = useT();
  const overrides = useCatalogPageStore((s) => s.overrides);
  const setOverride = useCatalogPageStore((s) => s.setOverride);
  const clearOverride = useCatalogPageStore((s) => s.clearOverride);
  const documentStyles = useCatalogPageStore((s) => s.documentStyles);
  const setDocumentStyle = useCatalogPageStore((s) => s.setDocumentStyle);
  const rows = useTableStore((s) => s.rows);

  const ids = [single.id, ...extraIds];
  const ov = (overrides[single.id] && overrides[single.id].overrides) || {};
  const isOverride = scope === 'override';

  // Linked-product readout — show a representative cell value without
  // re-deriving column semantics (first non-empty, non-image cell).
  const rid = rowIdFromElementId(single.id);
  const row = (rows || []).find((r) => String(r.id) === String(rid));
  const label = row
    ? (row.cells || []).map((c) => (c == null ? '' : String(c).trim()))
        .find((c) => c && !/^https?:|^data:image|\.(png|jpe?g|webp|gif|svg)$/i.test(c)) || t('elRow', rid)
    : t('elRow', rid);

  // I "Alla kort"-läge läses och skrivs dokumentnycklarna; i "Bara detta"
  // kortets egen override. Samma kontroller, två adresser.
  const ds = documentStyles || {};
  const bg = (isOverride ? ov.backgroundColor : ds.cardFillColor) || '#ffffff';
  const borderC = isOverride
    ? ((typeof ov.border === 'string' && (ov.border.match(/#[0-9a-fA-F]{3,8}|rgb[a]?\([^)]+\)/) || [])[0]) || '#e5e7eb')
    : (ds.cardBorderColor || '#e5e7eb');
  const radius = isOverride
    ? (ov.borderRadius != null ? parseFloat(ov.borderRadius) || 0 : 0)
    : (ds.cardRadius ?? 0);
  const pad = isOverride
    ? (ov.padding != null ? parseFloat(ov.padding) || 0 : 0)
    : (ds.cardPadding ?? 0);

  const setOv = (patch) => { onSnapshot?.(); ids.forEach((id) => setOverride(id, 'productCard', patch)); };
  const setDs = (patch) => { onSnapshot?.(); setDocumentStyle(patch); };
  // Ett reglage skriver dit scope-växeln pekar.
  const setFill = (hex) => (isOverride ? setOv({ backgroundColor: hex }) : setDs({ cardFillColor: hex }));
  const setBorder = (hex) => (isOverride ? setOv({ border: `1px solid ${hex}` }) : setDs({ cardBorderColor: hex }));
  const setRadius = (v) => (isOverride ? setOv({ borderRadius: `${v}px` }) : setDs({ cardRadius: Number(v) }));
  const setPad = (v) => (isOverride ? setOv({ padding: `${v}px` }) : setDs({ cardPadding: Number(v) }));
  const clearText = () => {
    onSnapshot?.();
    if (isOverride) ids.forEach((id) => setOverride(id, 'productCard', { cardTextScale: null, cardTextUniform: null }));
    else setDocumentStyle({ cardTextScale: null, cardTextUniform: null });
  };

  return (
    <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ padding: 16 }}>
        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 10 }}>{t('elLinkedProduct')}</div>
        <div style={{ padding: '8px 10px', background: 'var(--bg-3)', border: '1px solid var(--rule-2)', fontSize: 12, color: 'var(--fg)', marginBottom: 16, wordBreak: 'break-word' }}>
          {extraIds.length ? t('elNCardsSelected', ids.length) : label}
        </div>

        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 10 }}>{t('s3Size')}</div>
        <div title={t('elFeatureCard', ids.length > 1 ? t('elNSelected', ids.length) : '')} style={{ marginBottom: 12 }}>
          <CardFeaturedControl ids={ids} onSnapshot={onSnapshot} />
        </div>

        <CardTextGroup scope={scope} ds={ds} ov={ov} setDs={setDs} setOv={setOv} onSnapshot={onSnapshot} clearBoth={clearText} />

        <CardPartsGroup ds={ds} setDs={setDs} />

        <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 10 }}>{isOverride ? t('elCardStyleOverride') : t('elCardStyleAll')}</div>

        {/* LINJEN KRING KORTEN, PÅ KORTET (Calle 2026-11-03: "produktkorten …
            har någon form av divider-linje undertill, som inte alltid går att
            välja bort"). Linjen ÄR `tableBorderStyle` — Aesop Clean och fyra
            andra mallar sätter 'rows', som PreviewCards ritar som en linje under
            varje kort. Kontrollen fanns bara under Produktsidor › Tabellfärger,
            där ingen letar efter något på ett kort. Samma nyckel och samma tre
            värden här, där man tar i kortet. Bara i kortläget: rutnätet och
            uppslaget läser inte nyckeln (Handarbetsgrindens omvändning). */}
        {!isOverride && pickRenderer(ds) === 'cards' && (
          <div data-card-edge>
            <ChromeSeg
              label={t('cardEdge')}
              value={ds.tableBorderStyle || 'cells'}
              options={[
                { value: 'cells', label: t('cardEdgeFrame') },
                { value: 'rows', label: t('cardEdgeBelow') },
                { value: 'none', label: t('cardEdgeNone') },
              ]}
              onChange={(v) => setDs({ tableBorderStyle: v })}
            />
          </div>
        )}

        <div style={ROW}>
          <span className="pl-mono pl-caps" style={LABEL}>{t('s3Fill')}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <ColorField value={/^#[0-9a-f]{6}$/i.test(bg) ? bg : '#ffffff'} onChange={setFill} title={t('elCardFill')} />
            <input value={bg} onChange={(e) => setFill(e.target.value)}
              className="pl-mono" style={FIELD} />
          </div>
        </div>

        <div style={ROW}>
          <span className="pl-mono pl-caps" style={LABEL}>{t('s3Border')}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <ColorField value={/^#[0-9a-f]{6}$/i.test(borderC) ? borderC : '#e5e7eb'} onChange={setBorder} title={t('elCardBorder')} />
            <input value={borderC} onChange={(e) => setBorder(e.target.value)}
              className="pl-mono" style={FIELD} />
          </div>
        </div>

        <div style={ROW}>
          <span className="pl-mono pl-caps" style={LABEL}>{t('s3Radius')}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input type="range" min={0} max={32} value={radius}
              onChange={(e) => setRadius(e.target.value)}
              style={{ flex: 1, accentColor: 'var(--warn)' }} />
            <span className="pl-mono" style={{ fontSize: 11, width: 38, textAlign: 'right' }}>{radius}px</span>
          </div>
        </div>

        <div style={ROW}>
          <span className="pl-mono pl-caps" style={LABEL}>{t('s3Padding')}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input type="range" min={0} max={40} value={pad}
              onChange={(e) => setPad(e.target.value)}
              style={{ flex: 1, accentColor: 'var(--warn)' }} />
            <span className="pl-mono" style={{ fontSize: 11, width: 38, textAlign: 'right' }}>{pad}px</span>
          </div>
        </div>
      </div>

      {hasOverride && (
        <div style={{ padding: '14px 16px', borderTop: '1px solid var(--rule)', background: 'rgba(255,138,92,0.05)' }}>
          <div className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--warn)', marginBottom: 8 }}>{t('elHasOverride', t('elNounCard'))}</div>
          <button onClick={() => { onSnapshot?.(); ids.forEach((id) => clearOverride(id)); }} className="pl-mono pl-caps"
            style={{ fontSize: 10, width: '100%', padding: 8, cursor: 'pointer', background: 'transparent', color: 'var(--warn)', border: '1px solid var(--warn)' }}>
            {t('elClearOverride')}
          </button>
        </div>
      )}
    </div>
  );
}
