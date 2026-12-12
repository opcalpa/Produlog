import { useState, useRef, useCallback, useEffect } from 'react';
import { HomeLogo } from '../common/Logo';
import { useNavigate } from 'react-router-dom';
import useTableStore from '../../store/useTableStore';
import useImageStore from '../../store/useImageStore';
import useUiPrefsStore from '../../store/useUiPrefsStore';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useProfileStore from '../../store/useProfileStore';
import { CATALOG_TEMPLATES, mapTemplateToDocumentStyles } from '../../data/catalogTemplates';
import { templatePreviewStyles } from '../catalog/templatePreview';
import { trackActivation, FUNNEL } from '../../lib/activation';
import {
  defaultHeaders as sampleHeaders,
  defaultRows as sampleRows,
  defaultCategoryImages,
  defaultCategoryDescriptions,
} from '../../data/sampleData';
import { sampleImageFolders } from '../../data/sampleImages';
import { parseCSV } from '../../utils/csv';
import { importProductsForReview, importProductsFromUrl, parseFeedText, brandFromTable, importErrorText, hostFromInput } from '../../lib/feedImport';
import { pickBrandName } from '../../lib/brandNameGuess';
import { SELECT_ALL_ON_FOCUS } from '../../lib/selectOnFocus';

// En butik vi mätt fungerar från servern (9 dec: 8,1 s, alla bilder, pris).
const TRY_SHOP = 'sandqvist.com';
import { captureSiteDesign, importWithFloor, noteImportSource, resolveDesignFont } from '../../lib/brandIngest';
import { applyBrandLook } from '../../lib/startTemplate';
import { adoptSiteLogo, adoptSiteColours, adoptSiteFonts, seedPageHeader, adoptSiteCoverImage, rememberSiteImages, fetchSiteStory, adoptSiteStoryAndContact, releasePreviousImport } from '../../lib/afterImport';
import useGuestModal from '../../store/useGuestModal';
import { startOwnStoreBrand } from '../../lib/guestBrands';
import { specialPageHasContent } from '../../lib/specialPageContent';
import { inferColumnTypes } from '../../utils/inferColumnTypes';
import { mirrorCsvImagesToLibrary } from '../../utils/mirrorCsvImages';
import { resolveVibe } from '../../agent/vibeRules';
import { CURATED_PALETTES } from '../../data/palettes';
import { STYLE_PRESETS, applyStylePreset } from '../../lib/onboardingStyle';
import { readSite, presetForSite, siteStyleTraits } from '../../lib/coverSignals';
import { getDemoOnboardingSample } from '../../data/demoOnboardingSample';
import generateCatalog from '../../agent/generateCatalog';
import { buildIngestPlan, applyIngestPlan, readDroppedItems, readDirectoryFileList } from '../../agent/ingestFolder';
import { collectSkus, matchImagesToSkus, suggestImageMatches } from '../../lib/autoLinkImages';
import { SKU_PATTERNS, NAME_PATTERNS } from '../../utils/cardColumns';
import VerifyImagesStep from './VerifyImagesStep';
import { interpretAllPdfs, productsToTable } from '../../lib/interpretDocument';
import useGenerationStore from '../../store/useGenerationStore';
import ColumnReviewStep from './ColumnReviewStep';
import { useT } from '../../i18n/useI18n';

// 🔑 INTE type="url". Vi BER folk skriva "tekla.com" — och `type="url"` kräver
// ett schema, så fältet står som ogiltigt (`Ange en webbadress`) hela tiden
// någon skriver precis det vi bad om. Mätt på iPhone-viewport 2026-08-25:
// checkValidity() = false för "tekla.com". Det fungerar i dag bara för att vi
// aldrig frågar webbläsaren om giltighet — en form-wrapper eller en :invalid-
// regel hade tystat dörren utan att någon förstod varför.
//
// `inputMode="url"` ger ändå mobiltangentbordet med .com och /, och de tre
// av-flaggorna hindrar att telefonen versaliserar eller rättstavar en domän.
const URL_FIELD_PROPS = {
  type: 'text',
  inputMode: 'url',
  autoCapitalize: 'off',
  autoCorrect: 'off',
  spellCheck: false,
  // Hela adressen markeras vid fokus, så en ny adress ersätter den förra (bugg 7).
  ...SELECT_ALL_ON_FOCUS,
};


// `looksLikeFeedUrl` och kaskaden feed↔butik bodde här tills 2026-08-25. De
// flyttade till src/lib/feedImport.js när Kaisa, editorn och landningssidan
// också började behöva dem — se `importProductsFromUrl`.
//
// `brandFromTable` FÖRIFYLLER varumärkesfältet i stället för att skickas förbi
// UI:t — användaren ska se vad katalogen kommer heta och kunna ändra det. En
// tyst härledning är samma sorts osynliga val som identitets-läckan i
// sample-startern var.

// Värdnamnet ur en feed-adress, att kvittera med. En hel feed-URL är ofta 150
// tecken signerad querystring — "shop.example.com" är det användaren känner
// igen som sitt. Faller tillbaka på råtexten om den inte går att tolka.
function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return String(url || ''); }
}

// Betyget (2026-11-26): under THIN_MIN produkter MED BILD är importen för tunn
// för en katalog och ges ett ärligt besked i stället. Stutterheim (6 av 6, hela
// sortimentet) klarar sig; en parkerad domän med 1 produkt utan bild gör det inte.
const THIN_MIN = 4;
// Hur länge en inklistrad butik väntar på sajtavläsningen innan katalogen
// öppnas ändå. Mätt 2026-11-30: avläsningen tar 8–35 s (Johan & Nyström ~8,
// Djerf ~10, L:a Bruket 34). Hinner den: logga, färger OCH stil från start.
// Hinner den inte: katalogen öppnas, och loggan och färgerna läggs på när de
// kommer (sen bindning); stilen byts aldrig i efterhand. Under väntan visar
// rutan ett levande kvitto. 12 s är min bedömning av vad en besökare väntar.
const AUTO_GENERATE_MAX_WAIT_MS = 12000;
function rowsWithImage(headers, rows) {
  const cols = (headers || [])
    .map((h, i) => ({ h, i }))
    .filter(({ h }) => /image/i.test(h?.type || '') || /^(bild|image|images|bilder|image ?url|image_link|fler bilder)$/i.test(String(h?.name || '').trim()))
    .map(({ i }) => i);
  if (!cols.length) return 0;
  return (rows || []).filter((r) => cols.some((i) => String(r?.cells?.[i] ?? '').trim())).length;
}

// De första N produktbilderna (en per produkt) för den tänkande skärmen.
// Samma bildkolumner som betyget räknar; en cell kan bära flera adresser.
function firstImages(headers, rows, n) {
  const cols = (headers || [])
    .map((h, i) => ({ h, i }))
    .filter(({ h }) => /image/i.test(h?.type || '') || /^(bild|image|images|bilder|image ?url|image_link|fler bilder)$/i.test(String(h?.name || '').trim()))
    .map(({ i }) => i);
  const out = [];
  for (const r of rows || []) {
    if (out.length >= n) break;
    for (const i of cols) {
      const m = String(r?.cells?.[i] ?? '').match(/https?:\/\/[^\s,|]+/);
      if (m && !out.includes(m[0])) { out.push(m[0]); break; }
    }
  }
  return out;
}

// Products the verifying dialog can link images to = rows with a SKU (the
// association the catalog renders by). name via the shared NAME_PATTERNS.
function buildMatchProducts(headers, rows) {
  const skuIdx = (headers || []).findIndex((h) => h?.name && SKU_PATTERNS.test(h.name));
  if (skuIdx < 0) return [];
  const nameIdx = (headers || []).findIndex((h) => h?.name && NAME_PATTERNS.test(h.name));
  return (rows || [])
    .map((r) => ({
      rowId: r.id,
      name: nameIdx >= 0 ? String(r.cells?.[nameIdx] ?? '').trim() : '',
      sku: String(r.cells?.[skuIdx] ?? '').trim(),
    }))
    .filter((p) => p.sku);
}

/* =========================================================================
   First-run onboarding — Direction B (Instrument), 4 steps.
   Ported from Design/20260518/handoff/surfaces/onboarding.html.
   Role → Industry → Data → Template. Left = question, right = live preview.
   The Data step keeps the real CSV-review / sample / blank wiring and the
   Template step keeps CATALOG_TEMPLATES + mapTemplateToDocumentStyles.
   ========================================================================= */

// Labels/descriptions carry i18n keys (resolved via t() at render) so the whole
// onboarding respects the language toggle. The demo brand *samples* below stay as
// proper nouns (real Swedish brand names) — they are preview content, not UI copy.
const STEPS = [
  { id: 'role', labelKey: 'obStepRole', n: 1 },
  { id: 'industry', labelKey: 'obStepIndustry', n: 2 },
  { id: 'data', labelKey: 'obStepData', n: 3 },
  { id: 'template', labelKey: 'obStepTemplate', n: 4 },
];

const ROLES = [
  { id: 'founder', labelKey: 'obRoleFounder', descKey: 'obRoleFounderDesc' },
  { id: 'designer', labelKey: 'obRoleDesigner', descKey: 'obRoleDesignerDesc' },
  { id: 'agency', labelKey: 'obRoleAgency', descKey: 'obRoleAgencyDesc' },
  { id: 'team', labelKey: 'obRoleTeam', descKey: 'obRoleTeamDesc' },
  { id: 'other', labelKey: 'obRoleOther', descKey: 'obRoleOtherDesc' },
];

const INDUSTRIES = [
  { id: 'fashion', labelKey: 'obIndustryFashion', count: 142, sample: { name: 'Maja Linen Studio', city: 'Falkenberg', accent: '#c47a4a', tagline: 'Heritage linen, woven slowly.' } },
  { id: 'home', labelKey: 'obIndustryHome', count: 89, sample: { name: 'Studio Nord', city: 'Stockholm', accent: '#345b7a', tagline: 'Quiet objects for the room.' } },
  { id: 'lighting', labelKey: 'obIndustryLighting', count: 31, sample: { name: 'Nordbrenn', city: 'Stockholm', accent: '#b78a3d', tagline: 'Brass, ceramic, patience.' } },
  { id: 'ceramics', labelKey: 'obIndustryCeramics', count: 24, sample: { name: 'Studio Argile', city: 'Marseille', accent: '#7c4a2b', tagline: 'Earth, thumbed by hand.' } },
  { id: 'food', labelKey: 'obIndustryFood', count: 18, sample: { name: 'Halland Bryggeri', city: 'Halmstad', accent: '#9c5328', tagline: 'Cask-aged, locally hopped.' } },
  { id: 'other', labelKey: 'obIndustryOther', count: null, sample: { name: 'Your studio', city: 'Wherever', accent: '#d4ed1f', tagline: 'You name it.' } },
];

/* Mini catalog preview for the template cards — renders the real template
   styles so the choice is honest. */
function MiniTemplatePreview({ styles: s }) {
  const isDark = (hex) => {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return (r * 299 + g * 587 + b * 114) / 1000 < 128;
  };
  const dark = isDark(s.bgColor);
  const imgBg = dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';
  // Var `s.imageStyle === 'rounded' ? '3px' : '1px'`. Ingen mall satte 'rounded'
  // och INGEN renderare läser imageStyle, så grenen gav alltid 1px och nyckeln
  // är struken (tpl-thumbnail-truth).
  const br = '1px';
  return (
    <div style={{ width: '100%', aspectRatio: '3 / 4', overflow: 'hidden', position: 'relative', backgroundColor: s.bgColor, padding: '10px 9px 8px' }}>
      <div style={{ fontFamily: `"${s.headingFont}", serif`, fontSize: '11px', fontWeight: 700, color: s.headingColor, letterSpacing: s.headingFont === 'Bebas Neue' || s.headingFont === 'Archivo Black' ? '1px' : '-0.01em', textTransform: s.headingFont === 'Bebas Neue' || s.headingFont === 'Archivo Black' ? 'uppercase' : 'none', lineHeight: 1.1, marginBottom: '5px' }}>
        Collection
      </div>
      <div style={{ height: '1px', width: '16px', backgroundColor: s.accentColor, marginBottom: '5px' }} />
      <div style={{ backgroundColor: s.tableHeaderBg, border: `0.5px solid ${s.tableBorderColor}`, padding: '2px 4px', marginBottom: '1px' }}>
        <div style={{ fontFamily: `"${s.fontFamily}", sans-serif`, fontSize: '5px', fontWeight: 600, color: s.tableHeaderColor, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
          Product
        </div>
      </div>
      {[0, 1].map((i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 3, backgroundColor: i % 2 === 1 ? s.tableStripeBg : 'transparent', borderLeft: `0.5px solid ${s.tableBorderColor}`, borderRight: `0.5px solid ${s.tableBorderColor}`, borderBottom: `0.5px solid ${s.tableBorderColor}`, padding: '3px 4px' }}>
          <div style={{ width: '7px', height: '7px', backgroundColor: imgBg, borderRadius: br, flexShrink: 0 }} />
          <div style={{ fontFamily: `"${s.fontFamily}", sans-serif`, fontSize: '5px', color: s.color }}>{['Silk Blazer', 'Linen Trouser'][i]}</div>
        </div>
      ))}
      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '2px', backgroundColor: s.accentColor, opacity: 0.8 }} />
    </div>
  );
}

function TopBar({ onSkip }) {
  const t = useT();
  return (
    <div style={{ height: 48, background: 'var(--bg-2)', borderBottom: '1px solid var(--rule)', display: 'flex', alignItems: 'center', padding: '0 24px', gap: 12, flexShrink: 0 }}>
      <HomeLogo height={26} />
      <span className="pl-mono pl-caps pl-fg-3" style={{ fontSize: 9, padding: '3px 6px', border: '1px solid var(--rule)', marginLeft: 6 }}>{t('obWelcomeBadge')}</span>
      <span style={{ flex: 1 }} />
      <button onClick={onSkip} className="pl-btn pl-btn-caps pl-fg-3" style={{ fontSize: 10 }}>{t('obSkipSetup')}</button>
    </div>
  );
}

