import { useState } from 'react';
import { useT } from '../../i18n/useI18n';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useCatalogSelectionStore from '../../hooks/useCatalogSelection';
import { pageTextStyle } from '../../lib/pageTextStyle';
import EditablePageText from './EditablePageText';
import useCoverDrag from '../../hooks/useCoverDrag';
import { resolveDividerStyle } from '../../lib/dividerStyle';

export default function TocAutoContent({ categories, documentStyles, categoryPageMap = {}, pageColors = {}, bareMode = false, editable = false, zoom = 1 }) {
  const t = useT();
  const ds = documentStyles || {};
  const setPageColors = useCatalogPageStore((s) => s.setPageColors);
  const overrides = useCatalogPageStore((s) => s.overrides);
  const select = useCatalogSelectionStore((s) => s.select);
  const [editingTitle, setEditingTitle] = useState(false);

  // Drag-to-move the title (single click selects, double click edits). The list
  // is auto-generated from catalog categories, so it isn't individually movable.
  const canDrag = editable && !bareMode;
  // Per-template composition: title alignment + accent motif.
  const align = ds.coverAlign === 'left' ? 'left' : 'center';
  const accent = ds.coverAccent || 'rule';
  const dTitle = useCoverDrag({ eid: 'toc-title', role: 'pageTitle', zoom, enabled: canDrag });
  const dDivider = useCoverDrag({ eid: 'toc-divider', role: 'coverDivider', zoom, enabled: canDrag });
  const guard = (d, fn) => () => {
    if (d.wasDragged.current) { d.wasDragged.current = false; return; }
    fn();
  };
  const offOf = (eid) => {
    const o = overrides[eid]?.overrides;
    return o && (o.dx || o.dy) ? { transform: `translate(${o.dx || 0}px, ${o.dy || 0}px)` } : null;
  };

  const font = ds.headerFontFamily || ds.fontFamily || 'Georgia, serif';
  const color = pageColors.customTextColor || ds.cellColor || '#334155';
  const headingColor = pageColors.customTextColor || ds.headerColor || '#1e293b';
  const borderColor = ds.borderColor || '#e2e8f0';
  // Page-level options (selectable on the TOC card; defaults preserve the
  // original behaviour).
  const title = pageColors.tocTitle || t('tableOfContents');
  const showSub = pageColors.tocShowSub !== false;
  const showPageNumbers = pageColors.tocShowPageNumbers !== false;
  const showRule = pageColors.showRule !== false;
  // Divider as a shared object type (see resolveDividerStyle / FrontCover).
  const dv = resolveDividerStyle({
    ds, override: overrides['toc-divider']?.overrides, page: pageColors,
    fallbackColor: borderColor, fallbackLength: 50,
  });
  const ruleColor = dv.color;
  const visible = (categories || []).filter((entry) => {
    const level = typeof entry === 'string' ? 0 : (entry.level ?? 0);
    return showSub || level === 0;
  });

  return (
    <div data-cover-root data-cover-zoom={zoom} style={{ padding: 40, fontFamily: font }}>
      <EditablePageText
        value={title}
        editing={editingTitle}
        onStartEdit={() => { if (bareMode) return; setEditingTitle(true); select('toc-title', 'pageTitle'); }}
        onCommit={(v) => setPageColors(pageColors.id, { tocTitle: v })}
        onStopEdit={() => setEditingTitle(false)}
        onSelect={canDrag ? guard(dTitle, () => { if (!bareMode) select('toc-title', 'pageTitle'); }) : undefined}
        onPointerDown={canDrag ? dTitle.onPointerDown : undefined}
        placeholder={t('tableOfContents')}
        bareMode={bareMode}
        eid="toc-title" role="pageTitle"
        dataStyleTarget="header" dataStyleLabel="Header font & size"
        style={{
          ...pageTextStyle('pageTitle', ds, overrides['toc-title']?.overrides, { defaultVariant: 'M', fallbackColor: headingColor }),
          textAlign: align,
          marginBottom: 8,
          ...offOf('toc-title'),
        }}
      />
      {/* Accent — rule / dot / asterisk, shared with the cover / Collection pages */}
      {showRule && (
        <div
          data-element-id="toc-divider" data-role="coverDivider"
          data-style-target="rule" data-style-label="Contents divider"
          onPointerDown={canDrag ? dDivider.onPointerDown : undefined}
          onClick={bareMode ? undefined : (canDrag ? guard(dDivider, () => select('toc-divider', 'coverDivider')) : () => select('toc-divider', 'coverDivider'))}
          style={{
            margin: align === 'left' ? '0 0 36px' : '0 auto 36px',
            cursor: bareMode ? undefined : (canDrag ? 'move' : 'pointer'),
            ...(accent === 'dot'
              ? { width: Math.max(dv.thickness * 6, 12), height: Math.max(dv.thickness * 6, 12), borderRadius: '50%', backgroundColor: ds.accentColor || ruleColor }
              : accent === 'asterisk'
                ? { fontSize: Math.max(dv.thickness * 14, 28), lineHeight: 1, color: ds.accentColor || ruleColor }
                : { width: dv.length, height: dv.thickness, backgroundColor: ruleColor }),
            ...offOf('toc-divider'),
          }}
        >
          {accent === 'asterisk' ? '✳' : null}
        </div>
      )}
      <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {visible.map((entry, i) => {
          // Support both old format (plain string) and new format ({ name, level })
          const name = typeof entry === 'string' ? entry : entry.name;
          const level = typeof entry === 'string' ? 0 : (entry.level ?? 0);
          const isSub = level > 0;
          const pageNum = categoryPageMap[name] || '';

          return (
            <li
              key={i}
              style={{
                fontSize: isSub ? 13 : 16,
                padding: isSub ? '8px 0 8px 28px' : '12px 0',
                borderBottom: isSub ? `1px solid ${borderColor}33` : `1px solid ${borderColor}`,
                color: isSub ? (ds.cellColor || '#64748b') : color,
                display: 'flex',
                alignItems: 'baseline',
                gap: 8,
              }}
            >
              <span
                data-style-target="body" data-style-label="Body text"
                style={{
                  fontWeight: isSub ? 400 : 500,
                  letterSpacing: isSub ? '0.01em' : undefined,
                }}
              >
                {name}
              </span>
              <span
                style={{
                  flex: 1,
                  borderBottom: showPageNumbers ? `1px dotted ${isSub ? borderColor + '88' : borderColor}` : 'none',
                  minWidth: 20,
                  marginBottom: 4,
                }}
              />
              {showPageNumbers && (
                <span
                  style={{
                    fontSize: isSub ? 12 : 14,
                    color: isSub ? (ds.cellColor || '#94a3b8') : headingColor,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {pageNum}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {visible.length === 0 && (
        <p style={{ color: '#94a3b8', textAlign: 'center', marginTop: 20, fontSize: 14 }}>
          {t('catalogNeedsProducts')}
        </p>
      )}
    </div>
  );
}
