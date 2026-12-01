/* Editor top app bar — Direction B (Instrument).
   Ported from Design/20260518/handoff/surfaces/editor-app.jsx (AppBar).
   Chrome-only: wrapped in .pl-root so the scoped dark reset applies here
   while the existing Tailwind editor body stays untouched. Every control
   is wired to real behavior (no dead buttons): Mode toggle drives the
   parent's mode, Export dispatches the existing produlog:open-export
   event, Present calls the parent's presentation handler. */

import { CAPS } from '../../lib/chromeMetrics';
import { useT, useLang, useSetLang } from '../../i18n/useI18n';
import { useDemoMode } from '../demo/DemoContext';
import useUiPrefsStore from '../../store/useUiPrefsStore';
import SaveStatusIndicator from './SaveStatusIndicator';
import { COLOR_MODE_CYCLE, COLOR_MODE_NEXT_LABEL } from '../layout/Navigation';
import FeedbackButton from '../layout/FeedbackButton';
import ProfileButton from '../profile/ProfileButton';
import BrandSwitcher from '../workspace/BrandSwitcher';
import IngestUndoBar from '../ingest/IngestUndoBar';
import SectionRail from '../layout/SectionRail';
import { useState, useRef, useEffect } from 'react';


const I = {
  design: (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 19l7-7 3 3-7 7-3-3z" /><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" /><path d="M2 2l7.586 7.586" /><circle cx="11" cy="11" r="2" />
    </svg>
  ),
  data: (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="1" /><line x1="3" y1="9" x2="21" y2="9" /><line x1="3" y1="15" x2="21" y2="15" /><line x1="9" y1="3" x2="9" y2="21" />
    </svg>
  ),
  review: (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" />
    </svg>
  ),
  play: (
    <svg width="11" height="11" viewBox="0 0 10 10"><polygon points="2,1 9,5 2,9" fill="currentColor" /></svg>
  ),
  download: (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  ),
  save: (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" /><path d="M17 21v-8H7v8M7 3v5h8" />
    </svg>
  ),
};