function ProgressRail({ step }) {
  const t = useT();
  const pct = ((step + 1) / STEPS.length) * 100;
  return (
    <div style={{ background: 'var(--bg-2)', borderBottom: '1px solid var(--rule)', padding: '16px 24px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 10 }}>
        {STEPS.map((s, i) => (
          <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              className="pl-mono pl-caps"
              style={{
                fontSize: 9,
                padding: '3px 8px',
                whiteSpace: 'nowrap',
                background: i === step ? 'var(--accent)' : 'transparent',
                border: i === step ? '1px solid var(--accent)' : '1px solid var(--rule-2)',
                color: i < step ? 'var(--fg-3)' : i === step ? 'var(--bg)' : 'var(--fg-4)',
                fontWeight: i === step ? 600 : 400,
              }}
            >
              {i < step ? '✓' : String(s.n).padStart(2, '0')} · {t(s.labelKey)}
            </span>
            {i < STEPS.length - 1 && <span style={{ color: 'var(--fg-4)', fontSize: 9 }}>—</span>}
          </div>
        ))}
        <span style={{ flex: 1 }} />
        <span className="pl-mono pl-caps pl-fg-3" style={{ fontSize: 9 }}>{t('obPercentComplete', Math.round(pct))}</span>
      </div>
      <div style={{ height: 2, background: 'var(--rule)', position: 'relative' }}>
        <div style={{ height: '100%', background: 'var(--accent)', width: pct + '%', transition: 'width 0.4s cubic-bezier(0.16, 1, 0.3, 1)' }} />
      </div>
    </div>
  );
}

function StepHeader({ kicker, title, body }) {
  return (
    <div style={{ marginBottom: 36 }}>
      <div className="pl-section-header" style={{ marginBottom: 18 }}>§ {kicker}</div>
      <h1 className="pl-display" style={{ fontSize: 52, margin: '0 0 16px' }}>{title}</h1>
      <p className="pl-fg-2" style={{ fontSize: 16, lineHeight: 1.55, fontWeight: 300, margin: 0, maxWidth: 480 }}>{body}</p>
    </div>
  );
}

function RoleStep({ role, setRole }) {
  const t = useT();
  return (
    <>
      <StepHeader
        kicker={t('obRoleKicker')}
        title={<>{t('obRoleTitleA')}<span className="pl-acid">{t('obRoleTitleHi')}</span>{t('obRoleTitleB')}</>}
        body={t('obRoleBody')}
      />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {ROLES.map((r) => (
          <button
            key={r.id}
            onClick={() => setRole(r.id)}
            style={{ padding: '16px 18px', border: '1px solid ' + (role === r.id ? 'var(--accent)' : 'var(--rule)'), background: role === r.id ? 'rgba(212,237,31,0.05)' : 'var(--bg-2)', textAlign: 'left', cursor: 'pointer', transition: 'all 0.18s' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, marginBottom: 6 }}>
              <span className="pl-display" style={{ fontSize: 18, fontWeight: 600, letterSpacing: '-0.02em', lineHeight: 1.15, color: role === r.id ? 'var(--accent)' : 'var(--fg)' }}>{t(r.labelKey)}</span>
              {role === r.id && <span className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--accent)', whiteSpace: 'nowrap' }}>{t('obSelected')}</span>}
            </div>
            <div className="pl-fg-2" style={{ fontSize: 13, lineHeight: 1.5 }}>{t(r.descKey)}</div>
          </button>
        ))}
      </div>
    </>
  );
}

function IndustryStep({ industry, setIndustry }) {
  const t = useT();
  return (
    <>
      <StepHeader
        kicker={t('obIndustryKicker')}
        title={<>{t('obIndustryTitleA')}<span className="pl-acid">{t('obIndustryTitleHi')}</span>{t('obIndustryTitleB')}</>}
        body={t('obIndustryBody')}
      />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {INDUSTRIES.map((it) => (
          <button
            key={it.id}
            onClick={() => setIndustry(it.id)}
            style={{ padding: '16px 18px', border: '1px solid ' + (industry === it.id ? 'var(--accent)' : 'var(--rule)'), background: industry === it.id ? 'rgba(212,237,31,0.05)' : 'var(--bg-2)', textAlign: 'left', cursor: 'pointer', transition: 'all 0.18s' }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ width: 28, height: 28, background: it.sample.accent, display: 'inline-block' }} />
              {it.count != null && <span className="pl-mono pl-caps pl-fg-4" style={{ fontSize: 9 }}>{t('obBrandsCount', it.count)}</span>}
            </div>
            <div className="pl-display" style={{ fontSize: 17, fontWeight: 600, lineHeight: 1.15, color: industry === it.id ? 'var(--accent)' : 'var(--fg)' }}>{t(it.labelKey)}</div>
            <div className="pl-mono pl-caps pl-fg-3" style={{ fontSize: 9, marginTop: 4 }}>{t('obSamplePrefix', it.sample.name)}</div>
          </button>
        ))}
      </div>
    </>
  );
}

function DataStep({ choice, setChoice, industry, onBrowseCsv, onCsvFile, onFeedUrl, feedState }) {
  const t = useT();
  const itName = INDUSTRIES.find((i) => i.id === industry)?.sample?.name || t('obSampleBrandFallback');
  const [dragOver, setDragOver] = useState(false);
  const [feedUrl, setFeedUrl] = useState('');
  const cards = [
    { id: 'sample', glyph: '✓', accentGlyph: true, title: t('obDataSampleTitle'), body: t('obDataSampleBody', itName), recommended: true },
    { id: 'csv', glyph: '↑', title: t('obDataCsvTitle'), body: t('obDataCsvBody') },
    // Fjärde ytterdörren. Den täcker Shopify, Woo, Wix, Squarespace m.fl. på
    // en gång, eftersom alla som annonserar på Google eller Meta redan HAR en
    // feed — och den kräver varken inloggning hos plattformen eller att vi
    // ber någon om lov.
    { id: 'feed', glyph: '⟳', title: t('obDataFeedTitle'), body: t('obDataFeedBody') },
    { id: 'blank', glyph: '○', title: t('obDataBlankTitle'), body: t('obDataBlankBody') },
  ];
  return (
    <>
      <StepHeader
        kicker={t('obDataKicker')}
        title={<>{t('obDataTitleA')}<span className="pl-acid">{t('obDataTitleHi')}</span>{t('obDataTitleB')}</>}
        body={t('obDataBody', itName)}
      />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {cards.map((c) => (
          <button
            key={c.id}
            onClick={() => setChoice(c.id)}
            style={{ padding: 20, border: '1.5px solid ' + (choice === c.id ? 'var(--accent)' : 'var(--rule)'), background: choice === c.id ? 'rgba(212,237,31,0.05)' : 'var(--bg-2)', textAlign: 'left', position: 'relative', cursor: 'pointer', transition: 'all 0.18s' }}
          >
            {c.recommended && <span className="pl-chip acid" style={{ position: 'absolute', top: 14, right: 14 }}>{t('obRecommended')}</span>}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
              <span style={{ width: 36, height: 36, border: '1px solid ' + (c.accentGlyph ? 'var(--accent)' : 'var(--fg-3)'), color: c.accentGlyph ? 'var(--accent)' : 'var(--fg-3)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--mono)' }}>{c.glyph}</span>
              <div className="pl-display" style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.025em', lineHeight: 1.15 }}>{c.title}</div>
            </div>
            <div className="pl-fg-2" style={{ fontSize: 14, lineHeight: 1.55 }}>{c.body}</div>
          </button>
        ))}
        {/* Visible upload surface — Continue used to silently pop the OS file
            dialog, which reads as "nothing happened" (cowork R2 fynd 2). */}
        {choice === 'csv' && (
          <div
            onClick={onBrowseCsv}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => { e.preventDefault(); setDragOver(false); onCsvFile?.(e.dataTransfer.files?.[0]); }}
            style={{
              marginTop: 2, padding: '26px 20px', textAlign: 'center', cursor: 'pointer',
              border: '1.5px dashed ' + (dragOver ? 'var(--accent)' : 'var(--rule-2)'),
              background: dragOver ? 'rgba(212,237,31,0.05)' : 'var(--bg-2)',
              transition: 'all 0.18s',
            }}
          >
            <div className="pl-mono" style={{ fontSize: 18, marginBottom: 6, color: 'var(--accent)' }}>↑</div>
            <div style={{ fontSize: 13 }}>{t('obDropSpreadsheetA')}<span className="pl-acid">{t('obChooseFile')}</span></div>
            <div className="pl-fg-3" style={{ fontSize: 11, marginTop: 4 }}>{t('obCsvHint')}</div>
          </div>
        )}

        {/* Samma resonemang som CSV-släppytan ovan: valet ensamt får inte se ut
            som att ingenting hände. Adressfältet visas direkt under kortet. */}
        {choice === 'feed' && (
          <div style={{ marginTop: 2, padding: '20px', border: '1.5px dashed var(--rule-2)', background: 'var(--bg-2)' }}>
            <div className="pl-fg-3" style={{ fontSize: 11, marginBottom: 10, lineHeight: 1.5 }}>
              {t('obFeedHint')}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <input
                {...URL_FIELD_PROPS}
                value={feedUrl}
                onChange={(e) => setFeedUrl(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !feedState?.loading) { e.preventDefault(); onFeedUrl?.(feedUrl); } }}
                placeholder={t('obStorePlaceholder')}
                className="pl-input pl-mono"
                style={{ flex: '1 1 200px', minWidth: 0, padding: '10px 12px', fontSize: 12 }}
              />
              <button
                type="button"
                onClick={() => onFeedUrl?.(feedUrl)}
                disabled={feedState?.loading || !feedUrl.trim()}
                className="pl-mono pl-caps"
                style={{
                  padding: '10px 16px', fontSize: 11, border: '1px solid var(--accent)',
                  color: feedState?.loading || !feedUrl.trim() ? 'var(--fg-3)' : 'var(--accent)',
                  background: 'transparent',
                  cursor: feedState?.loading || !feedUrl.trim() ? 'default' : 'pointer',
                  opacity: feedState?.loading || !feedUrl.trim() ? 0.5 : 1,
                }}
              >
                {feedState?.loading ? t('obFeedFetching') : t('obFeedFetch')}
              </button>
            </div>
            {/* Samma arbetsindikator som gästens startsida (paritet). */}
            {feedState?.loading && (
              <>
                <div className="pl-progress-track" data-import-progress aria-hidden="true"><span /></div>
                <p className="pl-mono" role="status" style={{ fontSize: 11, color: 'var(--fg-2)', marginTop: 8, lineHeight: 1.5 }}>
                  {feedState.phase === 'render' ? t('obListingRendering') : t('obImportReading')}
                </p>
              </>
            )}
            {feedState?.error && (
              <p className="pl-mono" role="alert" style={{ fontSize: 11, color: 'var(--bad)', marginTop: 10, lineHeight: 1.5 }}>
                {feedState.error}
              </p>
            )}
          </div>
        )}
      </div>
    </>
  );
}

function TemplateStep({ template, setTemplate }) {
  const t = useT();
  // "Describe the vibe → we pick the layout." Additive shortcut on top of the
  // manual cards: reuses the headless engine's deterministic vibe→template
  // brain (resolveVibe, 0 credits, no LLM). Picking a card by hand still works.
  const [vibeText, setVibeText] = useState('');
  const [pick, setPick] = useState(null); // { name, matched } of last vibe pick
  const applyVibe = () => {
    const text = vibeText.trim();
    if (!text) return;
    const r = resolveVibe(text);
    setTemplate(r.template);
    setPick({ name: r.template.name, matched: r.matched });
  };
  return (
    <>
      <StepHeader
        kicker={t('obTemplateKicker')}
        title={<>{t('obTemplateTitleA')}<span className="pl-acid">{t('obTemplateTitleHi')}</span>{t('obTemplateTitleB')}</>}
        body={t('obTemplateBody')}
      />
      <div style={{ marginBottom: 22, padding: 16, border: '1px solid var(--rule)', background: 'var(--bg-2)' }}>
        <div className="pl-mono pl-caps pl-fg-3" style={{ fontSize: 9, marginBottom: 8 }}>{t('obVibePickLabel')}</div>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            value={vibeText}
            onChange={(e) => setVibeText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') applyVibe(); }}
            placeholder={t('obVibePlaceholder')}
            style={{ flex: 1, fontSize: 13, padding: '10px 12px', background: 'var(--bg)', border: '1px solid var(--rule-2)', color: 'var(--fg)', fontFamily: 'inherit' }}
          />
          <button onClick={applyVibe} className="pl-btn pl-btn-acid pl-btn-caps" style={{ fontSize: 10, whiteSpace: 'nowrap' }}>{t('obPickForMe')}</button>
        </div>
        {pick && (
          <div className="pl-mono pl-fg-3" style={{ fontSize: 10, marginTop: 10 }}>
            → <span style={{ color: 'var(--accent)' }}>{pick.name}</span>
            {pick.matched.length ? t('obVibeMatched', pick.matched.join(', ')) : t('obVibeDefault')}{t('obVibeSelectedBelow')}
          </div>
        )}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14 }}>
        {CATALOG_TEMPLATES.map((tmpl) => (
          <button
            key={tmpl.id}
            onClick={() => setTemplate(tmpl)}
            style={{ padding: 0, border: '1.5px solid ' + (template?.id === tmpl.id ? 'var(--accent)' : 'var(--rule)'), background: 'var(--bg-2)', display: 'flex', flexDirection: 'column', cursor: 'pointer', transition: 'all 0.18s', textAlign: 'left' }}
          >
            <div style={{ position: 'relative' }}>
              <MiniTemplatePreview styles={templatePreviewStyles(tmpl)} />
              {template?.id === tmpl.id && <span className="pl-chip acid" style={{ position: 'absolute', top: 8, left: 8 }}>{t('obSelectedChip')}</span>}
            </div>
            <div style={{ padding: '10px 12px 14px' }}>
              <div className="pl-display" style={{ fontSize: 15, fontWeight: 700, color: template?.id === tmpl.id ? 'var(--accent)' : 'var(--fg)' }}>{tmpl.name}</div>
              <div className="pl-mono pl-caps pl-fg-3" style={{ fontSize: 9, marginTop: 2 }}>{tmpl.description}</div>
            </div>
          </button>
        ))}
      </div>
    </>
  );
}