export default function EditorAppBar({
  docName,
  onDocNameChange,
  mode,
  onModeChange,
  onPresent,
  onExport,
  onSaveTemplate,
}) {
  const isDemo = useDemoMode();
  const t = useT();
  const lang = useLang();
  const setLang = useSetLang();
  const appColorMode = useUiPrefsStore((s) => s.appColorMode);
  const setPref = useUiPrefsStore((s) => s.setPref);
  // Same three-state cycle as the Navigation toggle: auto → light → dark.
  const colorMode = COLOR_MODE_CYCLE[appColorMode] ? appColorMode : 'dark';
  const toggleColorMode = () => setPref('appColorMode', COLOR_MODE_CYCLE[colorMode]);
  return (
    <div
      className="pl-root"
      data-editor-appbar
      style={{ height: 48, background: 'var(--bg-2)', borderBottom: '1px solid var(--rule)', display: 'flex', alignItems: 'stretch', flexShrink: 0, color: 'var(--fg)' }}
    >
      {/* Inloggad: varumärkesväljaren och ångra-raden för en butiksimport.
          I demot stod Produlog-loggan + "Workspace Demo" här; huvudmenyn tog
          platsen 2026-11-30 (Calle: loggan behövs inte där, demobannern säger
          redan att det är ett demo). */}
      {!isDemo && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 14px', borderRight: '1px solid var(--rule)' }}>
          <BrandSwitcher asLabel />
          <IngestUndoBar />
        </div>
      )}

      {/* Section rail — Tabeller · Design word pair + the catalog title as the
          design-mode entity (inline rename + catalog menu). Replaces the old
          bare docName block AND the right-hand Design/Data tabs; the old
          CatalogSwitcher chevron's menu lives inside the rail now. Clicking
          DESIGN while in review mode returns to design. */}
      <SectionRail
        active="design"
        docName={docName}
        onDocNameChange={onDocNameChange}
        onDesignClick={() => onModeChange?.('design')}
        onSaveTemplate={onSaveTemplate}
      />

      {/* Ship cluster — the check-and-output actions (Review → Present → Save →
          Export) sit to the LEFT of the mode toggle. That way flipping
          Design↔Data never shoves the Design/Data tabs sideways: these
          design-only buttons appear/disappear here while the flex docname
          above absorbs the width, so the toggle stays put. */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0 12px', borderLeft: '1px solid var(--rule)' }}>
        <SaveStatusIndicator />
        {/* Review is a mode toggle, placed here as the check-before-output step.
            Ett andra klick stänger läget (Calle 2026-11-30). */}
        <button
          onClick={() => onModeChange?.(mode === 'review' ? 'design' : 'review')}
          aria-pressed={mode === 'review'}
          data-review-toggle
          className="pl-tt"
          data-tt={t('editorReview')}
          style={{
            display: 'flex', alignItems: 'center', gap: 6, padding: '6px 10px', fontSize: CAPS.fontSize, fontWeight: CAPS.fontWeight, cursor: 'pointer',
            color: mode === 'review' ? 'var(--accent)' : 'var(--fg-2)',
            background: mode === 'review' ? 'var(--accent-tint)' : 'transparent',
            border: '1px solid ' + (mode === 'review' ? 'var(--accent)' : 'var(--rule-2)'),
          }}
        >
          {I.review} {t('editorReview')}
        </button>
        {/* Secondary actions = icon-only with hover tooltip (big-app standard:
            Present is icon-only in Figma/Keynote/Pitch). Export stays labeled
            as the primary CTA. */}
        <button onClick={onPresent} className="pl-iconbtn pl-tt" data-tt={t('editorPresent')} aria-label={t('editorPresent')}>
          {I.play}
        </button>
        <button onClick={onExport} data-tour="export" className="pl-btn pl-btn-acid pl-btn-caps pl-tt" data-tt={t('editorExport')} style={{ fontSize: 10, padding: '8px 14px' }}>
          {I.download} {t('editorExport')}
        </button>
      </div>

      {/* Utility cluster — app-level nav (Images / theme / language / profile).
          Kept to the RIGHT of the mode toggle. The old "APP" caps label was
          removed as noise; it only labelled the Images icon. Tables nav stays
          omitted — the Catalogs/Workspace breadcrumb handles "back to data". */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0 12px' }}>
        <FeedbackButton />
        <MoreMenu
          colorModeLabel={COLOR_MODE_NEXT_LABEL[colorMode]}
          onToggleColorMode={toggleColorMode}
          langLabel={lang === 'en' ? 'Byt till svenska' : 'Switch to English'}
          onToggleLang={() => setLang(lang === 'en' ? 'sv' : 'en')}
        />
        <ProfileButton size={22} />
      </div>
    </div>
  );
}

// ⋯ — det man sällan ändrar (dom 2026-11-30): ljust/mörkt och språk. Hjälpen
// står kvar som egen knapp bredvid, den är en chattruta som hör till sin ikon.
function MoreMenu({ colorModeLabel, onToggleColorMode, langLabel, onToggleLang }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);
  const row = { display: 'block', width: '100%', textAlign: 'left', padding: '8px 12px', fontSize: 12, border: 0, background: 'transparent', color: 'var(--fg-2)', cursor: 'pointer' };
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button type="button" onClick={() => setOpen((o) => !o)} className="pl-iconbtn" aria-label="Mer" aria-expanded={open} data-more-menu-trigger>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></svg>
      </button>
      {open && (
        <div className="pl-grid-menu" style={{ position: 'absolute', right: 0, top: 'calc(100% + 6px)', zIndex: 60, minWidth: 200, padding: 4, borderRadius: 8, border: '1px solid var(--rule-2)' }}>
          <button type="button" style={row} onClick={() => { onToggleColorMode(); setOpen(false); }} aria-label="Toggle color mode">{colorModeLabel}</button>
          <button type="button" style={row} onClick={() => { onToggleLang(); setOpen(false); }}>{langLabel}</button>
        </div>
      )}
    </div>
  );
}