function PreviewCover({ brandName, tagline, city, accent, step, templateName }) {
  const t = useT();
  const hasContent = step >= 1;
  const hasData = step >= 2;
  const isBlank = step === 0;
  return (
    <div
      className="pl-paper"
      style={{ width: '100%', height: '100%', position: 'relative', background: isBlank ? 'var(--bg-3)' : '#f3eee4', color: '#1a1a1a', border: isBlank ? '1.5px dashed var(--rule-2)' : 'none', boxShadow: isBlank ? 'none' : '0 24px 50px -10px rgba(0,0,0,0.5)', transition: 'all 0.5s cubic-bezier(0.16, 1, 0.3, 1)', overflow: 'hidden' }}
    >
      {isBlank ? (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 10 }}>
          <span style={{ width: 48, height: 48, borderRadius: '50%', border: '1.5px solid var(--fg-4)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, color: 'var(--fg-3)' }}>?</span>
          <span className="pl-mono pl-caps pl-fg-3" style={{ fontSize: 10 }}>{t('obPreviewEmpty')}</span>
        </div>
      ) : (
        <>
          <div style={{ position: 'absolute', top: 18, left: 22, right: 22, display: 'flex', justifyContent: 'space-between', fontFamily: "'JetBrains Mono', monospace", fontSize: 8, color: '#736356', letterSpacing: '0.15em', textTransform: 'uppercase' }}>
            <span>{hasData ? brandName : '— —'}</span>
            <span>{hasData ? city : ''}</span>
          </div>
          <div style={{ position: 'absolute', inset: 0, padding: '50px 26px 30px', display: 'flex', flexDirection: 'column' }}>
            <span className="pl-mono pl-caps" style={{ fontSize: 8, color: '#736356', opacity: 0.7 }}>{hasData ? 'AUTUMN / WINTER 2026' : 'KICKER'}</span>
            <div style={{ flex: 1 }} />
            <div style={{ fontFamily: 'Fraunces, serif', fontSize: 40, fontWeight: 400, lineHeight: 0.92, letterSpacing: '-0.035em', marginBottom: 14 }}>
              {hasData ? (
                <>
                  <div>Long days,</div>
                  <div style={{ fontStyle: 'italic' }}>slow cloth.</div>
                </>
              ) : (
                <div style={{ opacity: 0.25 }}>{t('obPreviewTitle1')}<br />{t('obPreviewTitle2')}</div>
              )}
            </div>
            <div style={{ fontFamily: 'Inter Tight, sans-serif', fontSize: 12, color: accent, fontWeight: 300 }}>{hasContent ? tagline : ''}</div>
            <div style={{ position: 'absolute', bottom: 22, left: 26, right: 26, display: 'flex', justifyContent: 'space-between', fontFamily: "'JetBrains Mono', monospace", fontSize: 7, color: '#736356', opacity: 0.5, letterSpacing: '0.15em', textTransform: 'uppercase' }}>
              <span>{templateName || ''}</span>
              <span>{templateName ? '— ISSUE 04 —' : ''}</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function RightPreview({ industry, dataChoice, template, step }) {
  const t = useT();
  const it = INDUSTRIES.find((i) => i.id === industry);
  const accent = it?.sample.accent || 'var(--accent)';
  const brandName = it?.sample.name || 'Your studio';
  const tagline = it?.sample.tagline || '';
  const city = it?.sample.city || 'Wherever';
  return (
    <div style={{ background: 'var(--bg-2)', borderLeft: '1px solid var(--rule)', position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
      <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--rule)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div className="pl-mono pl-caps pl-fg-3" style={{ fontSize: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="pl-dot" />
          <span>{t('obLivePreview')}</span>
        </div>
        <span className="pl-mono pl-fg-4" style={{ fontSize: 10 }}>{step >= 2 ? t('obProductsPages') : t('obProductsPagesEmpty')}</span>
      </div>
      <div className="pl-gridbg" style={{ flex: 1, padding: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'relative', width: 320, height: 432 }}>
          <PreviewCover brandName={brandName} tagline={tagline} city={city} accent={accent} step={step} templateName={template?.name} />
        </div>
      </div>
      <div className="pl-mono" style={{ padding: '14px 20px', borderTop: '1px solid var(--rule)', background: 'var(--bg)' }}>
        <div className="pl-caps pl-fg-3" style={{ fontSize: 9, marginBottom: 8 }}>{t('obYourSelections')}</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', rowGap: 5, columnGap: 12, fontSize: 11 }}>
          <span className="pl-fg-4">{t('obSelIndustry')}</span>
          <span style={{ color: it ? 'var(--fg)' : 'var(--fg-4)' }}>{it ? t(it.labelKey).toLowerCase() : '—'}</span>
          <span className="pl-fg-4">{t('obSelData')}</span>
          <span style={{ color: step >= 2 ? 'var(--fg)' : 'var(--fg-4)' }}>{step >= 2 ? (dataChoice === 'sample' ? t('obSelSample', it?.sample.name || t('obSampleWord')) : dataChoice === 'csv' ? t('obSelCsv') : t('obSelEmpty')) : '—'}</span>
          <span className="pl-fg-4">{t('obSelTemplate')}</span>
          <span style={{ color: template ? 'var(--accent)' : 'var(--fg-4)' }}>{template?.name || '—'}</span>
        </div>
      </div>
    </div>
  );
}

function BottomBar({ step, canNext, onBack, onNext }) {
  const t = useT();
  const last = step === STEPS.length - 1;
  return (
    <div style={{ height: 64, background: 'var(--bg-2)', borderTop: '1px solid var(--rule)', display: 'flex', alignItems: 'center', padding: '0 24px', gap: 12, flexShrink: 0 }}>
      <button onClick={onBack} className="pl-btn pl-btn-caps pl-fg-2" style={{ fontSize: 11 }}>{t('obBack')}</button>
      <span style={{ flex: 1 }} />
      <span className="pl-mono pl-caps pl-fg-3" style={{ fontSize: 10 }}>{t('obStepOfN', step + 1, STEPS.length)}</span>
      <button
        onClick={onNext}
        className={canNext ? 'pl-btn pl-btn-acid pl-btn-caps pl-btn-lg' : 'pl-btn pl-btn-line pl-btn-caps pl-btn-lg'}
        style={{ fontSize: 11, opacity: canNext ? 1 : 0.5, pointerEvents: canNext ? 'auto' : 'none' }}
      >
        {last ? t('obOpenEditor') : t('obContinue')}
      </button>
    </div>
  );
}

/* ── The new front door: choose "generate from a spreadsheet" vs the classic
   step-by-step wizard. Additive — the manual flow below is 100% unchanged. ── */
const forkCard = { position: 'relative', padding: 24, border: '1.5px solid var(--rule)', background: 'var(--bg-2)', textAlign: 'left', cursor: 'pointer', transition: 'all 0.18s', width: '100%' };
function forkGlyph(acid) {
  return { width: 40, height: 40, border: '1px solid ' + (acid ? 'var(--accent)' : 'var(--fg-3)'), color: acid ? 'var(--accent)' : 'var(--fg-3)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--mono)', fontSize: 18, flexShrink: 0 };
}

function ModeFork({ onManual, onGenerate, onFolder, onSkip, onBack }) {
  const t = useT();
  return (
    <div className="pl-root" style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', flexDirection: 'column' }}>
      <TopBar onSkip={onSkip} />
      <div style={{ flex: 1, overflow: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)' }}>
        <div style={{ width: '100%', maxWidth: 720, padding: '48px 40px' }}>
          {onBack && <button onClick={onBack} className="pl-btn pl-btn-caps pl-fg-3" style={{ fontSize: 10, marginBottom: 24 }}>{t('obBack')}</button>}
          <StepHeader
            kicker={t('obForkKicker')}
            title={<>{t('obForkTitleA')}<span className="pl-acid">{t('obForkTitleHi')}</span>{t('obForkTitleB')}</>}
            body={t('obForkBody')}
          />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <button onClick={onFolder} style={forkCard}>
              <span className="pl-chip acid" style={{ position: 'absolute', top: 16, right: 16 }}>{t('obChipNew')}</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 8 }}>
                <span style={forkGlyph(true)}>❏</span>
                <div className="pl-display" style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.025em' }}>{t('obForkFolderTitle')}</div>
              </div>
              <div className="pl-fg-2" style={{ fontSize: 14, lineHeight: 1.55 }}>{t('obForkFolderBody')}</div>
            </button>
            <button onClick={onGenerate} style={forkCard}>
              <span className="pl-chip acid" style={{ position: 'absolute', top: 16, right: 16 }}>{t('obChipFastest')}</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 8 }}>
                <span style={forkGlyph(true)}>✦</span>
                <div className="pl-display" style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.025em' }}>{t('obForkGenerateTitle')}</div>
              </div>
              <div className="pl-fg-2" style={{ fontSize: 14, lineHeight: 1.55 }}>{t('obForkGenerateBody')}</div>
            </button>
            <button onClick={onManual} style={forkCard}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 8 }}>
                <span style={forkGlyph(false)}>○</span>
                <div className="pl-display" style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.025em' }}>{t('obForkManualTitle')}</div>
              </div>
              <div className="pl-fg-2" style={{ fontSize: 14, lineHeight: 1.55 }}>{t('obForkManualBody')}</div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// 🔑 DEN TÄNKANDE SKÄRMEN (kort onboarding-thinking-screen, Calle 2026-11-30:
// "var nära på att börja klicka runt på den knappen, även fast den jobbade").
// Medan en inklistrad BUTIK läses och katalogen byggs finns ingen rubrik, ingen
// ruta och ingen knapp som ser ut att vänta på henne: butikens adress och tre
// verkliga steg som bockas av. Ingen procentsiffra, vi känner den inte. Stegen
// är också kvittot. Bara Avbryt. Fel visar adressfältet med felraden igen.
function ThinkingScreen({ host, steps, onCancel, t, thumbs = [], logo = '' }) {
  // 🔑 SAMMA HAND SOM STARTSIDAN (Calle 2026-12-09: "mer Produlog-brandat och
  // enhetligt med startsidan"). Startsidan är alltid mörk, så skärmen efter
  // klicket är det också, oavsett ljust/mörkt läge i appen: färgerna sätts här
  // och inte via temat. Hennes produktbilder tonar in när produkterna är lästa,
  // men skärmen VÄNTAR ALDRIG på dem (katalogen öppnas i samma ögonblick som
  // förut), och den visar bara råvarorna: små, lika stora bilder på vårt eget
  // papper. Inget omslag, ingen butiksfärg, inget som liknar en katalogsida.
  // Wow:en är katalogen. Mätt 9 dec: Maja 4,2 s, Sandqvist 8,1 s, Care of Carl
  // 20,9 s (där kommer allt på en gång, därför raden om webbläsaren).
  const narrow = typeof window !== 'undefined' && window.innerWidth < 600;
  const C = { bg: '#0a0a0c', fg: '#ededec', fg3: '#9c9ca2', fg4: '#7e7e85', rule: '#26262d', rule2: '#3a3a45', acid: '#d4ed1f' };
  const mono = "'JetBrains Mono', ui-monospace, monospace";
  return (
    <div className="pl-root" data-thinking-screen style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', flexDirection: 'column', background: C.bg, color: C.fg, cursor: 'progress', fontFamily: "'Inter Tight', system-ui, sans-serif" }}>
      <style>{'@keyframes pl-think-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}'}</style>
      <div style={{ height: 72, flex: '0 0 72px', display: 'flex', alignItems: 'center', padding: narrow ? '0 20px' : '0 86px', borderBottom: `1px solid ${C.rule}` }}>
        <span style={{ fontFamily: mono, fontSize: 13, fontWeight: 500, color: C.fg, borderLeft: `3px solid ${C.acid}`, borderRight: `3px solid ${C.acid}`, padding: '2px 8px' }}>produlog</span>
      </div>
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, overflowY: 'auto' }}>
        <div role="status" aria-live="polite" style={{ width: '100%', maxWidth: 560, display: 'flex', flexDirection: 'column', gap: 36 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontFamily: mono, fontSize: 12, letterSpacing: '.12em', color: C.fg3, textTransform: 'uppercase' }}>{t('obThinkShop')}</div>
            <h1 style={{ margin: 0, fontSize: narrow ? 30 : 52, lineHeight: 1.02, letterSpacing: '-0.035em', fontWeight: 800, color: C.fg, overflowWrap: 'anywhere' }}>{host}</h1>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {steps.map((st) => (
              <div key={st.key} data-thinking-step={st.key} data-state={st.state} style={{ display: 'flex', alignItems: 'flex-start', gap: 14, fontSize: 17, lineHeight: '24px', color: st.state === 'waiting' ? C.fg4 : C.fg }}>
                <span style={{ width: 20, height: 24, flex: '0 0 20px', display: 'flex', alignItems: 'center', justifyContent: 'center' }} aria-hidden="true">
                  {st.state === 'done' && <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke={C.acid} strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>}
                  {st.state === 'active' && <span style={{ width: 15, height: 15, borderRadius: '50%', border: `2px solid ${C.rule2}`, borderTopColor: C.acid, animation: 'pl-spin .9s linear infinite', boxSizing: 'border-box' }} />}
                  {st.state === 'waiting' && <span style={{ width: 5, height: 5, borderRadius: '50%', background: C.rule2 }} />}
                </span>
                <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span>{st.label}</span>
                  {st.note && <span data-thinking-note style={{ fontFamily: mono, fontSize: 12, lineHeight: '18px', color: C.fg3 }}>{st.note}</span>}
                </span>
                {st.key === 'identity' && st.state === 'done' && logo && <ThinkingLogo src={logo} />}
                {st.detail && <span style={{ fontFamily: mono, fontSize: 12, color: C.fg3 }}>{st.detail}</span>}
              </div>
            ))}
          </div>
          <div aria-hidden="true" style={{ display: 'grid', gridTemplateColumns: `repeat(${narrow ? 4 : 8}, 1fr)`, gap: 8, minHeight: narrow ? 196 : 84 }}>
            {thumbs.map((src, i) => <ThinkingThumb key={src} src={src} delay={i * 0.12} />)}
          </div>
          <button type="button" onClick={onCancel} data-thinking-cancel style={{ alignSelf: 'flex-start', background: 'none', border: 0, padding: '6px 0', font: 'inherit', fontSize: 14, color: C.fg3, textDecoration: 'underline', cursor: 'pointer' }}>
            {t('obThinkCancel')}
          </button>
        </div>
      </div>
    </div>
  );
}

// En bild som inte laddar visas inte alls (ingen trasig ruta), och den tonar
// in först när den finns, så raden fylls i den takt bilderna faktiskt kommer.
function ThinkingThumb({ src, delay }) {
  const [state, setState] = useState('loading');
  if (state === 'failed') return null;
  return (
    <img
      data-thinking-thumb
      src={src}
      alt=""
      onLoad={() => setState('ok')}
      onError={() => setState('failed')}
      style={{ width: '100%', aspectRatio: '4 / 5', objectFit: 'cover', display: 'block', borderRadius: 2, background: '#131318', opacity: state === 'ok' ? 1 : 0, animation: state === 'ok' ? `pl-think-in .45s ease-out ${delay}s both` : 'none' }}
    />
  );
}

// Loggan som kvitto på steget, på ljust papper så en mörk logga syns.
function ThinkingLogo({ src }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <span data-thinking-logo style={{ height: 28, padding: '3px 10px', background: '#f3eee4', borderRadius: 2, display: 'flex', alignItems: 'center', boxSizing: 'border-box', animation: 'pl-think-in .45s ease-out both' }}>
      <img src={src} alt="" onError={() => setFailed(true)} style={{ height: 22, maxWidth: 120, width: 'auto', objectFit: 'contain', display: 'block' }} />
    </span>
  );
}

function GenerateFlow({ onBack, onSkip, onGenerate, demoMode = false }) {
  const t = useT();
  const [csvText, setCsvText] = useState('');
  const [csvMeta, setCsvMeta] = useState(null); // { name, rows, cols, error? }
  const [vibe, setVibe] = useState('');
  const [brandName, setBrandName] = useState('');
  // Namnet VI förifyllde ur en källa (inte hennes). Se fetchFeed.
  const autoBrandRef = useRef('');
  // Katalogen är byggd: den sena bindningen lägger då färgerna på mallen också.
  const generatedRef = useRef(false);
  const fetchToken = useRef(0);
  const [preset, setPreset] = useState(null); // onboarding-visual-style-presets
  const [dragOver, setDragOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  // onboarding-image-step: images dropped alongside the CSV. Read into an
  // ingest manifest here; the actual import + SKU-link happens in runGenerate
  // AFTER the table exists (so filenames can match the CSV's SKUs).
  const [imgManifest, setImgManifest] = useState(null); // manifest | null
  const [imgMeta, setImgMeta] = useState(null); // { images } | { error }
  const [imgDragOver, setImgDragOver] = useState(false);
  // 🔑 VEMS DATA ÄR DET HÄR? (kort `demo-save-loses-the-work`.)
  // null = vårt eget exempel (sample-feed, demo-varumärke). En sträng = HENNES
  // källa, och bara då får arbetet ett eget gäst-utrymme att räddas ur vid
  // registrering. Att bära över vår egen exempelfeed till hennes nya konto vore
  // att fylla det med Majas linne.
  const [ownHost, setOwnHost] = useState(null);
  const [imgScanning, setImgScanning] = useState(false);
  const imgDirRef = useRef(null);
  // GÄSTVÄGEN för feed-import. Fram till nu bodde feed-dörren bara i DataStep,
  // och `demoMode` tvingar wizarden hit till generate-flödet — alltså kunde en
  // besökare aldrig nå den. Dörren hjälpte bara den som redan registrerat sig,
  // vilket är precis tvärtemot vad den byggdes för.
  //
  // Skillnaden mot DataStep-vägen är MEDVETEN: där landar feeden i
  // kolumndoktorn (granskning före rendering), här går den rakt in i
  // dirigenten. En besökare som ännu inte vet vad produkten gör orkar inte
  // städa kolumner först — hen ska se katalogen. Kolumndoktorn finns kvar i
  // editorn för den som vill rätta något.
  const [feedUrl, setFeedUrl] = useState('');
  const [feedTable, setFeedTable] = useState(null); // { headers, rows }
  const [feedMeta, setFeedMeta] = useState(null);   // { rows, cols, label }
  const [feedState, setFeedState] = useState({ loading: false, error: '' });
  // Butikens avlästa identitet (logga + färger ur DOM:en) — hämtas efter
  // produktsvaret och SPENDERAS av runGenerate. null = inget kom (helt okej).
  const [siteIdentity, setSiteIdentity] = useState(null);
  // Loggans avläsning som TILLSTÅND, inte som tystnad. Före 2026-09-02 såg
  // "hittade ingen", "hann inte" och "föll" exakt likadana ut — som ingenting —
  // och hon hann döma omslaget innan loggan ens landat.
  // '' | 'loading' | 'found' | 'none' | 'busy'
  const [logoRead, setLogoRead] = useState('');
  // BUTIKENS EGNA ORD OCH UPPGIFTER — brand story, kontakt, adress.
  //
  // Calle 2026-09-07: *"Jag visar hellre en uber snygg katalog från start även
  // för guests … med Brand Story, Collection page, Fonts osv."* Fram till nu
  // nådde den här skörden bara den inloggade dörren (`finishImport` →
  // `adoptSiteIdentity`), så gästens katalog saknade kontaktblock på omslaget
  // och fick Brand story-sidan SLÄCKT av `pruneEmptySpecialPages` — sidan var
  // ju tom, eftersom ingen fyllt den.
  //
  // Hämtas parallellt med designavläsningen (eget endpoint, ingen
  // browser-rendering, egen budget, eget fel). Barnet HÅLLER svaret och visar
  // det i kvittot; `runGenerate` (föräldern) är den enda som SKRIVER, och den
  // gör det efter genereringen. Det är avsiktligt: `resetForGuest()` nollar
  // profilen mitt i genereringen, så allt som skrivits före är borta — och en
  // skrivning från den här promisen hade varit ett lopp mot just den raden.
  const siteStoryRef = useRef(null);
  const [storyRead, setStoryRead] = useState('');   // '' | 'loading' | 'found' | 'none'
  // wow-generate-single-door: de övriga dörrarna VISKAR tills de kallas fram.
  // Inte borttagna (skyddsräcke 1 + WOW-grinden skär i synlighet, aldrig i
  // existens) — de ligger bakom var sin textlänk och fälls upp PÅ PLATS.
  const [showFiles, setShowFiles] = useState(false);
  const [showSteer, setShowSteer] = useState(false);
  // 🔑 "HON HAR RÖRT DET" MÅSTE BETYDA HON, INTE VI. Vakten läste först
  // `brandName` som bevis — men det fältet FÖRIFYLLS ur feeden (rad ~736), så
  // varenda butiksimport fällde upp hela stilblocket av sig själv och ytan var
  // tillbaka där den började. Bara hennes egna tangenttryck och klick räknas.
  const [steerTouched, setSteerTouched] = useState(false);
  const autoRan = useRef(false);

  const readFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target.result;
      const { headers, rows } = parseCSV(text);
      if (!headers.length) { setCsvText(''); setCsvMeta({ name: file.name, error: true }); return; }
      setCsvText(text);
      setCsvMeta({ name: file.name, rows: rows.length, cols: headers.length });
      // Symmetriskt med fetchFeed: den senast valda källan är DEN källan.
      setFeedTable(null); setFeedMeta(null); setFeedState({ loading: false, error: '' });
      // Ett släppt kalkylark är lika mycket hennes data som en butiksadress.
      setOwnHost('spreadsheet');
    };
    reader.readAsText(file);
  };

  const ingestImages = (manifest) => {
    const imgs = manifest?.images || [];
    if (!imgs.length) { setImgMeta({ error: true }); setImgManifest(null); return; }
    setImgManifest(manifest);
    setImgMeta({ images: imgs.length });
  };
  const onImgDrop = async (e) => {
    e.preventDefault(); setImgDragOver(false);
    const items = e.dataTransfer.items;
    if (!items) return;
    setImgScanning(true);
    try { ingestImages(await readDroppedItems(items)); } finally { setImgScanning(false); }
  };
  const onImgPick = async (e) => {
    const files = Array.from(e.target.files || []); e.target.value = '';
    if (!files.length) return;
    setImgScanning(true);
    try { ingestImages(await readDirectoryFileList(files)); } finally { setImgScanning(false); }
  };
  const pickImgDir = () => { if (imgDirRef.current) { imgDirRef.current.webkitdirectory = true; imgDirRef.current.click(); } };

  // Hämta en feed. `sample` är exempelfeeden som ligger i appen själv — den
  // hämtas same-origin, rör aldrig edge-funktionen och kan därför inte gå
  // sönder för att någon annans server är nere eller för att gästtaket är slut.
  // Det är vad som gör den delbara länken värd att skicka till en främling.
  const fetchFeed = useCallback(async (raw) => {
    const value = String(raw || '').trim();
    if (!value) return;
    // Avbryt på den tänkande skärmen räknar upp token: ett svar som kommer
    // efter avbrottet får inte starta katalogen ändå.
    const myFetch = ++fetchToken.current;
    setFeedState({ loading: true, error: '' });
    // Satt när golvet läste butiken: avläsningen återanvänds för logga/färger.
    let floorDesign = null;
    try {
      let table;
      if (value === 'sample') {
        const res = await fetch('/sample-feed.xml');
        if (!res.ok) throw new Error(`sample-feed ${res.status}`);
        table = parseFeedText(await res.text());
      } else {
        // Feed eller butik? Kaskaden avgör — användaren ska aldrig behöva veta
        // vilken sorts adress hon hade.
        // Feed eller butik? Kaskaden avgör. Och kan butiken inte LÄSAS öppnas
        // den i en riktig webbläsare (golvet, `importWithFloor`): samma
        // funktion som varje annan importdörr går igenom.
        const source = demoMode ? 'demo-onboarding' : 'onboarding';
        table = await importWithFloor(value, (u) => importProductsFromUrl(u, { source }), {
          source,
          onPhase: (phase) => setFeedState({ loading: true, error: '', phase }),
        });
        // Golvets avläsning bär redan logga och färger: återanvänds nedan i
        // stället för att starta en andra webbläsare.
        if (table.floorDesign) floorDesign = table.floorDesign;
      }
      if (myFetch !== fetchToken.current) return;
      if (table.needsSignup) {
        // 🔑 MODALEN ENSAM RÄCKER INTE HÄR. GuestSignupModal monteras i DemoPage,
        // men GenerateFlow är själv `position: fixed; z-index: 9999` och lägger
        // sig ÖVER den — mätt 2026-08-25: gästen fick noll återkoppling, alltså
        // exakt "läser som att ingenting hände". Beskedet visas därför i
        // feed-rutan där blicken redan är, och modalen anropas ändå för de ytor
        // där den syns.
        // Servern vet VARFÖR grinden stängde — förbrukad gästkvot läser helt
        // annorlunda än "du måste ha konto för att importera alls". Att slänga
        // den texten och visa den generiska i stället lät Vanessa läsa taket
        // som "produkten kan inte importera min butik" (Cowork, allvarligt).
        // Serverns besked först, vår copy bara när servern tiger.
        const signupMsg = importErrorText(table, t);
        setFeedState({ loading: false, error: '', signup: true, signupMsg });
        useGuestModal.getState().show({ reason: 'importQuota', payload: { message: signupMsg } });
        return;
      }
      // Orsakskoden översätts på UI-språket; `sheet` tänder länken till
      // kalkylarket när butiken inte går att läsa alls (kort
      // `ingest-store-shell-honest-answer`).
      if (table.error) {
        setFeedState({ loading: false, error: importErrorText(table, t), sheet: table.reason === 'client-rendered' || table.reason === 'blocked' });
        trackActivation(FUNNEL.ONBOARDING_STEP, { step: 'store-import', outcome: 'failed', reason: table.reason || 'error', demo: demoMode });
        return;
      }
      // BETYGET: för få produkter MED BILD är ingen katalog (mätt 2026-11-26:
      // en parkerad domän gav 1 produkt utan bild och kvittot sa ✓). Ärligt
      // besked i stället för en katalog som ser trasig ut. (En exempelkatalog
      // med hennes logga provades 26 nov och fälldes: inte on brand.)
      const withImage = value === 'sample' ? table.rows.length : rowsWithImage(table.headers, table.rows);
      if (withImage < THIN_MIN) {
        setFeedState({ loading: false, error: t('obThinShop', withImage), sheet: true });
        trackActivation(FUNNEL.ONBOARDING_STEP, { step: 'store-import', outcome: 'thin', products: table.rows.length, withImage, demo: demoMode });
        return;
      }
      if (value !== 'sample') trackActivation(FUNNEL.ONBOARDING_STEP, { step: 'store-import', outcome: table.listing ? 'floor' : 'full', products: table.rows.length, demo: demoMode });
      // `coverCandidates` = miljöbilder ur HELA sortimentet, inte bara de
      // importerade raderna (`ur-lifestyle-cut-by-product-cap`). Bärs vidare
      // så generate-vägen får samma omslag som verktygets importdörr.
      setFeedTable({ headers: table.headers, rows: table.rows, coverCandidates: table.coverCandidates || [], listing: table.listing || null, host: table.host || '', total: table.total || null });
      setFeedMeta({
        rows: table.rows.length,
        cols: table.headers.length,
        label: value === 'sample' ? 'sample-feed.xml' : hostOf(table.origin || value),
        // Butiksdörren tar bara de första N produkterna. Att INTE säga det
        // hade fått en 24-raders katalog att läsa som att resten av
        // sortimentet tappats bort.
        total: table.total && table.total > table.rows.length ? table.total : null,
        // Golvets kvitto: vilket kapitel vi läste, så hon vet att resten finns.
        listing: table.listing || null,
      });
      // Förifyll varumärket ur feeden — men bara om fältet är TOMT. Ett namn
      // användaren själv skrivit får aldrig skrivas över (samma regel som
      // stilpresetens vibe-förifyllning redan följer).
      // Butikens eget namn (Shopify meta.json) vinner över en gissning ur
      // raderna — den handlare som heter något annat än sina produkters
      // `vendor` ska se SITT namn på omslaget.
      // "1" ur vendor-fältet eller en ren adress är inget namn (bugg 1, 2026-11-06).
      const feedBrand = pickBrandName(table.shopName, brandFromTable(table.headers, table.rows));
      // 🔑 VÅRT EGET förifyllda namn är inte hennes (Calle 2026-11-03: omslaget
      // sa "GOATLANE — The Collection" efter en vanbruun-import i samma flik).
      // Regeln "skriv aldrig över ett namn hon skrivit" skyddade också namnet
      // VI fyllt i från förra butiken. Nu: ett namn vi själva fyllt i byts när
      // källan byts, och töms om den nya källan inte har något.
      const typed = brandName.trim();
      if (!typed || typed === autoBrandRef.current) {
        setBrandName(feedBrand || '');
        autoBrandRef.current = feedBrand || '';
      }
      // En feed ersätter en tidigare uppladdad CSV som datakälla — att ha två
      // aktiva källor och tyst välja en är den sortens tvetydighet som gör att
      // användaren inte förstår vad hen fick.
      setCsvText(''); setCsvMeta(null);
      setFeedState({ loading: false, error: '' });
      // Exempelfeeden är VÅR, butiksadressen är HENNES. Bara den senare gör
      // arbetet värt att rädda in i ett nytt konto.
      setOwnHost(value === 'sample' ? null : (hostOf(table.origin || value) || 'shop'));

      // LOGGAN + IDENTITETEN (ur-goatlane-cover-void:s andra halva, Calles
      // WOW-riktning 2026-09-01). Hint-texten här ovanför har lovat "plus dina
      // typsnitt, färger och din logotyp" — men ingenting i den här vägen
      // hämtade dem någonsin; löftet infriades bara i Kaisa-vägen. Ett kvitto
      // som lovar mer än flödet gör är samma defektklass som kryssrutan som
      // ljög, fast i förväg.
      //
      // /api/capture-site är gäst-öppen (design-avläsning ÄR gästfunktionen,
      // se dess kommentar rad 34) och DOM-vägen kostar ingen modell — bara
      // VLM-halvan är grindad, och captureSiteDesign faller själv tillbaka på
      // ren DOM när den saknas. Körs EFTER produktsvaret i stället för
      // parallellt med flit: produkterna är huvudnumret och capture kan ta
      // sekunder — ett långsamt stilben får aldrig fördröja produktkvittot.
      // Fire-and-forget med egen state: faller den är importen ändå hel.
      if (value !== 'sample' && /^https?:\/\/|^[a-z0-9-]+\./i.test(value)) {
        const cap = String(value).startsWith('http') ? value : `https://${value}`;
        setLogoRead('loading');
        // Butikens ord och uppgifter — parallellt, aldrig blockerande. Svaret
        // HÅLLS här och skickas med till `runGenerate`; hinner det inte fram
        // före klicket hämtar föräldern det själv, så en snabb besökare aldrig
        // förlorar berättelsen bara för att hon var snabb.
        setStoryRead('loading');
        fetchSiteStory(cap).then((data) => {
          siteStoryRef.current = data;
          setStoryRead(data?.story?.text ? 'found' : 'none');
        }).catch(() => setStoryRead('none'));
        // `skipVlm`: allt som konsumeras nedan (logo + de tre färgerna) är
        // DOM-burna fält. VLM-halvan kostade pengar och sekunder för ett svar
        // ingen läser — och sekunderna var själva buggen, se nedan.
        (floorDesign ? Promise.resolve(floorDesign) : captureSiteDesign(cap, { skipVlm: true })).then((design) => {
          if (!design?.spec) { setLogoRead(design?.busy ? 'busy' : 'none'); return; }
          // `url` bärs med: sidhuvudet på produktsidorna skriver butikens
          // adress, och den är känd HÄR och ingen annanstans i generate-vägen.
          setSiteIdentity({ logo: design.spec.logo || '', spec: design.spec, url: cap });
          // 🔑 SEN-BINDNING. `siteIdentity` lästes BARA i klick-ögonblicket
          // (runGenerate), och avläsningen tar 10–40 s: klickade hon innan den
          // löst försvann loggan tyst för alltid — state:n lästes aldrig om, och
          // wizarden avmonteras vid navigeringen till katalogen. Ju snabbare
          // användare, desto säkrare utan logga. Skrivningen går via samma
          // gardade dörr som importens (satt logga skrivs aldrig över,
          // källboken förs), så en logga som redan åkt med brandProfile blir en
          // no-op i stället för en dubbelskrivning.
          // Kvittot säger vad som FAKTISKT hände med loggan, inte bara att den
          // fanns i svaret: skrivningen kan falla på localStorage-kvoten, och
          // "hittad ✓" ovanför ett tomt omslag är en lögn vi redan betalat för.
          if (design.spec.logo) {
            let outcome = 'storage-failed';
            try { outcome = adoptSiteLogo(design.spec.logo, cap); } catch { /* aldrig ett villkor */ }
            setLogoRead(outcome === 'storage-failed' ? 'failed' : 'found');
          } else {
            setLogoRead('none');
          }
          // Och FÄRGERNA (2026-11-30): avläsningen tar 10–35 s, och en katalog
          // som öppnats innan dess stod kvar i platshållarpaletten. Varumärket
          // får sajtens färger genom samma gardade dörr som verktygets import;
          // är katalogen redan byggd läggs de på mallen också. Mallen byts aldrig
          // i efterhand: en katalog som byter form medan hon tittar ser trasig ut.
          try {
            const colours = adoptSiteColours(design.spec, cap) === 'written';
            const fonts = adoptSiteFonts(design.spec, cap, { resolve: resolveDesignFont }).length > 0;
            if ((colours || fonts) && generatedRef.current) applyBrandLook();
          } catch { /* färgerna är en förbättring, aldrig ett villkor */ }
          // Samma sen-bindning för sidhuvudet: löser avläsningen EFTER klicket
          // bar `brandProfile` ingen adress, och då hade katalogen fått loggan
          // men inget sidhuvud. Idempotent, så den gör ingenting när
          // applyCatalogPlan redan hunnit sätta det.
          try { seedPageHeader(cap); } catch { /* aldrig ett villkor */ }
          // Sajtens egen kampanjbild på omslaget i stället för en packshot.
          // Samma gardade dörr som verktygets importväg — dörrarna ska ge
          // samma katalog. Byter bara ut vårt EGET automatiska val.
          try {
            // Tabellen läses ur STOREN, inte ur React-state: den här callbacken
            // kan lösa både före och efter Generate, och storen är sann i båda
            // lägena. Är tabellen tom är omslaget också tomt, och dörren
            // skriver då bara rakt av.
            const { headers: th, rows: tr } = useTableStore.getState();
            adoptSiteCoverImage(design.spec.images, th || [], tr || [], cap);
            // Och de övriga kandidaterna läggs undan — rutan i bildpanelen
            // öppnas ur dem, EFTER att katalogen finns (`mood-image-chooser`).
            rememberSiteImages(design.spec.images, cap);
          } catch { /* aldrig ett villkor */ }
        }).catch(() => { setLogoRead('none'); /* identiteten är en förbättring, aldrig ett villkor */ });
      }
    } catch {
      setFeedState({ loading: false, error: t('obFeedFailed') });
    }
  }, [t, brandName, demoMode]);



  // Delbar demolänk: /demo/onboarding?feed=sample (exempelfeeden) eller
  // ?feed=<https-url> (en handlares egen feed, förifylld inför ett samtal).
  // Kör EN gång — autoRan hindrar att en omrendering hämtar om.
  useEffect(() => {
    if (autoRan.current) return;
    const param = new URLSearchParams(window.location.search).get('feed');
    if (!param) return;
    autoRan.current = true;
    setFeedUrl(param === 'sample' ? '' : param);
    fetchFeed(param);
  }, [fetchFeed]);

  const hasData = !!csvText || !!feedTable;
  const run = () => {
    if (!hasData || busy) return;
    setBusy(true);
    generatedRef.current = true;
    // Deterministic (0 credits) — defer a tick so the button state paints first.
    setTimeout(() => onGenerate(csvText, vibe.trim(), brandName.trim(), imgManifest, preset, feedTable, siteIdentity, ownHost, siteStoryRef.current), 30);
  };

  // 🔑 ADRESS → KATALOG, INGET MELLANSTEG (Calle 2026-11-30: "nu känns det som
  // två input-steg, URL, sen Generate, men första borde räcka"). En inklistrad
  // BUTIK (ownHost) genereras av sig själv så snart loggan är läst, eller efter
  // högst 8 s (sen-bindningen lägger på en logga som kommer efter). Kvittot
  // står sedan först i katalogens rad. Kalkylark, bildmapp och exempeldata
  // har inget ownHost och går samma väg som förr, med knappen.
  const autoGen = useRef(false);
  const autoPending = !!(feedMeta && feedTable && ownHost) && !busy && !autoGen.current;
  useEffect(() => {
    if (!feedMeta) { autoGen.current = false; return undefined; }
    if (autoGen.current || busy || !feedTable || !ownHost) return undefined;
    const go = () => { if (!autoGen.current) { autoGen.current = true; run(); } };
    if (logoRead && logoRead !== 'loading') { go(); return undefined; }
    const tm = setTimeout(go, AUTO_GENERATE_MAX_WAIT_MS);
    return () => clearTimeout(tm);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- run läser samma state; effekten styrs av när importen och loggan är klara
  }, [feedMeta, feedTable, ownHost, logoRead, busy]);

  // Demo shortcut: load a canned CSV + image set (some filenames lack the SKU)
  // so Fas 4a/4b are testable without uploading files or an account. 0 credits.
  const loadDemoSample = () => {
    const { csv, csvMeta: meta, manifest } = getDemoOnboardingSample();
    setCsvText(csv);
    setCsvMeta(meta);
    setImgManifest(manifest);
    setImgMeta({ images: manifest.images.length });
    setBrandName('Nordiska Apoteket');
  };

  // Pick a style preset: marks the chosen preset (its template + palette are
  // applied in runGenerate) AND prefills the vibe field with descriptive words —
  // but ONLY when the field is empty or still holds a previous preset's prefill,
  // so words the user typed themselves are never destroyed (cowork fynd 3:
  // clicking a preset wiped free-text and dropped the LABEL, not descriptors).
  // Preset + free-text coexist; clicking the active preset again clears it (and
  // its prefilled words, if untouched).
  const presetVibe = (p) => (p?.vibeKey ? t(p.vibeKey) : p?.vibe) || '';
  const pickPreset = (p) => {
    setSteerTouched(true);
    const cur = vibe.trim();
    if (preset === p.id) {
      setPreset(null);
      if (cur === presetVibe(p)) setVibe(''); // only clear if still our prefill
      return;
    }
    const prev = STYLE_PRESETS.find((x) => x.id === preset);
    setPreset(p.id);
    if (!cur || (prev && cur === presetVibe(prev))) setVibe(presetVibe(p));
  };

  const field = { width: '100%', fontSize: 13, padding: '11px 12px', background: 'var(--bg)', border: '1px solid var(--rule-2)', color: 'var(--fg)', fontFamily: 'inherit', marginTop: 6 };
  const label = { fontSize: 9 };

  // ── wow-generate-single-door ──────────────────────────────────────────────
  //
  // MÄTT 2026-09-07 (/demo, ovanför vikningen): 13 handlingar som startar ett
  // flöde, varav TVÅ i acid — "Try it with sample data" ÖVER dörren och
  // "Generate" under. Två promotade handlingar, och den första ledde bort från
  // hennes egen data. Ändå var allt utom adressen redan `(optional)`:
  // `disabled={!hasData}` betyder att EN giltig URL räcker. Formuläret såg ut
  // som en enkät och fylldes i som en enkät.
  //
  // Ytan har nu EN promotad handling (adressen → kvittot → knappen) och två
  // viskrader. Ingen dörr är borttagen.

  // Skörden, som kvitto. Varje rad har sin EGEN vakt och renderas bara när
  // saken faktiskt kom med — ett kvitto som lovar mer än flödet levererar är
  // exakt den lögn kvittot finns för att avskaffa (samma regel som loggans).
  //
  // ⚠️ VARFÖR INTE "brand story" OCH "kontaktuppgifter" HÄR: den här dörren
  // hämtar dem inte. `finishImport` → `adoptSiteIdentity` (story, kontakt,
  // sidor) anropas BARA från `ImportFromUrlDialog`, alltså den inloggade
  // URL-dörren. Se kortet `generate-door-misses-story-and-contact`.
  const moodImages = feedTable?.coverCandidates?.length || 0;
  const siteStyle = (() => {
    if (!siteIdentity?.spec) return '';
    try {
      const id = presetForSite(readSite(siteIdentity.spec));
      const p = id && STYLE_PRESETS.find((x) => x.id === id);
      return p ? t(p.labelKey) : '';
    } catch { return ''; }
  })();
  const harvestLine = (key, text) => (
    <div key={key} className="pl-mono" style={{ fontSize: 11, marginTop: 4, color: 'var(--fg-3)', lineHeight: 1.5 }}>{text}</div>
  );

  const generateButton = (
    <button
      onClick={run}
      disabled={!hasData || busy}
      className={hasData && !busy ? 'pl-btn pl-btn-acid pl-btn-caps pl-btn-lg' : 'pl-btn pl-btn-line pl-btn-caps pl-btn-lg'}
      // The disabled state used to be 11px faint text (opacity 0.5) that
      // read as "off", so users hunted for the real button (cowork fynd 7).
      // Give it button presence: full lg size + a filled bg so it reads as
      // the primary action, waiting for data.
      style={{ width: '100%', opacity: hasData && !busy ? 1 : 0.72, pointerEvents: hasData && !busy ? 'auto' : 'none', ...(hasData && !busy ? {} : { background: 'var(--bg-2)' }) }}
    >
      {busy ? t('obBuilding') : (autoPending ? t('obBuildingFromShop') : t('obGenerateCta'))}
    </button>
  );

  // En viskning: ledtext + textlänkar på EN rad. Samma form som tomvyns onramp
  // (`EmptyTableOnramp`), så de två förstavyerna talar samma språk.
  // Ett block hon RÖRT förblir synligt oavsett viskningen — annars kunde en
  // släppt fil eller en vald stil försvinna bakom en textlänk.
  const filesOpen = showFiles || !!csvMeta || !!imgMeta || imgScanning;
  const steerOpen = showSteer || steerTouched;

  const whisper = (lead, links) => (
    <div className="pl-mono" style={{ fontSize: 10.5, color: 'var(--fg-3)', marginBottom: 10, lineHeight: 1.7 }}>
      <span className="pl-fg-4">{lead}</span>{' '}
      {links.map((l, i) => (
        <span key={l.key}>
          {i > 0 && <span className="pl-fg-4"> · </span>}
          <button
            type="button"
            onClick={l.onClick}
            className="pl-btn"
            style={{ fontSize: 10.5, padding: 0, background: 'none', border: 0, color: 'var(--fg-2)', textDecoration: 'underline', cursor: 'pointer' }}
          >{l.label}</button>
        </span>
      ))}
    </div>
  );

  // Den tänkande skärmen: bara för en inklistrad BUTIK (inte kalkylark,
  // bildmapp eller exempeldata), och aldrig när något gått fel.
  const shopTyped = /^https?:\/\/|^[a-z0-9-]+\.[a-z]/i.test(String(feedUrl || '').trim());
  const thinking = !feedState.error && !feedState.signup && (
    (feedState.loading && shopTyped) || autoPending || (busy && !!ownHost)
  );
  if (thinking) {
    const identityDone = !!feedMeta && !!logoRead && logoRead !== 'loading';
    const thinkSteps = [
      {
        key: 'products', label: t('obThinkProducts'),
        state: feedMeta ? 'done' : 'active',
        detail: feedMeta ? t('obThinkCount', feedMeta.rows, feedMeta.total || feedMeta.listing?.total || feedMeta.rows) : '',
        // Den långsamma vägen (snabbläsaren föll, butiken öppnas i en riktig
        // webbläsare) tar upp mot 20 s. Säg det, men bara när det är sant.
        note: !feedMeta && feedState.phase === 'render' ? t('obThinkRender') : '',
      },
      {
        key: 'identity', label: t('obThinkIdentity'),
        state: !feedMeta ? 'waiting' : ((identityDone || busy) ? 'done' : 'active'),
        detail: busy && !identityDone ? t('obThinkLater') : '',
      },
      { key: 'building', label: t('obThinkBuilding'), state: busy ? 'active' : 'waiting', detail: '' },
    ];
    const cancel = () => {
      fetchToken.current += 1;
      autoGen.current = true;
      setFeedTable(null); setFeedMeta(null);
      setFeedState({ loading: false, error: '' });
      if (demoMode) { window.location.assign('/'); return; }
      autoGen.current = false;
    };
    return (
      <ThinkingScreen
        host={hostOf(String(feedUrl).startsWith('http') ? feedUrl : `https://${feedUrl}`)}
        steps={thinkSteps}
        onCancel={cancel}
        t={t}
        thumbs={feedTable ? firstImages(feedTable.headers, feedTable.rows, 8) : []}
        logo={logoRead === 'found' ? (siteIdentity?.logo || '') : ''}
      />
    );
  }

  return (
    <div className="pl-root" style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', flexDirection: 'column' }}>
      <TopBar onSkip={onSkip} />
      <div style={{ flex: 1, overflow: 'auto', background: 'var(--bg)' }}>
        <div style={{ width: '100%', maxWidth: 640, margin: '0 auto', padding: 40 }}>
          {onBack && <button onClick={onBack} className="pl-btn pl-btn-caps pl-fg-3" style={{ fontSize: 10, marginBottom: 24 }}>{t('obBack')}</button>}
          <StepHeader
            kicker={t('obGenerateKicker')}
            title={<>{t('obGenerateTitleA')}<span className="pl-acid">{t('obGenerateTitleHi')}</span>{t('obGenerateTitleB')}</>}
            body={t('obGenerateBody')}
          />
          {/* wow-generate-single-door: exempeldatan låg här som en acid-knapp
              ÖVER dörren — den andra promotade handlingen på ytan, och den
              enda som ledde bort från besökarens egen data. Den finns kvar,
              som textlänken "exempeldata" i viskraden under fältet. */}
          {/* Butiks-/feed-dörren ligger FÖRST sedan 2026-08-25. Den var
              tidigare ett "eller" under CSV-ytan, vilket gjorde kalkylarket
              till huvudnumret — och kalkylarket är den svårare vägen: en
              export du först måste leta rätt på, oftast utan bilderna. En
              adress har handlaren i huvudet. */}
          <div className="pl-mono pl-caps pl-fg-3" style={{ ...label, marginBottom: 6 }}>{t('obStoreLabel')}</div>
          <div style={{ padding: 16, border: '1.5px solid ' + (feedMeta ? 'var(--accent)' : 'var(--rule-2)'), background: feedMeta ? 'rgba(212,237,31,0.05)' : 'var(--bg-2)', marginBottom: 18, transition: 'all 0.18s' }}>
            {feedMeta ? (
              <div style={{ textAlign: 'center' }}>
                <div className="pl-mono" style={{ fontSize: 16, marginBottom: 6, color: 'var(--accent)' }}>✓</div>
                <div style={{ fontSize: 13 }}><span className="pl-acid">{feedMeta.label}</span></div>
                {/* Egen sträng, inte obCsvSuccess: den slutar på "klicka för
                    att välja en annan FIL", och en feed är ingen fil. */}
                <div className="pl-fg-3" style={{ fontSize: 11, marginTop: 4 }}>
                  {feedMeta.listing
                    ? (feedMeta.listing.chapter
                      ? t('obListingReceipt', feedMeta.listing.chapter, feedMeta.rows, feedMeta.listing.total)
                      : t('obListingReceiptNoChapter', feedMeta.rows, feedMeta.listing.total))
                    : feedMeta.total
                      ? t('obStoreSuccessPartial', feedMeta.rows, feedMeta.total)
                      : t('obFeedSuccess', feedMeta.rows, feedMeta.cols)}
                </div>
                {/* 🔑 INGEN kalkylarksknapp här (Calle 2026-11-03: "vilseledande
                    när fokus ska vara Generera"). WOW-grinden: EN promotad
                    handling före första resultatet. Kvittot säger ärligt att
                    resten finns; uppmaningen kommer EFTER katalogen. */}
                {feedMeta.listing && (
                  <div className="pl-fg-3" data-listing-rest style={{ fontSize: 11, marginTop: 2 }}>
                    {t('obListingRestLater')}
                  </div>
                )}
                {/* LOGGANS KVITTO — i SUCCESS-rutan, inte i inmatningen.
                    Mätt på prod 2026-09-03: första placeringen renderades
                    ALDRIG. Avläsningen startar EFTER feed-svaret, och samma
                    svar sätter `feedMeta` — som byter ut hela inmatnings-grenen
                    mot den här rutan. Kvittot låg alltså i en gren som var borta
                    innan det hade något att säga: ett kvitto som aldrig syns är
                    exakt den lögn det skulle avskaffa. Här ligger det där
                    blicken redan vilar, under produkträkningen. */}
                {logoRead && logoRead !== 'busy' && (
                  <div
                    className="pl-mono"
                    role="status"
                    data-logo-read={logoRead}
                    style={{
                      fontSize: 11, marginTop: 8, lineHeight: 1.5,
                      color: logoRead === 'found' ? 'var(--accent)' : 'var(--fg-3)',
                    }}
                  >
                    {logoRead === 'loading' && t('obLogoReadLoading')}
                    {logoRead === 'found' && t('obLogoReadFound')}
                    {logoRead === 'none' && t('obLogoReadNone')}
                    {logoRead === 'failed' && t('obLogoReadFailed')}
                  </div>
                )}
                {/* SKÖRDEN — kvittot är förhandsvisningen av WOW:et. Bara
                    det som FAKTISKT kom med; varje rad har sin egen vakt. */}
                {moodImages > 0 && harvestLine('mood', t('obHarvestImages', moodImages))}
                {siteIdentity?.spec?.accentColor && harvestLine('colors', t('obHarvestColors'))}
                {siteStyle && harvestLine('style', t('obHarvestStyle', siteStyle))}
                {storyRead === 'found' && harvestLine('story', t('obHarvestStory'))}
                {/* Knappen ligger I rutan, där blicken redan vilar — samma
                    skäl som loggans kvitto flyttades hit 2026-09-03. */}
                <div style={{ marginTop: 14 }}>{generateButton}</div>
                <button
                  type="button"
                  onClick={() => {
                    setFeedTable(null); setFeedMeta(null);
                    // Vårt förifyllda namn hörde till källan som just lämnades.
                    if (brandName.trim() && brandName.trim() === autoBrandRef.current) { setBrandName(''); autoBrandRef.current = ''; }
                  }}
                  className="pl-btn pl-btn-caps pl-fg-3"
                  style={{ fontSize: 10, marginTop: 8 }}
                >
                  {t('obFeedUseAnother')}
                </button>
              </div>
            ) : (
              <>
                <div className="pl-fg-3" style={{ fontSize: 11, marginBottom: 10, lineHeight: 1.5 }}>{t('obFeedHint')}</div>
                {/* Radbryts på mobil: på 390 px blev fältet 184 px brett bredvid
                    knappen, och en butiksadress fick plats med ~15 tecken. */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <input
                    {...URL_FIELD_PROPS}
                    value={feedUrl}
                    onChange={(e) => setFeedUrl(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter' && !feedState.loading) { e.preventDefault(); fetchFeed(feedUrl); } }}
                    placeholder={t('obStorePlaceholder')}
                    className="pl-input pl-mono"
                    style={{ flex: '1 1 200px', minWidth: 0, padding: '10px 12px', fontSize: 12 }}
                  />
                  <button
                    type="button"
                    onClick={() => fetchFeed(feedUrl)}
                    disabled={feedState.loading || !feedUrl.trim()}
                    className="pl-mono pl-caps"
                    style={{
                      padding: '10px 16px', fontSize: 11, border: '1px solid var(--accent)',
                      color: feedState.loading || !feedUrl.trim() ? 'var(--fg-3)' : 'var(--accent)',
                      background: 'transparent',
                      cursor: feedState.loading || !feedUrl.trim() ? 'default' : 'pointer',
                      opacity: feedState.loading || !feedUrl.trim() ? 0.5 : 1,
                    }}
                  >
                    {feedState.loading ? <><span className="pl-spinner" aria-hidden="true" />{t('obFeedFetching')}</> : t('obFeedFetch')}
                  </button>
                </div>
                {/* Exempelfeeden bor numera i viskraden under rutan — här
                    stod den som en tredje knapp i själva inmatningen. */}
                {/* Arbetsindikatorn: rörelse i rutan + vad som pågår, hela väntan. */}
                {feedState.loading && (
                  <>
                    <div className="pl-progress-track" data-import-progress aria-hidden="true"><span /></div>
                    <p className="pl-mono" role="status" data-listing-rendering={feedState.phase === 'render' ? '' : undefined} style={{ fontSize: 11, color: 'var(--fg-2)', marginTop: 8, lineHeight: 1.5 }}>
                      {feedState.phase === 'render' ? t('obListingRendering') : t('obImportReading')}
                    </p>
                  </>
                )}
                {feedState.error && (
                  <p className="pl-mono" role="alert" style={{ fontSize: 11, color: 'var(--bad)', marginTop: 10, lineHeight: 1.5 }}>
                    {feedState.error}
                    {/* Nästa steg som en handling, inte som ett råd: samma
                        filruta som viskradens "spreadsheet" fäller upp. */}
                    {feedState.sheet && (
                      <>
                        {' '}
                        <button
                          type="button"
                          data-import-sheet-instead
                          onClick={() => setShowFiles(true)}
                          className="pl-mono"
                          style={{ background: 'none', border: 0, padding: 0, font: 'inherit', color: 'var(--fg)', textDecoration: 'underline', cursor: 'pointer' }}
                        >
                          {t('importUploadSheetInstead')} →
                        </button>
                      </>
                    )}
                  </p>
                )}
                {/* Calle 2026-12-10: många som provar har ingen egen butik, de
                    vill se vad det blir. En sajt som stänger ute oss ska inte
                    vara slutet: en butik vi vet fungerar, ett klick bort. */}
                {feedState.sheet && hostFromInput(feedUrl) !== TRY_SHOP && (
                  <p className="pl-mono" style={{ fontSize: 11, marginTop: 6, lineHeight: 1.5, color: 'var(--fg-2)' }}>
                    {t('importTryAnotherShop')}{' '}
                    <button
                      type="button"
                      data-import-try-another
                      onClick={() => { setFeedUrl(TRY_SHOP); fetchFeed(TRY_SHOP); }}
                      className="pl-mono"
                      style={{ background: 'none', border: 0, padding: 0, font: 'inherit', color: 'var(--fg)', textDecoration: 'underline', cursor: 'pointer' }}
                    >
                      {TRY_SHOP} →
                    </button>
                  </p>
                )}
                {/* Taket är inget FEL — därför accentfärg och inte röd. Och
                    exempelfeeden ligger kvar ovanför, så det finns en väg
                    vidare även för den som inte vill registrera sig nu. */}
                {feedState.signup && (
                  <p className="pl-mono" role="status" style={{ fontSize: 11, color: 'var(--accent)', marginTop: 10, lineHeight: 1.5 }}>
                    {feedState.signupMsg || t('obFeedSignupNeeded')}
                  </p>
                )}
              </>
            )}
          </div>
          {/* DE TVÅ VISKRADERNA. Allt som inte är adressen bor här: de andra
              dörrarna, och spakarna som skjutsar känslan. Ett block som hon
              redan rört (en släppt fil, en vald stil) förblir uppfällt — annars
              hade hennes eget arbete kunnat försvinna bakom en länk. */}
          {!feedMeta && whisper(t('obNoStoreLead'), [
            // Länken FÄLLER UPP rutan, den öppnar inte filväljaren åt henne:
            // en OS-dialog som hoppar upp ur en liten textlänk är abrupt, och
            // den stjäl dessutom drag-and-drop-målet från den som hellre
            // släpper filen. Rutan är dagens, oförändrad, och klickas som förr.
            { key: 'csv', label: t('obWhisperSpreadsheet'), onClick: () => setShowFiles(true) },
            { key: 'img', label: t('obWhisperImages'), onClick: () => setShowFiles(true) },
            { key: 'sample', label: t('obWhisperSample'), onClick: () => (demoMode ? loadDemoSample() : fetchFeed('sample')) },
          ])}
          {whisper(t('obSteerLead'), [
            { key: 'style', label: t('obWhisperStyle'), onClick: () => setShowSteer(true) },
            { key: 'vibe', label: t('obWhisperVibe'), onClick: () => setShowSteer(true) },
            { key: 'name', label: t('obWhisperName'), onClick: () => setShowSteer(true) },
          ])}
          {/* CSV dropzone — nu andrahandsvägen, för den som redan HAR en fil. */}
          {filesOpen && (<>
          <div className="pl-mono pl-caps pl-fg-3" style={{ ...label, marginBottom: 6 }}>{t('obCsvOrLabel')}</div>
          <div
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => { e.preventDefault(); setDragOver(false); readFile(e.dataTransfer.files?.[0]); }}
            style={{
              padding: '30px 20px', textAlign: 'center', cursor: 'pointer', marginBottom: 22,
              border: '1.5px dashed ' + (dragOver ? 'var(--accent)' : csvMeta && !csvMeta.error ? 'var(--accent)' : 'var(--rule-2)'),
              background: dragOver || (csvMeta && !csvMeta.error) ? 'rgba(212,237,31,0.05)' : 'var(--bg-2)',
              transition: 'all 0.18s',
            }}
          >
            {csvMeta && !csvMeta.error ? (
              <>
                <div className="pl-mono" style={{ fontSize: 18, marginBottom: 6, color: 'var(--accent)' }}>✓</div>
                <div style={{ fontSize: 13 }}><span className="pl-acid">{csvMeta.name}</span></div>
                <div className="pl-fg-3" style={{ fontSize: 11, marginTop: 4 }}>{t('obCsvSuccess', csvMeta.rows, csvMeta.cols)}</div>
              </>
            ) : (
              <>
                <div className="pl-mono" style={{ fontSize: 18, marginBottom: 6, color: 'var(--accent)' }}>↑</div>
                <div style={{ fontSize: 13 }}>{t('obDropSpreadsheetA')}<span className="pl-acid">{t('obChooseFile')}</span></div>
                <div className="pl-fg-3" style={{ fontSize: 11, marginTop: 4 }}>{csvMeta?.error ? t('obCsvError') : t('obCsvHint')}</div>
              </>
            )}
          </div>
          {/* onboarding-image-step: product images (optional) — matched to the
              CSV's products by SKU-in-filename, nothing moved. */}
          <div className="pl-mono pl-caps pl-fg-3" style={{ ...label, marginBottom: 6 }}>{t('obImageStepLabel')} <span className="pl-fg-4">{t('obOptional')}</span></div>
          <div
            onClick={pickImgDir}
            onDragOver={(e) => { e.preventDefault(); setImgDragOver(true); }}
            onDragLeave={() => setImgDragOver(false)}
            onDrop={onImgDrop}
            style={{
              padding: '22px 20px', textAlign: 'center', cursor: 'pointer', marginBottom: 18,
              border: '1.5px dashed ' + (imgDragOver ? 'var(--accent)' : imgMeta && !imgMeta.error ? 'var(--accent)' : 'var(--rule-2)'),
              background: imgDragOver || (imgMeta && !imgMeta.error) ? 'rgba(212,237,31,0.05)' : 'var(--bg-2)',
              transition: 'all 0.18s',
            }}
          >
            {imgScanning ? (
              <div style={{ fontSize: 13 }} className="pl-fg-2">{t('obReadingImages')}</div>
            ) : imgMeta && !imgMeta.error ? (
              <>
                <div className="pl-mono" style={{ fontSize: 16, marginBottom: 6, color: 'var(--accent)' }}>✓</div>
                <div style={{ fontSize: 13 }}>
                  <span className="pl-acid">{imgMeta.images}</span> {imgMeta.images === 1 ? t('obImage') : t('obImages')} · <span className="pl-fg-3">{t('obImagesMatched')}</span>
                </div>
                <div className="pl-fg-3" style={{ fontSize: 11, marginTop: 4 }}>{t('obChooseDifferentImages')}</div>
              </>
            ) : (
              <>
                <div className="pl-mono" style={{ fontSize: 16, marginBottom: 6, color: 'var(--accent)' }}>❏</div>
                <div style={{ fontSize: 13 }}>{t('obDropImagesA')}<span className="pl-acid">{t('obChooseImageFolder')}</span></div>
                <div className="pl-fg-3" style={{ fontSize: 11, marginTop: 4 }}>{t('obImagesHint')}</div>
              </>
            )}
          </div>
          </>)}
          {/* onboarding-visual-style-presets: pick a look graphically — each sets
              a template + curated palette in one click. Complements (doesn't
              replace) the free-text vibe below. */}
          {steerOpen && (<>
          <div className="pl-mono pl-caps pl-fg-3" style={{ ...label, marginBottom: 8 }}>{t('obPresetLabel')} <span className="pl-fg-4">{t('obOptional')}</span></div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 18 }}>
            {STYLE_PRESETS.map((p) => {
              const pal = CURATED_PALETTES.find((c) => c.id === p.paletteId);
              const active = preset === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => pickPreset(p)}
                  className="pl-mono"
                  style={{
                    display: 'flex', flexDirection: 'column', gap: 6, padding: '10px 10px', cursor: 'pointer', textAlign: 'left',
                    border: '1.5px solid ' + (active ? 'var(--accent)' : 'var(--rule-2)'),
                    background: active ? 'rgba(212,237,31,0.06)' : 'var(--bg-2)',
                    transition: 'all 0.15s',
                  }}
                >
                  <div style={{ display: 'flex', gap: 0, height: 22, overflow: 'hidden', borderRadius: 2 }}>
                    {(pal?.colors || ['#ccc', '#999', '#666']).map((c, i) => (
                      <div key={i} style={{ flex: 1, background: c }} />
                    ))}
                  </div>
                  <span style={{ fontSize: 10.5, color: active ? 'var(--accent)' : 'var(--fg-2)' }}>{t(p.labelKey)}</span>
                </button>
              );
            })}
          </div>
          {/* Vibe */}
          <div className="pl-mono pl-caps pl-fg-3" style={label}>{t('obVibeOptLabel')} <span className="pl-fg-4">{t('obOptional')}</span></div>
          <input
            value={vibe}
            onChange={(e) => { setSteerTouched(true); setVibe(e.target.value); if (preset) setPreset(null); }}
            placeholder={t('obVibePlaceholder')}
            style={{ ...field, marginBottom: 18 }}
          />
          {/* Brand name */}
          <div className="pl-mono pl-caps pl-fg-3" style={label}>{t('obBrandNameLabel')} <span className="pl-fg-4">{t('obOptional')}</span></div>
          <input
            value={brandName}
            onChange={(e) => { setSteerTouched(true); setBrandName(e.target.value); }}
            placeholder={t('obBrandPlaceholder')}
            style={{ ...field, marginBottom: 28 }}
          />
          </>)}
          {/* Knappen står här bara när kvittot INTE bär den (ingen feed ännu,
              eller ett släppt kalkylark). EN knapp på ytan, aldrig två. */}
          {/* Har butiken just sagt nej (felraden ovan med sitt nästa steg) är
              en urtonad Generera bara en återvändsgränd till (mätt 2026-11-26,
              djerfavenue.com). Den kommer tillbaka när hon provar igen. */}
          {!feedMeta && !feedState?.error && generateButton}
        </div>
      </div>
      <input ref={fileRef} type="file" accept=".csv,text/csv" style={{ display: 'none' }} onChange={(e) => { readFile(e.target.files?.[0]); e.target.value = ''; }} />
      <input ref={imgDirRef} type="file" multiple style={{ display: 'none' }} onChange={onImgPick} />
    </div>
  );
}

// "Drop a folder" — the whole-folder ingest door. Reads an OS folder (drag-drop
// or picker) into a manifest, previews what the deterministic engine found
// (products, categories, gaps), then builds the enriched library + catalog.
function FolderFlow({ onBack, onSkip, onBuild }) {
  const t = useT();
  const [plan, setPlan] = useState(null);
  const [meta, setMeta] = useState(null); // { images, sheets, others } | { error }
  const [vibe, setVibe] = useState('');
  const [brandName, setBrandName] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const dirRef = useRef(null);

  const ingestManifest = (manifest) => {
    const total = manifest.images.length + manifest.sheets.length + manifest.others.length;
    if (!total) { setMeta({ error: true }); setPlan(null); return; }
    const p = buildIngestPlan(manifest, { vibe: vibe.trim(), brandProfile: brandName.trim() ? { brandName: brandName.trim() } : undefined });
    setPlan(p);
    setMeta({ images: manifest.images.length, sheets: manifest.sheets.length, others: manifest.others.length });
  };

  const onDrop = async (e) => {
    e.preventDefault(); setDragOver(false);
    const items = e.dataTransfer.items;
    if (!items) return;
    setScanning(true);
    try { ingestManifest(await readDroppedItems(items)); } finally { setScanning(false); }
  };

  const onPick = async (e) => {
    // Copy the FileList BEFORE clearing value — it is live and empties with it.
    const files = Array.from(e.target.files || []); e.target.value = '';
    if (!files.length) return;
    setScanning(true);
    try { ingestManifest(await readDirectoryFileList(files)); } finally { setScanning(false); }
  };

  const pickDir = () => { if (dirRef.current) { dirRef.current.webkitdirectory = true; dirRef.current.click(); } };

  const run = () => {
    if (!plan || busy) return;
    setBusy(true);
    setTimeout(() => onBuild(plan, vibe.trim(), brandName.trim()), 30);
  };

  const field = { width: '100%', fontSize: 13, padding: '11px 12px', background: 'var(--bg)', border: '1px solid var(--rule-2)', color: 'var(--fg)', fontFamily: 'inherit', marginTop: 6 };
  const label = { fontSize: 9 };
  const ok = plan && plan.dataMode !== 'empty';

  return (
    <div className="pl-root" style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', flexDirection: 'column' }}>
      <TopBar onSkip={onSkip} />
      <div style={{ flex: 1, overflow: 'auto', background: 'var(--bg)' }}>
        <div style={{ width: '100%', maxWidth: 640, margin: '0 auto', padding: 40 }}>
          <button onClick={onBack} className="pl-btn pl-btn-caps pl-fg-3" style={{ fontSize: 10, marginBottom: 24 }}>{t('obBack')}</button>
          <StepHeader
            kicker={t('obFolderKicker')}
            title={<>{t('obFolderTitleA')}<span className="pl-acid">{t('obFolderTitleHi')}</span>{t('obFolderTitleB')}</>}
            body={t('obFolderBody')}
          />
          {/* Folder dropzone */}
          <div
            onClick={pickDir}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            style={{
              padding: '30px 20px', textAlign: 'center', cursor: 'pointer', marginBottom: 22,
              border: '1.5px dashed ' + (dragOver ? 'var(--accent)' : ok ? 'var(--accent)' : 'var(--rule-2)'),
              background: dragOver || ok ? 'rgba(212,237,31,0.05)' : 'var(--bg-2)', transition: 'all 0.18s',
            }}
          >
            {scanning ? (
              <div style={{ fontSize: 13 }} className="pl-fg-2">{t('obReadingFolder')}</div>
            ) : ok ? (
              <>
                <div className="pl-mono" style={{ fontSize: 18, marginBottom: 6, color: 'var(--accent)' }}>✓</div>
                <div style={{ fontSize: 13 }}>
                  <span className="pl-acid">{meta.images}</span> {meta.images === 1 ? t('obImage') : t('obImages')}
                  {meta.sheets ? <> · <span className="pl-acid">{meta.sheets}</span> {meta.sheets === 1 ? t('obSpreadsheet') : t('obSpreadsheets')}</> : null}
                  {meta.others ? <> · <span className="pl-fg-3">{meta.others} {t('obOther')}</span></> : null}
                </div>
                <div className="pl-fg-3" style={{ fontSize: 11, marginTop: 4 }}>{t('obChooseDifferentFolder')}</div>
              </>
            ) : (
              <>
                <div className="pl-mono" style={{ fontSize: 18, marginBottom: 6, color: 'var(--accent)' }}>❏</div>
                <div style={{ fontSize: 13 }}>{t('obDropFolderA')}<span className="pl-acid">{t('obChooseFolder')}</span></div>
                <div className="pl-fg-3" style={{ fontSize: 11, marginTop: 4 }}>{meta?.error ? t('obFolderEmpty') : t('obFolderHint')}</div>
              </>
            )}
          </div>

          {/* What the engine found (deterministic preview) */}
          {ok && (
            <div style={{ marginBottom: 22, padding: '12px 14px', border: '1px solid var(--rule-2)', background: 'var(--bg-2)' }}>
              <div className="pl-mono pl-caps pl-fg-3" style={{ fontSize: 9, marginBottom: 8 }}>{t('obWhatWeFound')}</div>
              {plan.decisions.map((d) => (
                <div key={d.key} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 12, padding: '2px 0' }}>
                  <span className="pl-fg-3">{d.label}</span>
                  <span className="pl-fg" style={{ textAlign: 'right' }}>{d.value}</span>
                </div>
              ))}
              {plan.gaps.length > 0 && (
                <div className="pl-fg-4" style={{ fontSize: 11, marginTop: 8, lineHeight: 1.5, borderTop: '1px solid var(--rule)', paddingTop: 8 }}>
                  {plan.gaps.map((g, i) => <div key={i}>• {g.hint}</div>)}
                  <div style={{ marginTop: 4 }} className="pl-fg-3">{t('obFillGapsLater')}</div>
                </div>
              )}
            </div>
          )}

          {/* Vibe */}
          <div className="pl-mono pl-caps pl-fg-3" style={label}>{t('obVibeOptLabel')} <span className="pl-fg-4">{t('obOptional')}</span></div>
          <input value={vibe} onChange={(e) => setVibe(e.target.value)} placeholder={t('obVibePlaceholder')} style={{ ...field, marginBottom: 18 }} />
          {/* Brand name */}
          <div className="pl-mono pl-caps pl-fg-3" style={label}>{t('obBrandNameLabel')} <span className="pl-fg-4">{t('obOptional')}</span></div>
          <input value={brandName} onChange={(e) => setBrandName(e.target.value)} placeholder={t('obBrandPlaceholder')} style={{ ...field, marginBottom: 28 }} />
          <button
            onClick={run}
            disabled={!ok || busy}
            className={ok && !busy ? 'pl-btn pl-btn-acid pl-btn-caps pl-btn-lg' : 'pl-btn pl-btn-line pl-btn-caps pl-btn-lg'}
            style={{ fontSize: 11, width: '100%', opacity: ok && !busy ? 1 : 0.5, pointerEvents: ok && !busy ? 'auto' : 'none' }}
          >
            {busy ? t('obBuilding') : t('obBuildCta')}
          </button>
        </div>
      </div>
      <input ref={dirRef} type="file" multiple style={{ display: 'none' }} onChange={onPick} />
    </div>
  );
}

/* ── "One door in" (fable-2): THE first screen. One drop surface that takes
   whatever the user has — a folder, a spreadsheet, PDFs, loose images, or a
   mix — and routes it through the SAME deterministic ingest engine as the
   folder/Kaisa doors (readDroppedItems → buildIngestPlan). Nothing yet →
   start from the example. The old three-way fork lives on under "More ways
   in" (additive guardrail — no path removed). ── */
function UnifiedDoor({ onBuild, onSample, onMore, onSkip }) {
  const t = useT();
  const [plan, setPlan] = useState(null);
  const [meta, setMeta] = useState(null); // { images, sheets, others } | { error }
  const [vibe, setVibe] = useState('');
  const [brandName, setBrandName] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  const dirRef = useRef(null);

  const ingestManifest = (manifest) => {
    const total = manifest.images.length + manifest.sheets.length + manifest.others.length;
    if (!total) { setMeta({ error: true }); setPlan(null); return; }
    const p = buildIngestPlan(manifest, { vibe: vibe.trim(), brandProfile: brandName.trim() ? { brandName: brandName.trim() } : undefined });
    setPlan(p);
    setMeta({ images: manifest.images.length, sheets: manifest.sheets.length, others: manifest.others.length });
  };

  const onDrop = async (e) => {
    e.preventDefault(); setDragOver(false);
    const items = e.dataTransfer.items;
    if (!items) return;
    setScanning(true);
    try { ingestManifest(await readDroppedItems(items)); } finally { setScanning(false); }
  };

  const onPickFiles = async (e) => {
    // Copy the FileList BEFORE clearing value — it is live and empties with it.
    const files = Array.from(e.target.files || []); e.target.value = '';
    if (!files.length) return;
    setScanning(true);
    try { ingestManifest(await readDirectoryFileList(files)); } finally { setScanning(false); }
  };

  const run = () => {
    if (!plan || busy) return;
    setBusy(true);
    setTimeout(() => onBuild(plan, vibe.trim(), brandName.trim()), 30);
  };

  const field = { width: '100%', fontSize: 13, padding: '11px 12px', background: 'var(--bg)', border: '1px solid var(--rule-2)', color: 'var(--fg)', fontFamily: 'inherit', marginTop: 6 };
  const ok = plan && (plan.dataMode !== 'empty' || meta?.images > 0);

  return (
    <div className="pl-root" style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', flexDirection: 'column' }}>
      <TopBar onSkip={onSkip} />
      <div style={{ flex: 1, overflow: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)' }}>
        <div style={{ width: '100%', maxWidth: 720, padding: '48px 40px' }}>
          <StepHeader
            kicker={t('obWelcomeKicker')}
            title={<>{t('obUnifiedTitleA')}<span className="pl-acid">{t('obUnifiedTitleHi')}</span>{t('obUnifiedTitleB')}</>}
            body={t('obUnifiedBody')}
          />
          {/* The one drop surface */}
          <div
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            style={{
              padding: '38px 24px', textAlign: 'center', cursor: 'pointer', marginBottom: 14,
              border: '1.5px dashed ' + (dragOver ? 'var(--accent)' : ok ? 'var(--accent)' : 'var(--rule-2)'),
              background: dragOver || ok ? 'rgba(212,237,31,0.05)' : 'var(--bg-2)', transition: 'all 0.18s',
            }}
          >
            {scanning ? (
              <div style={{ fontSize: 13 }} className="pl-fg-2">{t('obReadingDropped')}</div>
            ) : ok ? (
              <>
                <div className="pl-mono" style={{ fontSize: 20, marginBottom: 6, color: 'var(--accent)' }}>✓</div>
                <div style={{ fontSize: 13 }}>
                  {meta.images ? <><span className="pl-acid">{meta.images}</span> {meta.images === 1 ? t('obImage') : t('obImages')}</> : null}
                  {meta.sheets ? <>{meta.images ? ' · ' : ''}<span className="pl-acid">{meta.sheets}</span> {meta.sheets === 1 ? t('obSpreadsheet') : t('obSpreadsheets')}</> : null}
                  {meta.others ? <> · <span className="pl-fg-3">{meta.others} {t('obOther')}</span></> : null}
                </div>
                <div className="pl-fg-3" style={{ fontSize: 11, marginTop: 4 }}>{t('obChooseDifferentFiles')}</div>
              </>
            ) : (
              <>
                <div className="pl-mono" style={{ fontSize: 20, marginBottom: 8, color: 'var(--accent)' }}>❏</div>
                <div style={{ fontSize: 14 }}>{t('obDropFilesA')}<span className="pl-acid">{t('obChooseFiles')}</span></div>
                <div className="pl-fg-3" style={{ fontSize: 11, marginTop: 6 }}>
                  {meta?.error ? t('obUnifiedEmpty') : t('obUnifiedHint')}
                </div>
                <button
                  onClick={(e) => { e.stopPropagation(); if (dirRef.current) { dirRef.current.webkitdirectory = true; dirRef.current.click(); } }}
                  className="pl-btn pl-btn-caps pl-fg-3"
                  style={{ fontSize: 10, marginTop: 12 }}
                >
                  {t('obChooseFolderInstead')}
                </button>
              </>
            )}
          </div>

          {/* What the engine found (deterministic preview) */}
          {ok && (
            <div style={{ marginBottom: 18, padding: '12px 14px', border: '1px solid var(--rule-2)', background: 'var(--bg-2)' }}>
              <div className="pl-mono pl-caps pl-fg-3" style={{ fontSize: 9, marginBottom: 8 }}>{t('obWhatWeFound')}</div>
              {plan.decisions.map((d) => (
                <div key={d.key} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 12, padding: '2px 0' }}>
                  <span className="pl-fg-3">{d.label}</span>
                  <span className="pl-fg" style={{ textAlign: 'right' }}>{d.value}</span>
                </div>
              ))}
              {plan.gaps.length > 0 && (
                <div className="pl-fg-4" style={{ fontSize: 11, marginTop: 8, lineHeight: 1.5, borderTop: '1px solid var(--rule)', paddingTop: 8 }}>
                  {plan.gaps.map((g, i) => <div key={i}>• {g.hint}</div>)}
                  <div style={{ marginTop: 4 }} className="pl-fg-3">{t('obFillGapsLater')}</div>
                </div>
              )}
            </div>
          )}

          {ok && (
            <>
              <div className="pl-mono pl-caps pl-fg-3" style={{ fontSize: 9 }}>{t('obVibeOptLabel')} <span className="pl-fg-4">{t('obOptional')}</span></div>
              <input value={vibe} onChange={(e) => setVibe(e.target.value)} placeholder={t('obVibePlaceholder')} style={{ ...field, marginBottom: 14 }} />
              <div className="pl-mono pl-caps pl-fg-3" style={{ fontSize: 9 }}>{t('obBrandNameLabel')} <span className="pl-fg-4">{t('obOptional')}</span></div>
              <input value={brandName} onChange={(e) => setBrandName(e.target.value)} placeholder={t('obBrandPlaceholder')} style={{ ...field, marginBottom: 22 }} />
              <button
                onClick={run}
                disabled={busy}
                className={!busy ? 'pl-btn pl-btn-acid pl-btn-caps pl-btn-lg' : 'pl-btn pl-btn-line pl-btn-caps pl-btn-lg'}
                style={{ fontSize: 11, width: '100%', opacity: !busy ? 1 : 0.5, pointerEvents: !busy ? 'auto' : 'none' }}
              >
                {busy ? t('obBuilding') : t('obBuildCta')}
              </button>
            </>
          )}

          {/* Quiet secondary paths — nothing to drop yet, or the classic ways in */}
          {!ok && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginTop: 20 }}>
              <button onClick={onSample} className="pl-btn pl-btn-line pl-btn-caps" style={{ fontSize: 10 }}>
                {t('obStartFromExample')}
              </button>
              <span style={{ flex: 1 }} />
              <button onClick={onMore} className="pl-btn pl-btn-caps pl-fg-3" style={{ fontSize: 10 }}>
                {t('obMoreWaysIn')}
              </button>
            </div>
          )}
        </div>
      </div>
      <input ref={fileRef} type="file" multiple accept=".csv,.xlsx,.xls,.pdf,image/*,text/csv" style={{ display: 'none' }} onChange={onPickFiles} />
      <input ref={dirRef} type="file" multiple style={{ display: 'none' }} onChange={onPickFiles} />
    </div>
  );
}

export default function OnboardingWizard({ onComplete, demoMode = false }) {
  const t = useT();
  const navigate = useNavigate();
  // In the demo shortcut (/demo/onboarding) the finished catalog lives under
  // /demo/catalog, and we must never write the real onboarding-done flag.
  const catalogPath = demoMode ? '/demo/catalog' : '/catalog';
  // Demo shortcut lands straight in the generate flow (that's where Fas 4a/4b
  // live) so the tester sees the presets + sample button without extra clicks.
  const [mode, setMode] = useState(demoMode ? 'generate' : null); // null = front-door fork · 'manual' · 'generate'
  const [step, setStep] = useState(0);
  const [role, setRole] = useState(null);
  const [industry, setIndustry] = useState(null);
  const [dataChoice, setDataChoice] = useState('sample');
  const [template, setTemplate] = useState(null);
  const [pendingImport, setPendingImport] = useState(null);
  const [pendingImageVerify, setPendingImageVerify] = useState(null); // onboarding-verifying-dialog
  const csvInputRef = useRef(null);
  const csvImported = useRef(false);

  // Wizard progress — the funnel step that was dark until 2026-08-25. Named
  // produlog_* because this PostHog project is shared with Renofine, which
  // already owns plain `onboarding_step_completed`. Fires once per step per
  // mount (StrictMode double-invokes effects in dev; the ref keeps it honest).
  const stepFired = useRef(new Set());
  useEffect(() => {
    const id = mode === null ? 'fork' : (STEPS[step]?.id || `step-${step}`);
    const key = `${mode || 'fork'}:${id}`;
    if (stepFired.current.has(key)) return;
    stepFired.current.add(key);
    trackActivation(FUNNEL.ONBOARDING_STEP, { step: id, mode: mode || 'fork', demo: demoMode });
  }, [step, mode, demoMode]);

  const finish = useCallback(() => {
    // Demo runs must not flip the real onboarding-done flag — that would
    // suppress the wizard for a returning signed-in user on the same browser.
    if (!demoMode) localStorage.setItem('produlog-onboarding-done', '1');
    onComplete();
  }, [onComplete, demoMode]);

  const applySampleData = useCallback(() => {
    useTableStore.getState().importData(sampleHeaders, sampleRows);
    useTableStore.setState({
      categoryImages: { ...defaultCategoryImages },
      categoryDescriptions: { ...defaultCategoryDescriptions },
    });
    try {
      useImageStore.setState({ folders: sampleImageFolders });
    } catch (err) {
      console.warn('[onboarding] sample image load failed:', err?.message);
    }
  }, []);

  const applyBlank = useCallback(() => {
    useTableStore.getState().importData(
      [
        { id: 'ob_1', name: 'Name', type: 'text' },
        { id: 'ob_2', name: 'Price', type: 'text' },
        { id: 'ob_3', name: 'SKU', type: 'text' },
      ],
      [{ id: 'ob_row_1', cells: ['', '', ''] }]
    );
  }, []);

  const readCsvFile = useCallback((file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const { headers, rows } = parseCSV(ev.target.result);
      if (headers.length) {
        setPendingImport({ headers, rows, suggestions: inferColumnTypes(headers, rows) });
      }
    };
    reader.readAsText(file);
  }, []);

  // Feed-URL → samma pendingImport som CSV, alltså samma kolumndoktor. Att
  // återanvända granskningssteget i stället för att rendera direkt är ett
  // medvetet val: feed-data är stökigare än en fil någon själv exporterat, och
  // ett fult första intryck kostar mer än ett extra steg.
  const [feedState, setFeedState] = useState({ loading: false, error: '' });
  const handleFeedUrl = useCallback(async (url) => {
    setFeedState({ loading: true, error: '' });
    // Butiks-adress ELLER feed — samma kaskad som gästvägen. Den inloggade
    // vägen behåller kolumndoktorn: hon har ett varumärke att skydda och ska
    // se vad som kommer in innan tabellen skrivs.
    // Samma golv som gästens startsida (paritet, Calle 2026-11-03).
    const res = await importWithFloor(url, importProductsForReview, {
      source: 'onboarding-member', review: true,
      onPhase: (phase) => setFeedState({ loading: true, error: '', phase }),
    });
    if (res.needsSignup) {
      // Samma regel som gästvägen: säg det servern sa. Utan detta stängdes
      // rutan tyst och modalen var den enda ledtråden om vad som hänt.
      const message = importErrorText(res, t);
      setFeedState({ loading: false, error: message });
      useGuestModal.getState().show({ reason: 'importQuota', payload: { message } });
      return;
    }
    if (res.error) { setFeedState({ loading: false, error: importErrorText(res, t) }); return; }
    setFeedState({ loading: false, error: '' });
    setPendingImport({ headers: res.headers, rows: res.rows, suggestions: res.suggestions, listing: res.listing || null, host: res.host || '', url });
  }, [t]);

  const handleCsvFile = useCallback((e) => {
    readCsvFile(e.target.files?.[0]);
    e.target.value = '';
  }, [readCsvFile]);

  // Debounce the OS file dialog: a double-click on Continue used to stack
  // two blocking native dialogs (cowork R2 fynd 2).
  const lastDialogOpen = useRef(0);
  const openCsvDialog = useCallback(() => {
    const now = Date.now();
    if (now - lastDialogOpen.current < 1200) return;
    lastDialogOpen.current = now;
    csvInputRef.current?.click();
  }, []);

  const handleReviewConfirm = useCallback((finalHeaders) => {
    if (!pendingImport) return;
    releasePreviousImport(pendingImport.url || pendingImport.host || '');
    useTableStore.getState().importData(finalHeaders, pendingImport.rows);
    try {
      mirrorCsvImagesToLibrary(finalHeaders, pendingImport.rows);
    } catch (err) {
      console.warn('[mirrorCsvImages] failed:', err?.message);
    }
    // Kom raderna ur golvet minns katalogen det (kalkylarksuppmaningen).
    noteImportSource(pendingImport);
    csvImported.current = true;
    setPendingImport(null);
    setStep(3); // CSV handled → advance to Template
  }, [pendingImport]);

  const canNext = (() => {
    if (step === 0) return !!role;
    if (step === 1) return !!industry;
    if (step === 2) return !!dataChoice;
    if (step === 3) return !!template;
    return false;
  })();

  const onNext = useCallback(() => {
    if (step < 3) {
      // Leaving the Data step → actually apply the chosen data source.
      if (step === 2) {
        if (dataChoice === 'csv') {
          if (!csvImported.current) {
            openCsvDialog(); // review flow advances on confirm
            return;
          }
        } else if (dataChoice === 'feed') {
          // MÅSTE stå före `else`-grenen: den kör applyBlank(), så ett
          // "Fortsätt" innan feeden hämtats hade tömt tabellen i stället för
          // att vänta. Och att bara returnera tyst läser som att ingenting
          // hände — samma fälla som CSV-dörren redan lärt sig (cowork R2).
          if (!csvImported.current) {
            setFeedState((s) => ({ ...s, error: t('obFeedFetchFirst') }));
            return;
          }
        } else if (dataChoice === 'sample') {
          applySampleData();
        } else {
          applyBlank();
        }
      }
      setStep((s) => s + 1);
      return;
    }
    // Last step → apply template styles, finish, open editor. templateId
    // rides along so the rest of the app (template gallery marker, Kaisa's
    // proactive "no template picked yet" check) knows the wizard's choice —
    // without it Kaisa contradicted the wizard (cowork R2 fynd 4).
    if (template) {
      const docStyles = mapTemplateToDocumentStyles(template);
      useCatalogPageStore.setState({
        documentStyles: { ...useCatalogPageStore.getState().documentStyles, ...docStyles, templateId: template.id },
      });
    }
    finish();
    navigate(catalogPath);
  }, [step, dataChoice, template, applySampleData, applyBlank, finish, navigate, openCsvDialog, catalogPath, t]);

  // Step 0 Back returns to the front-door fork; deeper steps go back one.
  const onBack = useCallback(() => {
    setStep((s) => {
      if (s === 0) { setMode(null); return 0; }
      return s - 1;
    });
  }, []);

  // "Generate from a spreadsheet" path — runs the deterministic conductor
  // (0 credits) end-to-end, then lands the user in the finished catalog.
  const runGenerate = useCallback((csvText, vibe, brandNameInput, imageManifest, stylePreset, feedTable, siteIdentity, ownHost, siteStory) => {
    try {
      // 🔑 HENNES ARBETE MÅSTE HAMNA DÄR DET INTE RADERAS (kort
      // `demo-save-loses-the-work`, Calle 2026-09-04: "borde finnas tydlig
      // Spara knapp på demo … varpå efter det steget finns datan kvar").
      //
      // MÄTT: demo-onboardingen skrev till de OPREFIXADE basnycklarna
      // (`produlog-data` m.fl.), för `enterGuestMode('__onboarding_blank__')`
      // sätter inget gäst-workspace-id. Och `DemoPage` säkerhetskopierar exakt
      // de nycklarna vid mount och ÅTERSTÄLLER dem vid unmount — raderar dem
      // när kopian var null, vilket den är för en förstagångsbesökare. Klicket
      // på "registrera dig för att spara" navigerar till `/`, DemoPage
      // avmonteras, och arbetet är borta INNAN registreringsformuläret ens
      // visats. `claimGuestWorkspace` hittade sedan tomt och nollade anspråket
      // tyst. Löftet var alltså strukturellt omöjligt att hålla.
      //
      // Fixen är inte ett nytt lager: gäst-vägen INNE i appen löser redan
      // detta (`brandIngest.js:616-621`) genom att ta ett eget `guest-<id>`
      // innan inläsningen skriver. Då bär alla persists prefixet
      // `ws-guest<id>-`, som DemoPage varken kopierar eller rör — och
      // `claimGuestWorkspace` hittar arbetet via markörens workspaceId.
      //
      // Bara HENNES källa (butiksadress eller kalkylark) — aldrig vår
      // exempelfeed eller ett demo-varumärke. Att bära över Majas linne till
      // hennes nya konto vore ett sämre fel än att tappa det.
      if (demoMode && ownHost) {
        try { startOwnStoreBrand(ownHost); } catch { /* eget utrymme är en förbättring, aldrig ett villkor */ }
      }
      // Demo onboarding is a fresh "spreadsheet in, catalog out" flow, but a demo
      // brand may already be loaded (the /demo brand picker, or a previous run in
      // this session). Its identity + cover would otherwise bleed into the
      // generated catalog — cowork fynd 2: Maja's wordmark logo, "slow cloth"
      // linen story and linen hero photo landed on a skincare catalog. Neutralise
      // the previous brand BEFORE generating so the cover renders only from the
      // new brand name. generateCatalog re-sets brandName right after. Public
      // store actions only — the manual flow (non-demo) is untouched (guardrail 1).
      if (demoMode) {
        useProfileStore.getState().resetForGuest?.();
        useCatalogPageStore.getState().resetPagesForGuest?.();
        // 🔑 OCH KATALOGENS STILAR. resetPagesForGuest nollar sidorna men inte
        // documentStyles, och seedPageHeader/seedChapters hoppar medvetet över
        // ett redan satt sidhuvud eller en gruppering ("hennes val vinner").
        // En andra inläsning i samma gästutrymme ärvde därför förra butikens
        // sidhuvud: Galo-katalogen sa "goatlane.com" (Calle 2026-11-01).
        // Tomt objekt = defaultDocumentStyles, samma start som en förstagångs-
        // besökare; generateCatalog lägger mallen ovanpå direkt efter.
        useCatalogPageStore.getState().loadCatalogState({ documentStyles: {}, overrides: {} });
        // Fresh image library each run: re-running the demo generate would
        // otherwise ADD a second "product images" folder on top of the first,
        // so the verify dialog asked about the same files twice (cowork fynd 4:
        // "5 kunde jag inte koppla" with lifestyle-bathroom-shelf.svg ×2).
        // guestMode:true keeps demo images out of IDB; hydrated:true stops a
        // late hydrate from re-populating them.
        useImageStore.setState({ folders: [], guestMode: true, hydrated: true });
        // 🔑 OCH PEKAREN TILL BILDMAPPEN MÅSTE FÖLJA MED (Calle 2026-09-07,
        // goatlane från gästens startsida: INGA produktbilder, bara
        // bokstavscirklar).
        //
        // MÄTT: katalogen slår upp produktbilder i de mappar
        // `catalogProductImageType` pekar ut (`useImageLookup`) — en FOLDER-ID,
        // inte "alla bilder". Ett demo-varumärke sätter den till sin egen
        // seed-mapp (useWorkspaceStore:118 — vars kommentar beskriver exakt det
        // här felet för varumärkesbyten). Raden ovanför kastar mapparna, men
        // pekaren stod kvar på det raderade demo-varumärkets id, och de nyss
        // speglade goatlane-bilderna låg i en mapp ingen tittade i.
        // Auto-detekteringen i CatalogPage räddade inget: den kör BARA när
        // pekaren är `null` ("aldrig satt"), och den var satt — till en död id.
        // `null` betyder alltså "hitta rätt mapp åt mig", och det är vad en
        // färsk gästgenerering behöver.
        // Och KOLUMNVALET med — av exakt samma skäl, fast värre: det är en lista
        // med INDEX (`catalogSelectedColumns`), och index 5 i Majas tabell är en
        // helt annan kolumn än index 5 i goatlanes. Ett val som överlevde från
        // förra varumärket pekar alltså på godtyckliga kolumner i den nya
        // tabellen — Calle 2026-09-07: "det verkade vara fel sorts bildkolumn
        // som var aktiverad som start efter URL-importen". `null` = auto-valt,
        // alltså "välj åt mig ur den här tabellen".
        useUiPrefsStore.setState({
          catalogProductImageType: null,
          catalogCategoryImageType: null,
          catalogSelectedColumns: null,
        });
      }
      // En feed kommer FÄRDIGTYPAD (feedToTypedTable → typeTable + specens egen
      // kunskap om `link`/`image_link`). Att serialisera den till CSV och låta
      // buildCatalogPlan typa om den hade kastat bort just det — och återinfört
      // buggen där produktsidans URL renderas som en trasig bild. Kärnan tar
      // redan emot headers/rows direkt, så feeden går in genom den dörren.
      const source = feedTable
        ? { headers: feedTable.headers, rows: feedTable.rows }
        : { csv: csvText };
      // Butikens avlästa identitet går in genom dirigentens BEFINTLIGA
      // brandProfile-dörr (buildCatalogPlan → normalizeBrand → applyCatalogPlan
      // → setBrandLogo/setBrandColors) — ingen ny skrivväg (skyddsräcke 1).
      // Identitet är hennes (logga, färger); formen förblir mallens. Det är
      // det som gör att omslaget nu bär HENNES logga i stället för bara namnet.
      const brandProfile = (brandNameInput || siteIdentity) ? {
        ...(brandNameInput ? { brandName: brandNameInput } : {}),
        ...(siteIdentity?.logo ? { logo: siteIdentity.logo } : {}),
        ...(siteIdentity?.url ? { siteUrl: siteIdentity.url } : {}),
        ...(siteIdentity?.spec?.accentColor ? {
          colors: [siteIdentity.spec.bgColor, siteIdentity.spec.textColor, siteIdentity.spec.accentColor].filter(Boolean),
        } : {}),
      } : undefined;
      // 🔑 DEN TOMMA VIBEN FYLLS AV SAJTEN (`signals-fill-empty-vibe`).
      //
      // MÄTT 2026-09-07: `resolveVibe('')` faller till `nordic-minimal` "som
      // standard" (`vibeRules.js:128`) — goatlane och en apotekare fick samma
      // mall, trots att SAMMA svar bar deras uppmätta form. Formuläret bad
      // därför människan om looken (`obGenerateBody`: "describe the look")
      // som maskinen redan mätt och slängde. Samma defektklass som loggan,
      // story-sidan och kontakten: vi hämtar det, det når aldrig fram.
      //
      // Bryggan är inert så fort hon sagt något själv: skriven vibe eller
      // valt stilkort vinner, och en osäker avläsning (botvägg, samtyckesruta)
      // ger `null` → dagens standard, oförändrad. Presetet appliceras via
      // EXAKT samma väg som ett klick på kortet — ingen ny skrivväg.
      let effVibe = vibe;
      let effPreset = stylePreset;
      let siteTraits = [];
      if (!effVibe && !effPreset && siteIdentity?.spec) {
        try {
          const site = readSite(siteIdentity.spec);
          const picked = presetForSite(site);
          const preset = picked && STYLE_PRESETS.find((x) => x.id === picked);
          if (preset) {
            effVibe = preset.vibe;
            effPreset = preset.id;
            siteTraits = siteStyleTraits(site.signals);
          }
        } catch { /* formen är en förbättring, aldrig ett villkor */ }
      }
      // En ny butik: förra butikens orörda logga, berättelse och omslagsbild
      // släpps FÖRE dirigenten, så den här butikens värden fyller platserna
      // (Calle 2026-11-03: morjas logga och omslag på asket-katalogen).
      const importUrl = siteIdentity?.url || ownHost || feedTable?.host || '';
      releasePreviousImport(importUrl);
      const { decisions } = generateCatalog({ ...source, vibe: effVibe, brandProfile });
      // I det arbetsutrymme raderna nu landat i: kom de ur golvet minns
      // katalogen det, så kalkylarksuppmaningen kan hålla kvittots löfte.
      noteImportSource(feedTable);
      // Skälet ska säga VARIFRÅN mallen kom. Utan den här raden står det
      // "Valde Editorial för 'bold editorial magazine, high contrast'" — ord
      // hon aldrig skrivit, alltså en gåta i stället för en förklaring.
      // Display-only: rälsen visar `reason` på hover.
      if (siteTraits.length) {
        const tmpl = decisions?.find((d) => d.key === 'template');
        if (tmpl) tmpl.reason = `Valde ${tmpl.value} ur din sajt: ${siteTraits.join(', ')}`;
      }
      // Butikens egna miljöbilder slår packshoten dirigenten just valde. Samma
      // gardade dörr som verktygets importväg — den byter BARA ut vårt sämsta
      // förslag, aldrig en bild hon valt.
      if (feedTable?.coverCandidates?.length) {
        try {
          const { headers: th, rows: tr } = useTableStore.getState();
          adoptSiteCoverImage(feedTable.coverCandidates, th || [], tr || [], importUrl);
        } catch { /* omslaget är en förbättring, aldrig ett villkor */ }
      }
      // onboarding-visual-style-presets: a chosen preset applies its template +
      // curated palette AFTER the engine's vibe pick (the preset is the explicit
      // choice → it wins). Same public engine as the manual Design panel.
      if (effPreset) applyStylePreset(effPreset);
      // En butiksimport landar i KORT även när förinställningen ur sajten
      // (t.ex. Tokyo → tabell) lagts på ovan (mätt 2026-11-26: prislista med
      // frimärksbilder, oläslig i mobilen). Har hon själv valt en stil gäller
      // hennes val; planen räknade kapitlen för kort (buildCatalogPlan 4b).
      if (siteIdentity?.url && !stylePreset && useCatalogPageStore.getState().documentStyles?.layout === 'table') {
        useCatalogPageStore.getState().setDocumentStyle({ layout: 'cards' });
      }
      // HENNES FÄRGER, inte förinställningens (mätt 2026-11-26: kvittot sa
      // "dina färger följde med ✓" men L:a Brukets svartvita sajt fick
      // rosaröda priser, #c44556, ur Tokyo-paletten som lades på ovan).
      // Förinställningen kom ur sajten, inte ur hennes val, så sajtens palett
      // vinner. Samma mappning som den inbyggda dirigenten (designExistingCatalog).
      // Calle 2026-12-10: hela utseendet, inte bara paletten. Växeln Varumärkets slås på för
      // färger (papper, ytor, bildernas färg) och typsnitt, så katalogen ser ut som butiken och
      // Mallens är ett klick bort.
      if (siteIdentity?.spec && !stylePreset) {
        try { applyBrandLook(); } catch { /* utseendet är en förbättring, aldrig ett villkor */ }
      }
      // ── BUTIKENS EGNA ORD OCH UPPGIFTER (Calles beslut 2026-09-07: gästen
      // ska få samma katalog som den inloggade) ──────────────────────────────
      //
      // MÄTT samma dag: `adoptSiteIdentity` — den som skriver brand story,
      // kontaktuppgifter och TÄNDER sidorna — hade exakt EN anropare i hela
      // repot (`finishImport`, bara från den inloggade importdialogen). Gästens
      // dörr hämtade logga och färger själv men aldrig det här. Tre symptom, en
      // rot: ingen story → Brand story-sidan släcktes som tom, inga
      // kontaktfält → inget kontaktblock på omslaget.
      //
      // 🔑 HÄR, INTE TIDIGARE. `resetForGuest()` några rader upp nollar
      // profilen; allt som skrivits före den raden är borta. Och HÄR, INTE
      // SENARE: `pruneEmptySpecialPages` nedan släcker Brand story-sidan som
      // "tom" — skrivningen måste hinna först. `adoptSiteStoryAndContact`
      // tänder sedan sidan själv, så ordningen håller även om prune hann före.
      const storyUrl = siteIdentity?.url || '';
      const writeStory = (data) => {
        if (!data) return;
        try { adoptSiteStoryAndContact(data, storyUrl, { fresh: true }); } catch { /* en förbättring, aldrig ett villkor */ }
      };
      if (siteStory) {
        writeStory(siteStory);
      } else if (storyUrl) {
        // Klicket hann före hämtningen. Då hämtar vi den här — fire-and-forget,
        // efter genereringen, så den inte kan hamna före `resetForGuest`.
        fetchSiteStory(storyUrl).then(writeStory).catch(() => { /* katalogen är hel ändå */ });
      }
      // Släck specialsidor som skulle bli TOMMA (`ur-goatlane-empty-collection-page`).
      // Måste ligga EFTER generateCatalog: det är den som skriver varumärkets
      // profil, och det är profilen sidorna hämtar sitt innehåll ur. Frågar
      // sidan om innehåll, aldrig var datat kom ifrån — en butiksimport,
      // en CSV och en framtida Drive-mapp gallras likadant.
      // Samma regel som exporten använder (specialPageContent.js).
      useCatalogPageStore.getState().pruneEmptySpecialPages((page) => specialPageHasContent(page, useProfileStore.getState()));
      // Hand the conductor's decisions + the vibe to the catalog review rail
      // (the vibe feeds the optional "Refine with AI" action there).
      // KVITTOT bor här sedan 2026-11-30: en inklistrad adress går direkt till
      // katalogen (inget mellansteg), så det som stod i rutan före Generera
      // står först i katalogens rad, utan att täcka katalogen.
      const importReceipt = (() => {
        if (!feedTable?.rows?.length || !(siteIdentity?.url || ownHost)) return null;
        const n = feedTable.rows.length;
        const total = feedTable.listing?.total || feedTable.total || n;
        // Golvet läser upp till tre kategorier: kvittot säger vilka (2026-11-30).
        const chs = feedTable.listing?.chapters || [];
        const chList = chs.length > 1 ? `${chs.slice(0, -1).join(', ')} ${t('genImportAnd')} ${chs[chs.length - 1]}` : '';
        const parts = [chList ? t('genImportCountFrom', n, Math.max(total, n), chList) : t('genImportCount', n, Math.max(total, n))];
        if (siteIdentity?.logo) parts.push(t('genImportLogo'));
        if (siteIdentity?.spec?.accentColor) parts.push(t('genImportColors'));
        return { key: 'import', label: t('genImportLabel'), value: parts.join(' · '), reason: total > n ? t('genImportRest') : '' };
      })();
      useGenerationStore.getState().setDecisions(importReceipt ? [importReceipt, ...(decisions || [])] : (decisions || []), effVibe || '');
      // onboarding-image-step: import the dropped product images into the
      // library and link them to products by SKU-in-filename — WITHOUT moving
      // anything and WITHOUT re-synthesizing the table (the CSV is the data
      // source). Reuses the same public store actions as the folder door +
      // FolderView, so the manual mode stays untouched (guardrail 1). 0 credits.
      const imgs = imageManifest?.images || [];
      if (imgs.length) {
        const imageStore = useImageStore.getState();
        const folderId = imageStore.addFolder(null, t('obImagesFolderName'), { types: ['product'] });
        imageStore.addImages(folderId, imgs.map((im) => ({ name: im.name, src: im.dataUrl })));
        // generateCatalog just wrote the table via importData → read its SKUs.
        const { headers, rows } = useTableStore.getState();
        const skus = collectSkus(headers, rows);
        imageStore.autoLinkImagesBySku(skus);

        // onboarding-verifying-dialog: any image that DIDN'T match a product by
        // SKU-in-filename would otherwise land as a placeholder. If there are
        // such images AND products with SKUs to link to, show a short verifying
        // step (fuzzy suggestion → confirm) before the editor. Only asks when
        // there's a real gap to fill; otherwise straight through.
        const manifestSrcs = new Set(imgs.map((im) => im.dataUrl));
        const newImgs = imageStore.getAllImages().filter((i) => manifestSrcs.has(i.src));
        const { unmatched } = matchImagesToSkus(newImgs, skus);
        const products = buildMatchProducts(headers, rows);
        if (unmatched.length && products.length) {
          const unmatchedImgs = newImgs.filter((i) => unmatched.includes(i.id));
          const suggestions = suggestImageMatches(unmatchedImgs, products);
          useGenerationStore.getState().setDecisions(decisions || [], effVibe || '');
          setPendingImageVerify({ suggestions, products });
          return; // wait for the verifying step — don't finish/navigate yet
        }
      }
    } catch (err) {
      console.warn('[onboarding] generate failed:', err?.message);
    }
    finish();
    navigate(catalogPath);
  }, [finish, navigate, t, catalogPath, demoMode]);

  // "Drop a folder" path — deterministic folder ingest (0 credits): builds the
  // enriched image library + a catalog from the folder, then lands in the editor.
  // Reuses the SAME engine as the Kaisa/library doors (single source).
  const runFolderIngest = useCallback((plan, vibe, brandNameInput) => {
    (async () => {
      try {
        plan.vibe = vibe;
        plan.brandProfile = brandNameInput ? { brandName: brandNameInput } : undefined;
        const result = await applyIngestPlan(plan);
        let gaps = result.gaps || [];
        // Fas 2 — same PDF interpretation the Kaisa door runs, now here too:
        // any PDF the deterministic engine couldn't read gets AI-interpreted
        // (login/credit-gated). No spreadsheet → the PDFs ARE the data source,
        // so import them; otherwise keep the spreadsheet (PDF rows stay a gap).
        if (plan.interpretable?.length) {
          const { products } = await interpretAllPdfs(plan.interpretable);
          if (products.length && plan.dataMode !== 'sheet') {
            // AI-extracted rows are the hallucination-prone step — gate them
            // behind the SAME review as a CSV import (wrong prices must be
            // curated before becoming catalog truth) instead of importing
            // silently. Defer finish/navigate until the user confirms.
            const table = productsToTable(products);
            useGenerationStore.getState().setDecisions(result.decisions || [], vibe || '', gaps);
            setPendingImport({
              headers: table.headers,
              rows: table.rows,
              suggestions: inferColumnTypes(table.headers, table.rows),
              onConfirm: (finalHeaders) => {
                useTableStore.getState().importData(finalHeaders, table.rows);
                try { mirrorCsvImagesToLibrary(finalHeaders, table.rows); } catch { /* ignore */ }
                useGenerationStore.getState().setDecisions(result.decisions || [], vibe || '', gaps.filter((g) => g.kind !== 'unparsed-file'));
                setPendingImport(null); finish(); navigate(catalogPath);
              },
              onCancel: () => { setPendingImport(null); finish(); navigate(catalogPath); },
            });
            return; // wait for the review — don't finish/navigate yet
          }
        }
        useGenerationStore.getState().setDecisions(result.decisions || [], vibe || '', gaps);
      } catch (err) {
        console.warn('[onboarding] folder ingest failed:', err?.message);
      }
      finish();
      navigate(catalogPath);
    })();
  }, [finish, navigate, catalogPath]);

  // "Start from an example" — sample data + the default template, straight
  // into the editor. One click, zero decisions.
  const runSample = useCallback(() => {
    applySampleData();
    const tmpl = resolveVibe('').template;
    if (tmpl) {
      const docStyles = mapTemplateToDocumentStyles(tmpl);
      useCatalogPageStore.setState({
        documentStyles: { ...useCatalogPageStore.getState().documentStyles, ...docStyles, templateId: tmpl.id },
      });
    }
    finish();
    navigate(catalogPath);
  }, [applySampleData, finish, navigate, catalogPath]);

  // Column review must render before the mode screens: the PDF-interpret gate
  // (runFolderIngest) sets pendingImport while a door is still mounted — with
  // the door checked first, the review could never appear (latent bug in the
  // folder door, inherited by the unified door).
  if (pendingImport) {
    return (
      <div className="pl-root" style={{ position: 'fixed', inset: 0, zIndex: 9999, overflow: 'auto', background: 'var(--bg)' }}>
        <ColumnReviewStep
          headers={pendingImport.headers}
          rows={pendingImport.rows}
          suggestions={pendingImport.suggestions}
          onConfirm={pendingImport.onConfirm || handleReviewConfirm}
          onCancel={pendingImport.onCancel || (() => setPendingImport(null))}
        />
      </div>
    );
  }

  // onboarding-verifying-dialog: after generate, images that didn't SKU-match
  // get a short verifying step before the editor (links via the public image
  // store, then lands in /catalog). Renders before the mode screens for the
  // same reason ColumnReviewStep does (a door may still be mounted).
  if (pendingImageVerify) {
    const done = (matches) => {
      if (matches?.length) {
        const imageStore = useImageStore.getState();
        for (const m of matches) imageStore.bulkUpdateImageTags([m.imageId], { skus: [m.sku] });
      }
      setPendingImageVerify(null); finish(); navigate(catalogPath);
    };
    return (
      <div className="pl-root" style={{ position: 'fixed', inset: 0, zIndex: 9999, overflow: 'auto', background: 'var(--bg)' }}>
        <TopBar onSkip={() => done([])} />
        <div style={{ flex: 1, overflow: 'auto', background: 'var(--bg)' }}>
          <VerifyImagesStep
            suggestions={pendingImageVerify.suggestions}
            products={pendingImageVerify.products}
            onConfirm={done}
            onSkip={() => done([])}
          />
        </div>
      </div>
    );
  }

  // "One door in" — THE first screen (fable-2). The old three-way fork stays
  // reachable under "More ways in"; every classic path below is untouched.
  if (mode === null) {
    return <UnifiedDoor onBuild={runFolderIngest} onSample={runSample} onMore={() => setMode('fork')} onSkip={finish} />;
  }
  if (mode === 'fork') {
    return <ModeFork onBack={() => setMode(null)} onManual={() => { setMode('manual'); setStep(0); }} onGenerate={() => setMode('generate')} onFolder={() => setMode('folder')} onSkip={finish} />;
  }
  if (mode === 'generate') {
    return <GenerateFlow onBack={demoMode ? null : () => setMode('fork')} onSkip={finish} onGenerate={runGenerate} demoMode={demoMode} />;
  }
  if (mode === 'folder') {
    return <FolderFlow onBack={() => setMode('fork')} onSkip={finish} onBuild={runFolderIngest} />;
  }

  return (
    <div className="pl-root" style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', flexDirection: 'column' }}>
      <TopBar onSkip={finish} />
      <ProgressRail step={step} />
      <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1.05fr 1fr', minHeight: 0 }}>
        <div style={{ padding: '64px 56px', background: 'var(--bg)', overflow: 'auto' }}>
          {step === 0 && <RoleStep role={role} setRole={setRole} />}
          {step === 1 && <IndustryStep industry={industry} setIndustry={setIndustry} />}
          {step === 2 && <DataStep choice={dataChoice} setChoice={setDataChoice} industry={industry} onBrowseCsv={openCsvDialog} onCsvFile={readCsvFile} onFeedUrl={handleFeedUrl} feedState={feedState} />}
          {step === 3 && <TemplateStep template={template} setTemplate={setTemplate} />}
        </div>
        <RightPreview industry={industry} dataChoice={dataChoice} template={template} step={step} />
      </div>
      <BottomBar step={step} canNext={canNext} onBack={onBack} onNext={onNext} />
      <input ref={csvInputRef} type="file" accept=".csv,text/csv" style={{ display: 'none' }} onChange={handleCsvFile} />
    </div>
  );
}
