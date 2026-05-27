/* global React, ReactDOM, PRODULOG_DEMO */
const { useState, useEffect, useRef, useMemo } = React;
const { brands } = window.PRODULOG_DEMO;

/* =========================================================================
   Produlog — Catalog Editor (UI proposal, Direction B)
   Sharper version of the existing editor:
   - Top app bar (workspace · doc title · save state · share/export)
   - Left sidebar with TABS (Pages / Design / Brand / Layout / Content / Assets)
   - Center: preview toolbar + paper canvas
   - Bottom page rail (always visible, drag-reorder)
   - Right inspector (selection-aware — shows props of selected element)
   ========================================================================= */

const brand = brands[0]; // Maja Linen Studio as the sample workspace

const SAMPLE_PAGES = [
  { id: 'p1', type: 'cover',     label: 'Cover',                 layout: 'cover-editorial' },
  { id: 'p2', type: 'inside',    label: 'Inside front',          layout: 'editorial-intro' },
  { id: 'p3', type: 'contents',  label: 'Contents',              layout: 'contents' },
  { id: 'p4', type: 'section',   label: 'Bedroom',               layout: 'section-divider' },
  { id: 'p5', type: 'product',   label: 'Bedroom · cards',       layout: 'cards' },
  { id: 'p6', type: 'product',   label: 'Bedroom · cards II',    layout: 'cards' },
  { id: 'p7', type: 'section',   label: 'Dining',                layout: 'section-divider' },
  { id: 'p8', type: 'product',   label: 'Dining · editorial',    layout: 'editorial' },
  { id: 'p9', type: 'product',   label: 'Dining · cards',        layout: 'cards' },
  { id: 'p10', type: 'product',  label: 'Living · cards',        layout: 'cards' },
  { id: 'p11', type: 'section',  label: 'Kitchen',               layout: 'section-divider' },
  { id: 'p12', type: 'product',  label: 'Kitchen · cards',       layout: 'cards' },
  { id: 'p13', type: 'stocklist',label: 'Stocklist',             layout: 'table' },
  { id: 'p14', type: 'back',     label: 'Back cover',            layout: 'back' },
];

/* ============================== APP BAR =============================== */
function AppBar({ docName, setDocName, mode, setMode, saveState }) {
  return (
    <div style={{ height: 48, background: 'var(--bg-2)', borderBottom: '1px solid var(--rule)', display: 'flex', alignItems: 'stretch', flexShrink: 0 }}>
      {/* Workspace */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 14px', borderRight: '1px solid var(--rule)' }}>
        <span style={{ width: 24, height: 24, background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--bg)', fontFamily: 'var(--mono)', fontSize: 12, fontWeight: 700 }}>P</span>
        <div className="mono" style={{ fontSize: 11 }}>
          <div className="caps" style={{ fontSize: 9, color: 'var(--fg-3)' }}>workspace</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--fg)' }}>
            <span>Maja Linen Studio</span>
            <Chevron />
          </div>
        </div>
      </div>

      {/* Crumb / doc name */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 16px', flex: 1 }}>
        <span className="mono" style={{ fontSize: 11, color: 'var(--fg-3)' }}>Catalogs / </span>
        <input
          value={docName}
          onChange={(e) => setDocName(e.target.value)}
          style={{ fontSize: 14, fontWeight: 500, color: 'var(--fg)', background: 'transparent', outline: 'none', border: 0, minWidth: 240 }}
        />
        <span className="mono caps" style={{ fontSize: 9, padding: '3px 6px', border: '1px solid var(--rule)', color: 'var(--fg-3)' }}>A4 · {SAMPLE_PAGES.length} pages</span>
        <SaveIndicator state={saveState} />
      </div>

      {/* Mode toggle */}
      <div style={{ display: 'flex', alignItems: 'center', borderLeft: '1px solid var(--rule)', borderRight: '1px solid var(--rule)' }}>
        {[
          { id: 'design', label: 'Design',  icon: <DesignIcon /> },
          { id: 'data',   label: 'Data',    icon: <TableIcon /> },
          { id: 'review', label: 'Review',  icon: <EyeIcon /> },
        ].map((m) => (
          <button key={m.id} onClick={() => setMode(m.id)} className="tt" data-tt={m.label}
            style={{ height: '100%', padding: '0 14px', display: 'flex', alignItems: 'center', gap: 8,
                     color: mode === m.id ? 'var(--accent)' : 'var(--fg-2)',
                     background: mode === m.id ? 'rgba(212,237,31,0.07)' : 'transparent',
                     borderBottom: '2px solid ' + (mode === m.id ? 'var(--accent)' : 'transparent'),
                     fontSize: 12, fontWeight: 500 }}>
            {m.icon} {m.label}
          </button>
        ))}
      </div>

      {/* Right actions */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '0 12px' }}>
        <button className="btn mono caps tt" data-tt="Present (P)" style={{ fontSize: 10, color: 'var(--fg-2)' }}>
          <PlayGlyph /> Present
        </button>
        <button className="btn-line btn mono caps" style={{ fontSize: 10, color: 'var(--fg)', padding: '8px 12px' }}>
          ⌘K Share link
        </button>
        <button className="btn-acid btn mono caps" style={{ fontSize: 10, padding: '8px 14px' }}>
          ↓ Export
        </button>
        <span style={{ width: 1, height: 22, background: 'var(--rule)', margin: '0 6px' }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--fg-3)' }}>
          <Avatar i={0} />
          <Avatar i={1} />
        </div>
      </div>
    </div>
  );
}

function SaveIndicator({ state }) {
  // 'saved' | 'saving' | 'dirty'
  const map = {
    saved:  { color: 'var(--fg-3)', text: 'Saved · 2s ago', dot: 'var(--fg-4)' },
    saving: { color: 'var(--accent)', text: 'Saving…',       dot: 'var(--accent)' },
    dirty:  { color: 'var(--fg-2)', text: 'Unsaved changes', dot: 'var(--fg-2)' },
  };
  const c = map[state] || map.saved;
  return (
    <span className="mono" style={{ fontSize: 10, color: c.color, display: 'flex', alignItems: 'center', gap: 6, marginLeft: 6 }}>
      <span style={{ width: 5, height: 5, borderRadius: '50%', background: c.dot }} />
      {c.text}
    </span>
  );
}

/* ============================== LEFT SIDEBAR =========================== */
function Sidebar({ tab, setTab, currentPage, setCurrentPage }) {
  const TABS = [
    { id: 'pages',   label: 'Pages',     icon: <PagesIcon /> },
    { id: 'design',  label: 'Design',    icon: <DesignIcon /> },
    { id: 'brand',   label: 'Brand',     icon: <BrandIcon /> },
    { id: 'layout',  label: 'Layout',    icon: <LayoutIcon /> },
    { id: 'content', label: 'Content',   icon: <ContentIcon /> },
    { id: 'assets',  label: 'Assets',    icon: <AssetsIcon /> },
  ];
  return (
    <div style={{ width: 296, flexShrink: 0, background: 'var(--bg-2)', borderRight: '1px solid var(--rule)', display: 'flex' }}>
      {/* Tab rail */}
      <div style={{ width: 48, borderRight: '1px solid var(--rule)', display: 'flex', flexDirection: 'column', alignItems: 'stretch' }}>
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className="tt" data-tt={t.label}
            style={{ height: 56, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4,
                     color: tab === t.id ? 'var(--accent)' : 'var(--fg-3)',
                     background: tab === t.id ? 'rgba(212,237,31,0.07)' : 'transparent',
                     borderRight: '2px solid ' + (tab === t.id ? 'var(--accent)' : 'transparent'),
                     transition: 'all 0.15s' }}>
            {t.icon}
            <span className="mono caps" style={{ fontSize: 8 }}>{t.label}</span>
          </button>
        ))}
      </div>
      {/* Tab content */}
      <div style={{ flex: 1, overflow: 'auto', minWidth: 0 }}>
        {tab === 'pages'   && <PagesPanel currentPage={currentPage} setCurrentPage={setCurrentPage} />}
        {tab === 'design'  && <DesignPanel />}
        {tab === 'brand'   && <BrandPanel />}
        {tab === 'layout'  && <LayoutPanel />}
        {tab === 'content' && <ContentPanel />}
        {tab === 'assets'  && <AssetsPanel />}
      </div>
    </div>
  );
}

/* ----- Pages panel: list of pages (different from page-rail thumbnails) */
function PagesPanel({ currentPage, setCurrentPage }) {
  return (
    <div>
      <PanelHeader title="Pages" tag={`${SAMPLE_PAGES.length} pages`}>
        <button className="iconbtn tt" data-tt="Add page"><PlusIcon /></button>
      </PanelHeader>
      <div style={{ padding: '4px 0' }}>
        {SAMPLE_PAGES.map((p, i) => {
          const isCurrent = p.id === currentPage;
          const isSection = p.type === 'section';
          return (
            <div key={p.id} onClick={() => setCurrentPage(p.id)}
              className="pick"
              style={{
                display: 'flex', alignItems: 'center', gap: 10, padding: '8px 16px',
                background: isCurrent ? 'rgba(212,237,31,0.06)' : 'transparent',
                borderLeft: '2px solid ' + (isCurrent ? 'var(--accent)' : 'transparent'),
              }}>
              <span className="mono" style={{ fontSize: 10, color: 'var(--fg-4)', width: 16 }}>{String(i + 1).padStart(2, '0')}</span>
              <span style={{ width: 24, height: 32, background: isSection ? brand.colors[2] : brand.colors[1], border: '1px solid var(--rule-2)' }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 12, color: isCurrent ? 'var(--accent)' : 'var(--fg)', fontWeight: isSection ? 600 : 400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.label}</div>
                <div className="mono caps" style={{ fontSize: 8, color: 'var(--fg-4)' }}>{p.type} · {p.layout}</div>
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ padding: '8px 16px', borderTop: '1px solid var(--rule)', display: 'flex', flexDirection: 'column', gap: 4 }}>
        <button className="btn-line btn mono caps" style={{ fontSize: 10, color: 'var(--fg-2)', justifyContent: 'center', padding: '8px' }}>
          <PlusIcon /> Add cover variant
        </button>
        <button className="btn mono caps" style={{ fontSize: 10, color: 'var(--fg-3)', justifyContent: 'center', padding: '8px' }}>
          + Add section divider
        </button>
      </div>
    </div>
  );
}

/* ----- Design panel: document-level styles ---------------------------- */
function DesignPanel() {
  return (
    <div>
      <PanelHeader title="Document design" />

      <Group title="Format">
        <Row label="Size">
          <Select value="A4 portrait" />
        </Row>
        <Row label="Bleed">
          <Number value={3} suffix="mm" />
        </Row>
        <Row label="Margins">
          <FourNumber values={[20, 20, 20, 20]} />
        </Row>
      </Group>

      <Group title="Typography">
        <Row label="Display">
          <FontPick value="Fraunces" weight={400} italic />
        </Row>
        <Row label="Body">
          <FontPick value="Inter Tight" weight={400} />
        </Row>
        <Row label="Mono">
          <FontPick value="JetBrains Mono" weight={400} />
        </Row>
        <Row label="Base size">
          <Slider value={11} min={8} max={16} unit="px" />
        </Row>
        <Row label="Line height">
          <Slider value={1.4} min={1} max={2} step={0.1} />
        </Row>
      </Group>

      <Group title="Color · Document">
        <Row label="Paper">
          <ColorChip color={brand.colors[1]} label={brand.colors[1]} />
        </Row>
        <Row label="Ink">
          <ColorChip color={brand.colors[0]} label={brand.colors[0]} />
        </Row>
        <Row label="Rules">
          <ColorChip color="#d8d1bf" label="Auto" />
        </Row>
      </Group>

      <Group title="Grid">
        <Row label="Show grid"><Toggle on /></Row>
        <Row label="Show rulers"><Toggle on /></Row>
        <Row label="Snap"><Toggle on /></Row>
        <Row label="Spacing guides"><Toggle off /></Row>
      </Group>
    </div>
  );
}

function BrandPanel() {
  return (
    <div>
      <PanelHeader title="Brand kit" tag="Linen / AW26">
        <button className="iconbtn tt" data-tt="New kit"><PlusIcon /></button>
      </PanelHeader>
      <div style={{ padding: '12px 16px' }}>
        <div className="mono caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 8 }}>Kits</div>
        {[
          { name: 'Linen / AW26', active: true, colors: brand.colors },
          { name: 'Linen / SS26', active: false, colors: ['#1a1a1a','#e8ddd0','#7a9d8a','#54574f'] },
          { name: 'Mårten coll.',  active: false, colors: ['#1c1815','#f0e6d4','#8b3a3a','#5e554a'] },
        ].map((k) => (
          <button key={k.name} className="pick" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', width: '100%', textAlign: 'left',
            border: '1px solid ' + (k.active ? 'var(--accent)' : 'var(--rule)'), marginBottom: 4,
            background: k.active ? 'rgba(212,237,31,0.05)' : 'transparent' }}>
            <div style={{ display: 'flex' }}>
              {k.colors.map((c) => (<span key={c} style={{ width: 14, height: 28, background: c }} />))}
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 12 }}>{k.name}</div>
              <div className="mono caps" style={{ fontSize: 8, color: 'var(--fg-3)' }}>{k.colors.length} colors</div>
            </div>
            {k.active && <span className="mono caps acid" style={{ fontSize: 9 }}>active</span>}
          </button>
        ))}
      </div>
      <Group title="Color tokens">
        <Row label="Accent"><ColorChip color={brand.colors[2]} label="#c47a4a" /></Row>
        <Row label="Paper"><ColorChip color={brand.colors[1]} label="#f3eee4" /></Row>
        <Row label="Ink"><ColorChip color={brand.colors[0]} label="#1a1a1a" /></Row>
        <Row label="Muted"><ColorChip color={brand.colors[3]} label="#736356" /></Row>
      </Group>
      <Group title="Logo & marks">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
          {['M','M','linen'].map((g, i) => (
            <div key={i} style={{ aspectRatio: '1 / 1', background: 'var(--bg-3)', border: '1px solid var(--rule)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Fraunces, serif', fontSize: 24, color: brand.colors[2], position: 'relative' }}>
              {g}
              <span className="mono caps" style={{ position: 'absolute', bottom: 3, left: 3, fontSize: 7, color: 'var(--fg-3)' }}>{i === 0 ? 'primary' : i === 1 ? 'mono' : 'wordmark'}</span>
            </div>
          ))}
          <button className="btn-line btn" style={{ aspectRatio: '1 / 1', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--fg-3)' }}>
            <PlusIcon />
          </button>
        </div>
      </Group>
      <Group title="Footer · contact">
        <Row label="Website"><TextValue value="maja-linen.se" /></Row>
        <Row label="Instagram"><TextValue value="@majalinen" /></Row>
        <Row label="Email"><TextValue value="hello@maja-linen.se" /></Row>
      </Group>
    </div>
  );
}

function LayoutPanel() {
  const [layout, setLayout] = useState('cards');
  return (
    <div>
      <PanelHeader title="Page layout" tag="Page 5/14" />
      <Group title="Template">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          {[
            { id: 'cards',     label: 'Cards',     glyph: <LayoutGlyph id="cards" /> },
            { id: 'editorial', label: 'Editorial', glyph: <LayoutGlyph id="editorial" /> },
            { id: 'grid',      label: 'Grid',      glyph: <LayoutGlyph id="grid" /> },
            { id: 'table',     label: 'Table',     glyph: <LayoutGlyph id="table" /> },
          ].map((l) => (
            <button key={l.id} onClick={() => setLayout(l.id)}
              style={{ padding: 12, border: '1px solid ' + (layout === l.id ? 'var(--accent)' : 'var(--rule)'),
                       background: layout === l.id ? 'rgba(212,237,31,0.05)' : 'transparent', textAlign: 'left' }}>
              {l.glyph}
              <div style={{ fontSize: 12, marginTop: 6, color: layout === l.id ? 'var(--accent)' : 'var(--fg)' }}>{l.label}</div>
            </button>
          ))}
        </div>
      </Group>

      <Group title="Grid · Cards">
        <Row label="Columns"><Slider value={3} min={1} max={6} /></Row>
        <Row label="Density"><Segmented value="comfortable" options={['minimal','comfortable','spacious']} /></Row>
        <Row label="Image ratio"><Segmented value="3:4" options={['1:1','3:4','4:3','16:9']} /></Row>
        <Row label="Column gap"><Slider value={14} min={0} max={40} unit="px" /></Row>
        <Row label="Row gap"><Slider value={20} min={0} max={40} unit="px" /></Row>
      </Group>

      <Group title="Group by">
        <Row label="Primary"><Select value="Category" /></Row>
        <Row label="Secondary"><Select value="(none)" /></Row>
        <Row label="Show images"><Toggle on /></Row>
      </Group>
    </div>
  );
}

function ContentPanel() {
  return (
    <div>
      <PanelHeader title="Content sources" tag={`${brand.rows.length} products`} />
      <Group title="Products / Linked table">
        <div style={{ padding: '10px 12px', border: '1px solid var(--accent)', background: 'rgba(212,237,31,0.04)', marginBottom: 8 }}>
          <div style={{ fontSize: 12, fontWeight: 500 }}>products</div>
          <div className="mono caps" style={{ fontSize: 8, color: 'var(--fg-3)', marginTop: 2 }}>{brand.rows.length} rows · {brand.headers.length} columns · synced 2m ago</div>
        </div>
        <button className="btn-line btn mono caps" style={{ fontSize: 10, justifyContent: 'center', padding: '8px', width: '100%' }}>
          ⤓ Open the table
        </button>
      </Group>

      <Group title="Columns to show">
        {brand.headers.map((h, i) => (
          <div key={h} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 0', borderBottom: i < brand.headers.length - 1 ? '1px solid var(--rule)' : 0 }}>
            <span style={{ fontSize: 12, color: 'var(--fg)' }}>{h}</span>
            <Toggle on={['Product', 'Price', 'Fabric', 'Color', 'Category'].includes(h)} />
          </div>
        ))}
      </Group>

      <Group title="Filter">
        <Row label="Category"><MultiPill values={['Bedroom','Dining','Kitchen','Living']} /></Row>
        <Row label="Status"><Segmented value="Active" options={['Active','All','Draft']} /></Row>
      </Group>

      <Group title="Cover copy">
        <Row label="Kicker"><TextValue value="Autumn / Winter 2026" /></Row>
        <Row label="Title"><TextValueMulti value={"Long days,\nslow cloth."} /></Row>
        <Row label="Sub"><TextValue value="Heritage linen from Halland." /></Row>
      </Group>
    </div>
  );
}

function AssetsPanel() {
  return (
    <div>
      <PanelHeader title="Image library" tag="124 files" />
      <div style={{ padding: '10px 16px', borderBottom: '1px solid var(--rule)' }}>
        <div style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
          {['All','Product','Lifestyle','Logo','Background'].map((t, i) => (
            <button key={t} className="mono caps" style={{ fontSize: 9, padding: '5px 8px', color: i === 0 ? 'var(--bg)' : 'var(--fg-3)', background: i === 0 ? 'var(--accent)' : 'transparent', border: '1px solid ' + (i === 0 ? 'var(--accent)' : 'var(--rule)') }}>{t}</button>
          ))}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} style={{ aspectRatio: '1 / 1', background: ['#e8dcc8', '#d8c8ae', '#b8a888'][i % 3], position: 'relative', overflow: 'hidden',
              backgroundImage: 'repeating-linear-gradient(135deg, transparent 0, transparent 10px, rgba(0,0,0,0.06) 10px, rgba(0,0,0,0.06) 11px)' }}>
              <span style={{ fontFamily: 'Fraunces, serif', fontSize: 24, fontStyle: 'italic', color: brand.colors[2], opacity: 0.85, position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{brand.rows[i % brand.rows.length][1].charAt(0)}</span>
            </div>
          ))}
        </div>
      </div>
      <Group title="Folders">
        {['/products', '/lifestyle', '/logos', '/_archive'].map((f) => (
          <div key={f} className="pick" style={{ padding: '6px 10px', display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
            <FolderIcon />
            <span style={{ flex: 1 }} className="mono">{f}</span>
            <span style={{ color: 'var(--fg-4)', fontSize: 10 }} className="mono">{Math.floor(Math.random() * 30 + 5)}</span>
          </div>
        ))}
      </Group>
      <div style={{ padding: '12px 16px', borderTop: '1px solid var(--rule)' }}>
        <button className="btn-line btn mono caps" style={{ fontSize: 10, justifyContent: 'center', padding: '8px', width: '100%' }}>
          + Upload images
        </button>
      </div>
    </div>
  );
}

/* ============================ TOOLBAR (preview) ======================== */
function PreviewToolbar({ zoom, setZoom, editMode, setEditMode, currentPage }) {
  const page = SAMPLE_PAGES.find((p) => p.id === currentPage);
  return (
    <div style={{ height: 42, background: editMode ? 'rgba(212,237,31,0.07)' : 'var(--bg-2)', borderBottom: '1px solid ' + (editMode ? 'var(--accent)' : 'var(--rule)'), display: 'flex', alignItems: 'center', gap: 6, padding: '0 14px', transition: 'background 0.2s, border-color 0.2s' }}>
      {/* Zoom */}
      <button className="iconbtn tt" data-tt="Zoom out" onClick={() => setZoom(Math.max(0.3, zoom - 0.1))}>−</button>
      <button className="iconbtn mono" style={{ width: 50, fontSize: 11 }} onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
      <button className="iconbtn tt" data-tt="Zoom in" onClick={() => setZoom(Math.min(2, zoom + 0.1))}>+</button>
      <span style={{ width: 1, height: 18, background: 'var(--rule)', margin: '0 4px' }} />
      <button className="btn mono caps" style={{ fontSize: 9, color: 'var(--fg-2)', padding: '5px 8px' }}>Fit page</button>
      <button className="btn mono caps" style={{ fontSize: 9, color: 'var(--fg-3)', padding: '5px 8px' }}>Fit width</button>
      <span style={{ width: 1, height: 18, background: 'var(--rule)', margin: '0 4px' }} />

      {/* Undo / redo */}
      <button className="iconbtn tt" data-tt="Undo (⌘Z)"><UndoIcon /></button>
      <button className="iconbtn tt" data-tt="Redo (⌘⇧Z)" style={{ color: 'var(--fg-4)' }}><RedoIcon /></button>
      <span style={{ width: 1, height: 18, background: 'var(--rule)', margin: '0 4px' }} />

      {/* View modes */}
      <button className="iconbtn active tt" data-tt="Desktop"><DesktopIcon /></button>
      <button className="iconbtn tt" data-tt="Tablet"><TabletIcon /></button>
      <button className="iconbtn tt" data-tt="Mobile"><MobileIcon /></button>
      <span style={{ width: 1, height: 18, background: 'var(--rule)', margin: '0 4px' }} />

      {/* Edit mode toggle */}
      <button onClick={() => setEditMode(!editMode)}
        className="mono caps"
        style={{ fontSize: 10, padding: '6px 12px', display: 'inline-flex', alignItems: 'center', gap: 6,
          background: editMode ? 'var(--accent)' : 'transparent', color: editMode ? 'var(--bg)' : 'var(--fg-2)',
          border: '1px solid ' + (editMode ? 'var(--accent)' : 'var(--rule-2)') }}>
        {editMode ? <><EditIcon /> Editing page · click Done when finished</> : <><EditIcon /> Edit this page</>}
      </button>

      <span style={{ flex: 1 }} />

      {/* Selection chip / page info */}
      <span className="mono" style={{ fontSize: 10, color: 'var(--fg-3)' }}>{page?.label} · {page?.layout}</span>
      <span style={{ width: 1, height: 18, background: 'var(--rule)', margin: '0 4px' }} />
      <button className="iconbtn tt" data-tt="Toggle grid"><GridIcon /></button>
      <button className="iconbtn tt" data-tt="Toggle rulers"><RulerIcon /></button>
      <button className="iconbtn tt" data-tt="Spacing guides"><SpacingIcon /></button>
    </div>
  );
}

/* ============================ EDIT TOOLBAR (when editing) =============== */
function EditToolbar({ selected }) {
  if (!selected) return null;
  return (
    <div style={{ position: 'absolute', top: 12, left: '50%', transform: 'translateX(-50%)', zIndex: 30, background: 'var(--bg-2)', border: '1px solid var(--accent)', boxShadow: '0 8px 24px rgba(0,0,0,0.4)', padding: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
      <span className="mono caps acid" style={{ fontSize: 9, padding: '4px 8px', background: 'rgba(212,237,31,0.1)' }}>Editing · {selected.type}</span>
      <span style={{ width: 1, height: 18, background: 'var(--rule)' }} />

      {selected.type === 'Product name (text)' && (
        <>
          <button className="btn mono" style={{ fontSize: 11, padding: '4px 8px' }}>Fraunces ▾</button>
          <input type="number" defaultValue={36} style={{ width: 42, fontSize: 11, padding: '4px 6px', border: '1px solid var(--rule-2)', textAlign: 'center', background: 'var(--bg)' }} />
          <select defaultValue="500" style={{ fontSize: 11, padding: '4px 6px', border: '1px solid var(--rule-2)', background: 'var(--bg)' }}>
            <option>Regular</option><option>Medium</option><option>Bold</option>
          </select>
          <button className="btn" style={{ fontStyle: 'italic', fontFamily: 'Fraunces, serif', padding: '4px 8px' }}>I</button>
          <span style={{ width: 18, height: 18, background: '#1a1a1a', border: '1px solid var(--rule-2)' }} />
          <span style={{ width: 1, height: 18, background: 'var(--rule)' }} />
        </>
      )}

      <button className="iconbtn tt" data-tt="Align left"><AlignL /></button>
      <button className="iconbtn tt" data-tt="Align center"><AlignC /></button>
      <button className="iconbtn tt" data-tt="Align right"><AlignR /></button>
      <span style={{ width: 1, height: 18, background: 'var(--rule)' }} />
      <button className="iconbtn tt" data-tt="Bring to front"><LayerUp /></button>
      <button className="iconbtn tt" data-tt="Send to back"><LayerDown /></button>
      <span style={{ width: 1, height: 18, background: 'var(--rule)' }} />
      <button className="iconbtn tt" data-tt="Duplicate"><CopyIcon /></button>
      <button className="iconbtn tt" data-tt="Delete" style={{ color: '#ff8a5c' }}><TrashIcon /></button>
      <span style={{ width: 1, height: 18, background: 'var(--rule)' }} />
      <button className="btn-acid btn mono caps" style={{ fontSize: 10, padding: '5px 10px' }}>Done</button>
    </div>
  );
}

/* ============================ CANVAS (paper) =========================== */
function Canvas({ zoom, editMode, currentPage, selected, setSelected, generating }) {
  const page = SAMPLE_PAGES.find((p) => p.id === currentPage);
  if (!page) return null;
  const W = 546, H = 772; // mm * 2.6 ≈ A4
  return (
    <div style={{ flex: 1, overflow: 'auto', background: 'var(--bg-3)', position: 'relative' }} className="gridbg">
      <EditToolbar selected={editMode ? selected : null} />
      <div style={{ minHeight: '100%', padding: 60, display: 'flex', justifyContent: 'center', alignItems: 'flex-start' }}>
        <div style={{
          width: W * zoom, height: H * zoom,
          position: 'relative',
          transition: 'box-shadow 0.2s',
        }}>
          <div className="paper-grain" style={{
            width: W, height: H,
            background: brand.colors[1], color: brand.colors[0],
            transformOrigin: 'top left',
            transform: `scale(${zoom})`,
            boxShadow: editMode ? '0 0 0 2px var(--accent), 0 20px 40px -10px rgba(0,0,0,0.5)' : '0 20px 50px -10px rgba(0,0,0,0.5)',
            position: 'absolute', top: 0, left: 0,
            overflow: 'hidden',
          }}>
            <PageRender page={page} editMode={editMode} selected={selected} setSelected={setSelected} />
            {generating && (
              <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, transparent, rgba(212,237,31,0.04), transparent)', pointerEvents: 'none' }} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function PageRender({ page, editMode, selected, setSelected }) {
  if (page.layout === 'cover-editorial') return <CoverEditorial editMode={editMode} selected={selected} setSelected={setSelected} />;
  if (page.layout === 'cards') return <CardsPage editMode={editMode} selected={selected} setSelected={setSelected} />;
  if (page.layout === 'editorial') return <EditorialPage editMode={editMode} selected={selected} setSelected={setSelected} />;
  if (page.layout === 'contents') return <ContentsPage />;
  if (page.layout === 'section-divider') return <SectionDivider page={page} />;
  if (page.layout === 'table') return <TablePage />;
  if (page.layout === 'back') return <BackPage />;
  if (page.layout === 'editorial-intro') return <EditorialIntro />;
  return null;
}

/* ----- Layout renderers ----- */
function CoverEditorial({ editMode, selected, setSelected }) {
  return (
    <div style={{ position: 'absolute', inset: 0, padding: '40px 44px', display: 'flex', flexDirection: 'column' }}>
      <Selectable id="kicker" type="Kicker (text)" editMode={editMode} selected={selected} setSelected={setSelected}>
        <div className="mono caps" style={{ fontSize: 10, color: brand.colors[3] }}>{brand.cover.kicker}</div>
      </Selectable>
      <div style={{ flex: 1 }} />
      <Selectable id="title" type="Title (text)" editMode={editMode} selected={selected} setSelected={setSelected}>
        <div style={{ fontFamily: 'Fraunces, serif', fontWeight: 400, fontSize: 60, lineHeight: 0.93, letterSpacing: '-0.035em', marginBottom: 14, whiteSpace: 'pre-line' }}>
          {brand.cover.title.split('\n').map((line, i) => (
            <div key={i} style={{ fontStyle: i === 0 ? 'normal' : 'italic' }}>{line}</div>
          ))}
        </div>
      </Selectable>
      <Selectable id="sub" type="Sub (text)" editMode={editMode} selected={selected} setSelected={setSelected}>
        <div style={{ fontFamily: 'Inter Tight, sans-serif', fontSize: 13, color: brand.colors[3] }}>{brand.cover.sub}</div>
      </Selectable>
    </div>
  );
}

function CardsPage({ editMode, selected, setSelected }) {
  return (
    <div style={{ position: 'absolute', inset: 0, padding: '60px 32px 50px', display: 'flex', flexDirection: 'column' }}>
      <div className="mono caps" style={{ position: 'absolute', top: 22, left: 30, right: 30, display: 'flex', justifyContent: 'space-between', fontSize: 8, color: brand.colors[3], opacity: 0.7, letterSpacing: '0.15em' }}>
        <span>{brand.name}</span><span>{brand.issue}</span>
      </div>
      <Selectable id="section-title" type="Section title (text)" editMode={editMode} selected={selected} setSelected={setSelected}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 18 }}>
          <div style={{ fontFamily: 'Fraunces, serif', fontSize: 30, fontWeight: 400, letterSpacing: '-0.025em', fontStyle: 'italic' }}>Bedroom</div>
          <div className="mono caps" style={{ fontSize: 9, color: brand.colors[3] }}>4 pieces</div>
        </div>
      </Selectable>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14, flex: 1 }}>
        {brand.rows.slice(0, 6).map((r, i) => (
          <Selectable key={i} id={`card-${i}`} type="Product card" editMode={editMode} selected={selected} setSelected={setSelected}>
            <div>
              <ProductSwatch i={i} brand={brand} />
              <div style={{ marginTop: 8 }}>
                <div style={{ fontFamily: 'Fraunces, serif', fontSize: 13, fontWeight: 500, letterSpacing: '-0.01em' }}>{r[1]}</div>
                <div style={{ fontSize: 10, color: brand.colors[3], marginTop: 1 }}>{r[3]} · {r[4]}</div>
                <div className="mono" style={{ fontSize: 11, marginTop: 3, color: brand.colors[2] }}>{r[5]}</div>
              </div>
            </div>
          </Selectable>
        ))}
      </div>
      <div className="mono" style={{ position: 'absolute', bottom: 18, left: 0, right: 0, textAlign: 'center', fontSize: 9, color: brand.colors[3], opacity: 0.7, letterSpacing: '0.15em' }}>— 06 —</div>
    </div>
  );
}

function EditorialPage({ editMode, selected, setSelected }) {
  const r = brand.rows[1];
  return (
    <div style={{ position: 'absolute', inset: 0, padding: '60px 36px 50px', display: 'flex', flexDirection: 'column' }}>
      <div className="mono caps" style={{ position: 'absolute', top: 22, left: 30, right: 30, display: 'flex', justifyContent: 'space-between', fontSize: 8, color: brand.colors[3], opacity: 0.7, letterSpacing: '0.15em' }}>
        <span>{brand.name}</span><span>{brand.issue}</span>
      </div>
      <Selectable id="kicker" type="Category kicker (text)" editMode={editMode} selected={selected} setSelected={setSelected}>
        <div className="mono caps" style={{ fontSize: 9, color: brand.colors[2], letterSpacing: '0.15em', marginBottom: 10 }}>{r[2]}</div>
      </Selectable>
      <Selectable id="hero" type="Hero image" editMode={editMode} selected={selected} setSelected={setSelected}>
        <div style={{ flex: 1, position: 'relative' }}>
          <ProductSwatch i={1} brand={brand} big />
        </div>
      </Selectable>
      <Selectable id="title" type="Product name (text)" editMode={editMode} selected={selected} setSelected={setSelected}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 18, gap: 22 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: 'Fraunces, serif', fontSize: 36, fontWeight: 400, letterSpacing: '-0.025em', lineHeight: 1, fontStyle: 'italic' }}>{r[1]}</div>
          </div>
          <div className="mono" style={{ fontSize: 18, color: brand.colors[2] }}>{r[5]}</div>
        </div>
      </Selectable>
      <div className="mono" style={{ position: 'absolute', bottom: 18, left: 0, right: 0, textAlign: 'center', fontSize: 9, color: brand.colors[3], opacity: 0.7, letterSpacing: '0.15em' }}>— 08 —</div>
    </div>
  );
}

function ContentsPage() {
  const groups = [['Bedroom', 2], ['Dining', 2], ['Kitchen', 2], ['Living', 2]];
  return (
    <div style={{ position: 'absolute', inset: 0, padding: '88px 44px 60px' }}>
      <div className="mono caps" style={{ fontSize: 9, color: brand.colors[3], letterSpacing: '0.18em', marginBottom: 14 }}>Contents</div>
      <div style={{ fontFamily: 'Fraunces, serif', fontSize: 48, fontWeight: 400, lineHeight: 0.96, letterSpacing: '-0.03em', marginBottom: 40 }}>
        <div>Inside this</div><div style={{ fontStyle: 'italic' }}>issue.</div>
      </div>
      {groups.map(([cat, count], i) => (
        <div key={cat} style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', borderBottom: `1px solid ${brand.colors[3]}33`, padding: '14px 0' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 14 }}>
            <span className="mono" style={{ fontSize: 11, color: brand.colors[3] }}>{String(i + 1).padStart(2, '0')}</span>
            <span style={{ fontFamily: 'Fraunces, serif', fontSize: 22 }}>{cat}</span>
            <span className="mono" style={{ fontSize: 10, color: brand.colors[3] }}>{count} pieces</span>
          </div>
          <span className="mono" style={{ fontSize: 11 }}>{String(6 + i * 2).padStart(2, '0')}</span>
        </div>
      ))}
    </div>
  );
}

function SectionDivider({ page }) {
  return (
    <div style={{ position: 'absolute', inset: 0, background: brand.colors[2], color: brand.colors[1], padding: '60px 44px', display: 'flex', flexDirection: 'column' }}>
      <div className="mono caps" style={{ fontSize: 10, opacity: 0.6 }}>Chapter</div>
      <div style={{ flex: 1 }} />
      <div style={{ fontFamily: 'Fraunces, serif', fontSize: 96, fontWeight: 400, lineHeight: 0.9, letterSpacing: '-0.03em' }}>{page.label.split(' · ')[0]}</div>
    </div>
  );
}

function TablePage() {
  return (
    <div style={{ position: 'absolute', inset: 0, padding: '60px 28px 50px' }}>
      <div style={{ fontFamily: 'Fraunces, serif', fontSize: 22, marginBottom: 16 }}>Stocklist</div>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 10 }}>
        <thead>
          <tr style={{ borderBottom: `2px solid ${brand.colors[0]}` }}>
            {brand.headers.slice(0, 6).map((h) => (
              <th key={h} className="mono caps" style={{ textAlign: 'left', padding: '6px 4px', fontSize: 8, color: brand.colors[3], fontWeight: 400 }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {brand.rows.map((r, i) => (
            <tr key={i} style={{ borderBottom: `1px solid ${brand.colors[3]}33` }}>
              {r.slice(0, 6).map((c, j) => (
                <td key={j} style={{ padding: '8px 4px', fontFamily: j === 0 ? 'JetBrains Mono, monospace' : 'inherit', fontSize: j === 0 ? 9 : 10, color: j === 5 ? brand.colors[2] : 'inherit' }}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function BackPage() {
  return (
    <div style={{ position: 'absolute', inset: 0, background: brand.colors[0], color: brand.colors[1], padding: '60px 44px', display: 'flex', flexDirection: 'column' }}>
      <div style={{ flex: 1 }} />
      <div style={{ fontFamily: 'Fraunces, serif', fontSize: 32, fontStyle: 'italic', lineHeight: 1.05 }}>
        Visit, write, or just say hello.
      </div>
      <div className="mono caps" style={{ display: 'flex', justifyContent: 'space-between', marginTop: 30, fontSize: 9, opacity: 0.7 }}>
        <div><div>{brand.name}</div><div style={{ marginTop: 3 }}>{brand.city}</div></div>
        <div style={{ textAlign: 'right' }}><div>{brand.issue}</div><div style={{ marginTop: 3 }}>Produlog · 2026</div></div>
      </div>
    </div>
  );
}

function EditorialIntro() {
  return (
    <div style={{ position: 'absolute', inset: 0, padding: '88px 60px 60px', display: 'flex', flexDirection: 'column' }}>
      <div className="mono caps" style={{ fontSize: 9, color: brand.colors[3], letterSpacing: '0.18em', marginBottom: 20 }}>A letter from the studio</div>
      <div style={{ fontFamily: 'Fraunces, serif', fontSize: 17, lineHeight: 1.55, columnCount: 1, color: brand.colors[0], maxWidth: 380 }}>
        <p style={{ marginTop: 0, fontSize: 32, fontStyle: 'italic', lineHeight: 1.1, letterSpacing: '-0.02em', marginBottom: 22 }}>
          We made what we wanted to live with.
        </p>
        <p>Linen woven the slow way, finished by hand in the same Halland mill where it has been done for fifty years. Eight pieces this season — no more.</p>
        <p style={{ marginTop: 24, fontSize: 11, fontFamily: 'Inter Tight, sans-serif', color: brand.colors[3], textTransform: 'uppercase', letterSpacing: '0.15em' }}>— Maja, founder</p>
      </div>
    </div>
  );
}

function Selectable({ id, type, editMode, selected, setSelected, children }) {
  const isSelected = editMode && selected?.id === id;
  if (!editMode) return children;
  return (
    <div
      onClick={(e) => { e.stopPropagation(); setSelected({ id, type }); }}
      style={{
        position: 'relative',
        cursor: 'pointer',
        outline: isSelected ? '2px solid var(--accent)' : 'none',
        outlineOffset: 2,
      }}
    >
      {children}
      {isSelected && (
        <span className="mono caps" style={{ position: 'absolute', top: -22, left: 0, fontSize: 8, padding: '2px 6px', background: 'var(--accent)', color: 'var(--bg)', whiteSpace: 'nowrap' }}>{type}</span>
      )}
    </div>
  );
}

function ProductSwatch({ i, brand, big, compact }) {
  const bg = ['#e8dcc8', '#d8c8ae', '#b8a888', '#9c8868', '#7c6850'][i % 5];
  const letter = (brand.rows[i % brand.rows.length]?.[1] || '?').charAt(0).toUpperCase();
  return (
    <div style={{
      aspectRatio: big ? '4 / 3' : '1 / 1', background: bg,
      display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative',
      backgroundImage: `repeating-linear-gradient(135deg, transparent 0, transparent 14px, rgba(0,0,0,0.06) 14px, rgba(0,0,0,0.06) 15px)`,
    }}>
      <span style={{ fontFamily: 'Fraunces, serif', fontSize: big ? 80 : compact ? 16 : 32, fontStyle: 'italic', color: brand.colors[2], opacity: 0.85 }}>{letter}</span>
    </div>
  );
}

/* ============================ PAGE RAIL =============================== */
function PageRail({ currentPage, setCurrentPage }) {
  return (
    <div style={{ height: 92, background: 'var(--bg-2)', borderTop: '1px solid var(--rule)', display: 'flex', alignItems: 'center', padding: '0 16px', gap: 12, overflow: 'auto' }}>
      <div className="mono caps" style={{ fontSize: 9, color: 'var(--fg-3)', writingMode: 'vertical-rl', transform: 'rotate(180deg)', flexShrink: 0 }}>
        Pages
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        {SAMPLE_PAGES.map((p, i) => {
          const active = p.id === currentPage;
          return (
            <button key={p.id} onClick={() => setCurrentPage(p.id)} className={`page-thumb ${active ? 'active' : ''}`}
              style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: 0 }}>
              <div className="thumb-img" style={{ width: 36, height: 50, position: 'relative', overflow: 'hidden', background: p.type === 'section' ? brand.colors[2] : brand.colors[1], border: '1px solid var(--rule-2)' }}>
                <ThumbContent page={p} />
              </div>
              <span className="mono" style={{ fontSize: 9, color: active ? 'var(--accent)' : 'var(--fg-3)', whiteSpace: 'nowrap', maxWidth: 70, overflow: 'hidden', textOverflow: 'ellipsis' }}>{String(i + 1).padStart(2, '0')}</span>
            </button>
          );
        })}
        <button className="iconbtn btn-line" style={{ flexShrink: 0, width: 36, height: 50, color: 'var(--fg-3)' }}>
          <PlusIcon />
        </button>
      </div>
    </div>
  );
}

function ThumbContent({ page }) {
  if (page.layout === 'cover-editorial') {
    return (
      <div style={{ position: 'absolute', inset: 0, padding: 4, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', color: brand.colors[0] }}>
        <div style={{ fontFamily: 'Fraunces, serif', fontSize: 7, fontStyle: 'italic', lineHeight: 0.92 }}>Long days,<br/>slow cloth.</div>
      </div>
    );
  }
  if (page.layout === 'cards') {
    return (
      <div style={{ position: 'absolute', inset: 0, padding: 3, display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 1.5 }}>
        {Array.from({ length: 6 }).map((_, i) => (<div key={i} style={{ background: brand.colors[2], opacity: 0.6 }} />))}
      </div>
    );
  }
  if (page.layout === 'editorial') {
    return (<div style={{ position: 'absolute', inset: 3, background: brand.colors[2], opacity: 0.6 }} />);
  }
  if (page.layout === 'section-divider') {
    return (
      <div style={{ position: 'absolute', inset: 0, color: brand.colors[1], display: 'flex', alignItems: 'flex-end', padding: 3 }}>
        <div style={{ fontFamily: 'Fraunces, serif', fontSize: 8, lineHeight: 0.9 }}>{page.label.split(' ')[0]}</div>
      </div>
    );
  }
  if (page.layout === 'contents') {
    return (
      <div style={{ position: 'absolute', inset: 0, padding: 3, display: 'flex', flexDirection: 'column', gap: 1 }}>
        {Array.from({ length: 4 }).map((_, i) => (<div key={i} style={{ height: 2, background: brand.colors[3], width: '70%' }} />))}
      </div>
    );
  }
  if (page.layout === 'table') {
    return (
      <div style={{ position: 'absolute', inset: 0, padding: 3, display: 'flex', flexDirection: 'column', gap: 1 }}>
        {Array.from({ length: 8 }).map((_, i) => (<div key={i} style={{ height: 1.5, background: brand.colors[3], opacity: i === 0 ? 1 : 0.4 }} />))}
      </div>
    );
  }
  if (page.layout === 'editorial-intro') {
    return (
      <div style={{ position: 'absolute', inset: 0, padding: 3, display: 'flex', flexDirection: 'column', gap: 1, justifyContent: 'center' }}>
        {Array.from({ length: 5 }).map((_, i) => (<div key={i} style={{ height: 1, background: brand.colors[3], opacity: 0.6, width: `${80 - i * 8}%` }} />))}
      </div>
    );
  }
  if (page.layout === 'back') {
    return (
      <div style={{ position: 'absolute', inset: 0, background: brand.colors[0], color: brand.colors[1], padding: 3, display: 'flex', alignItems: 'flex-end' }}>
        <div style={{ fontFamily: 'Fraunces, serif', fontSize: 5, fontStyle: 'italic', lineHeight: 0.9 }}>Say hello.</div>
      </div>
    );
  }
  return null;
}

/* ============================ INSPECTOR (right) ======================== */
function Inspector({ selected, editMode }) {
  return (
    <div style={{ width: 280, flexShrink: 0, background: 'var(--bg-2)', borderLeft: '1px solid var(--rule)', display: 'flex', flexDirection: 'column' }}>
      <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--rule)' }}>
        <div className="mono caps" style={{ fontSize: 9, color: 'var(--fg-3)' }}>{editMode && selected ? 'Selection · ' + selected.type : 'Inspector'}</div>
        <div className="mono" style={{ fontSize: 14, fontWeight: 600, color: editMode && selected ? 'var(--accent)' : 'var(--fg)', marginTop: 2 }}>
          {editMode && selected ? selected.id : 'Nothing selected'}
        </div>
      </div>

      {editMode && selected?.type?.includes('text') ? (
        <SelectedTextInspector selected={selected} />
      ) : editMode && selected?.type?.includes('image') ? (
        <SelectedImageInspector />
      ) : editMode && selected?.type?.includes('card') ? (
        <SelectedCardInspector />
      ) : (
        <DocumentInspector />
      )}
    </div>
  );
}

function SelectedTextInspector({ selected }) {
  return (
    <div style={{ overflow: 'auto' }}>
      <Group title="Content">
        <div style={{ background: 'var(--bg-3)', padding: 10, fontFamily: 'Fraunces, serif', fontSize: 14, color: 'var(--fg)', border: '1px solid var(--rule)', minHeight: 60 }} contentEditable suppressContentEditableWarning>
          Astrid Tablecloth
        </div>
        <div className="mono caps" style={{ fontSize: 9, color: 'var(--fg-4)', marginTop: 6 }}>Auto-linked to · products.product[2]</div>
      </Group>
      <Group title="Typography">
        <Row label="Family"><FontPick value="Fraunces" weight={400} italic /></Row>
        <Row label="Size"><Number value={36} suffix="px" /></Row>
        <Row label="Weight"><Select value="Regular" /></Row>
        <Row label="Style">
          <div style={{ display: 'flex', gap: 4 }}>
            <button className="btn-line btn" style={{ flex: 1, justifyContent: 'center', padding: 6 }}>B</button>
            <button className="btn-line btn" style={{ flex: 1, justifyContent: 'center', padding: 6, fontStyle: 'italic', fontFamily: 'Fraunces, serif', background: 'rgba(212,237,31,0.1)', borderColor: 'var(--accent)', color: 'var(--accent)' }}>I</button>
            <button className="btn-line btn" style={{ flex: 1, justifyContent: 'center', padding: 6, textDecoration: 'underline' }}>U</button>
          </div>
        </Row>
        <Row label="Color"><ColorChip color="#1a1a1a" label="Ink" /></Row>
        <Row label="Line height"><Slider value={1.0} min={0.8} max={2} step={0.05} /></Row>
        <Row label="Letter sp."><Slider value={-2.5} min={-5} max={20} step={0.5} unit="px" /></Row>
      </Group>
      <Group title="Position">
        <Row label="X"><Number value={36} suffix="px" /></Row>
        <Row label="Y"><Number value={580} suffix="px" /></Row>
        <Row label="W"><Number value={300} suffix="px" /></Row>
        <Row label="Opacity"><Slider value={100} min={0} max={100} unit="%" /></Row>
      </Group>
    </div>
  );
}

function SelectedImageInspector() {
  return (
    <div style={{ overflow: 'auto' }}>
      <Group title="Source">
        <div style={{ padding: 8, border: '1px solid var(--rule)', display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ width: 40, height: 40, background: '#d8c8ae', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Fraunces, serif', fontStyle: 'italic', color: brand.colors[2] }}>A</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 12 }}>astrid_tablecloth_01.jpg</div>
            <div className="mono caps" style={{ fontSize: 8, color: 'var(--fg-3)' }}>linked to · products.ML-102</div>
          </div>
        </div>
        <button className="btn-line btn mono caps" style={{ fontSize: 10, width: '100%', justifyContent: 'center', padding: 8, marginTop: 6 }}>Replace image</button>
      </Group>
      <Group title="Crop & fit">
        <Row label="Fit"><Segmented value="Cover" options={['Cover','Contain','Stretch']} /></Row>
        <Row label="Focus X"><Slider value={50} min={0} max={100} unit="%" /></Row>
        <Row label="Focus Y"><Slider value={30} min={0} max={100} unit="%" /></Row>
        <Row label="Zoom"><Slider value={100} min={50} max={300} unit="%" /></Row>
      </Group>
      <Group title="Treatment">
        <Row label="Opacity"><Slider value={100} min={0} max={100} unit="%" /></Row>
        <Row label="Tint"><ColorChip color="transparent" label="None" /></Row>
        <Row label="B&W"><Toggle off /></Row>
      </Group>
    </div>
  );
}

function SelectedCardInspector() {
  return (
    <div style={{ overflow: 'auto' }}>
      <Group title="Linked product">
        <div style={{ padding: 8, border: '1px solid var(--rule)', display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ width: 40, height: 40, background: '#e8dcc8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Fraunces, serif', fontStyle: 'italic', color: brand.colors[2] }}>L</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 12 }}>Lina Bedlinen Set</div>
            <div className="mono caps" style={{ fontSize: 8, color: 'var(--fg-3)' }}>ML-101 · €189</div>
          </div>
        </div>
      </Group>
      <Group title="Card display">
        <Row label="Image ratio"><Segmented value="3:4" options={['1:1','3:4','4:3','16:9']} /></Row>
        <Row label="Show price"><Toggle on /></Row>
        <Row label="Show fabric"><Toggle on /></Row>
        <Row label="Show color"><Toggle on /></Row>
        <Row label="Featured"><Toggle off /></Row>
      </Group>
      <Group title="Override">
        <Row label="Name"><TextValue value="(use product name)" placeholder /></Row>
        <Row label="Price"><TextValue value="(use product price)" placeholder /></Row>
      </Group>
    </div>
  );
}

function DocumentInspector() {
  return (
    <div style={{ overflow: 'auto' }}>
      <div style={{ padding: '16px', background: 'var(--bg-3)', borderBottom: '1px solid var(--rule)' }}>
        <div style={{ fontSize: 12, color: 'var(--fg-2)', lineHeight: 1.5 }}>
          <span className="acid">↳ Tip:</span> Click any element on the page to edit it.
          Or open <span style={{ borderBottom: '1px dotted var(--fg-3)' }}>Design</span> to change document-wide styles.
        </div>
      </div>
      <Group title="Doc stats">
        <Row label="Pages"><span className="mono" style={{ fontSize: 12 }}>{SAMPLE_PAGES.length}</span></Row>
        <Row label="Products"><span className="mono" style={{ fontSize: 12 }}>{brand.rows.length}</span></Row>
        <Row label="Images"><span className="mono" style={{ fontSize: 12 }}>24</span></Row>
        <Row label="PDF size"><span className="mono" style={{ fontSize: 12 }}>~2.8 MB</span></Row>
      </Group>
      <Group title="Smart link">
        <div style={{ display: 'flex', gap: 4 }}>
          <input value="produlog.com/c/maja-aw26" readOnly className="mono" style={{ flex: 1, padding: '7px 10px', background: 'var(--bg-3)', border: '1px solid var(--rule)', fontSize: 10, color: 'var(--accent)' }} />
          <button className="btn-line btn mono caps" data-tt="Copy" style={{ fontSize: 10, padding: '7px 10px' }}><CopyIcon /></button>
        </div>
        <div className="mono caps" style={{ fontSize: 8, color: 'var(--fg-3)', marginTop: 6 }}>3 viewers · last opened 2h ago</div>
      </Group>
      <Group title="Activity">
        {[
          { who: 'You', what: 'Changed cover title', when: '2m' },
          { who: 'Linnea', what: 'Replaced hero on Editorial', when: '23m' },
          { who: 'You', what: 'Added Bedroom · cards II', when: '1h' },
          { who: 'Linnea', what: 'Opened the doc', when: '2h' },
        ].map((a, i) => (
          <div key={i} style={{ display: 'flex', gap: 10, padding: '6px 0', fontSize: 11, color: 'var(--fg-2)', borderBottom: i < 3 ? '1px solid var(--rule)' : 0 }}>
            <Avatar i={a.who === 'You' ? 0 : 1} small />
            <div style={{ flex: 1 }}>
              <div><span style={{ color: 'var(--fg)' }}>{a.who}</span> {a.what}</div>
              <div className="mono caps" style={{ fontSize: 8, color: 'var(--fg-4)', marginTop: 1 }}>{a.when} ago</div>
            </div>
          </div>
        ))}
      </Group>
    </div>
  );
}

/* ============================ PRIMITIVES =============================== */
function PanelHeader({ title, tag, children }) {
  return (
    <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--rule)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <div>
        <div className="mono caps" style={{ fontSize: 10, color: 'var(--fg)' }}>{title}</div>
        {tag && <div className="mono caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginTop: 2 }}>{tag}</div>}
      </div>
      {children}
    </div>
  );
}

function Group({ title, children }) {
  return (
    <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--rule)' }}>
      <div className="mono caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginBottom: 10 }}>{title}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{children}</div>
    </div>
  );
}

function Row({ label, children }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '80px 1fr', alignItems: 'center', gap: 10 }}>
      <span style={{ fontSize: 11, color: 'var(--fg-3)' }}>{label}</span>
      <div style={{ minWidth: 0 }}>{children}</div>
    </div>
  );
}

function Select({ value }) {
  return (
    <button className="btn-line btn mono" style={{ width: '100%', padding: '6px 8px', fontSize: 11, justifyContent: 'space-between' }}>
      <span style={{ color: 'var(--fg)' }}>{value}</span>
      <Chevron />
    </button>
  );
}

function Number({ value, suffix }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, border: '1px solid var(--rule-2)', padding: '4px 8px' }}>
      <input className="mono" defaultValue={value} style={{ background: 'transparent', border: 0, outline: 'none', width: '100%', fontSize: 11, color: 'var(--fg)' }} />
      {suffix && <span className="mono caps" style={{ fontSize: 9, color: 'var(--fg-3)' }}>{suffix}</span>}
    </div>
  );
}

function FourNumber({ values }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 2 }}>
      {values.map((v, i) => (
        <input key={i} className="mono" defaultValue={v} style={{ background: 'var(--bg-3)', border: '1px solid var(--rule-2)', outline: 'none', padding: '4px 6px', fontSize: 11, color: 'var(--fg)', width: '100%' }} />
      ))}
    </div>
  );
}

function Slider({ value, min, max, step = 1, unit }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <input type="range" defaultValue={value} min={min} max={max} step={step} style={{ flex: 1, accentColor: 'var(--accent)', minWidth: 0 }} />
      <span className="mono" style={{ fontSize: 11, color: 'var(--fg-2)', minWidth: 36, textAlign: 'right' }}>{value}{unit || ''}</span>
    </div>
  );
}

function FontPick({ value, weight, italic }) {
  return (
    <button className="btn-line btn" style={{ width: '100%', padding: '6px 8px', justifyContent: 'space-between' }}>
      <span style={{ fontFamily: value === 'JetBrains Mono' ? 'var(--mono)' : value === 'Inter Tight' ? 'var(--display)' : 'var(--serif)', fontWeight: weight, fontStyle: italic ? 'italic' : 'normal', fontSize: 13, color: 'var(--fg)' }}>{value}</span>
      <Chevron />
    </button>
  );
}

function ColorChip({ color, label }) {
  return (
    <button className="btn-line btn" style={{ width: '100%', padding: '4px 6px', justifyContent: 'flex-start', gap: 8 }}>
      <span style={{ width: 22, height: 22, background: color, border: '1px solid var(--rule-2)', flexShrink: 0, display: color === 'transparent' ? 'block' : 'block', backgroundImage: color === 'transparent' ? 'repeating-linear-gradient(45deg, #444 0 5px, transparent 5px 10px)' : 'none' }} />
      <span className="mono" style={{ fontSize: 10, color: 'var(--fg-2)', flex: 1, textAlign: 'left' }}>{label}</span>
    </button>
  );
}

function Toggle({ on }) {
  return (
    <div style={{ width: 28, height: 16, borderRadius: 8, background: on ? 'var(--accent)' : 'var(--rule-2)', position: 'relative', cursor: 'pointer', flexShrink: 0, transition: 'background 0.2s' }}>
      <span style={{ position: 'absolute', top: 2, left: on ? 14 : 2, width: 12, height: 12, borderRadius: '50%', background: on ? 'var(--bg)' : 'var(--fg-2)', transition: 'left 0.2s, background 0.2s' }} />
    </div>
  );
}

function Segmented({ value, options }) {
  return (
    <div style={{ display: 'flex', border: '1px solid var(--rule-2)' }}>
      {options.map((o) => (
        <button key={o} className="mono caps" style={{ flex: 1, padding: '5px 6px', fontSize: 9, color: value === o ? 'var(--bg)' : 'var(--fg-3)', background: value === o ? 'var(--accent)' : 'transparent' }}>{o}</button>
      ))}
    </div>
  );
}

function TextValue({ value, placeholder }) {
  return (
    <input defaultValue={value} className="mono" style={{ width: '100%', padding: '6px 8px', border: '1px solid var(--rule-2)', background: 'transparent', outline: 'none', fontSize: 11, color: placeholder ? 'var(--fg-3)' : 'var(--fg)', fontStyle: placeholder ? 'italic' : 'normal' }} />
  );
}

function TextValueMulti({ value }) {
  return (
    <textarea defaultValue={value} className="mono" rows={3} style={{ width: '100%', padding: '6px 8px', border: '1px solid var(--rule-2)', background: 'transparent', outline: 'none', fontSize: 11, color: 'var(--fg)', resize: 'vertical', fontFamily: 'var(--mono)' }} />
  );
}

function MultiPill({ values }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
      {values.map((v) => (
        <button key={v} className="mono caps" style={{ fontSize: 9, padding: '3px 7px', border: '1px solid var(--accent)', background: 'rgba(212,237,31,0.08)', color: 'var(--accent)' }}>{v} ×</button>
      ))}
      <button className="btn mono caps" style={{ fontSize: 9, padding: '3px 7px', color: 'var(--fg-3)', border: '1px dashed var(--rule-2)' }}>+ Add</button>
    </div>
  );
}

function Avatar({ i, small }) {
  const colors = ['#d4ed1f', '#ff8a5c', '#5cc8ff'];
  const letters = ['C', 'L', 'A'];
  const size = small ? 18 : 22;
  return (
    <span style={{ width: size, height: size, borderRadius: '50%', background: colors[i % 3], color: 'var(--bg)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--mono)', fontSize: small ? 9 : 11, fontWeight: 600 }}>{letters[i % 3]}</span>
  );
}

function LayoutGlyph({ id }) {
  const c = 'var(--fg-2)';
  if (id === 'cards') return <svg width="30" height="22" viewBox="0 0 30 22"><rect x="1" y="1" width="8" height="9" fill="none" stroke={c}/><rect x="11" y="1" width="8" height="9" fill="none" stroke={c}/><rect x="21" y="1" width="8" height="9" fill="none" stroke={c}/><rect x="1" y="12" width="8" height="9" fill="none" stroke={c}/><rect x="11" y="12" width="8" height="9" fill="none" stroke={c}/><rect x="21" y="12" width="8" height="9" fill="none" stroke={c}/></svg>;
  if (id === 'editorial') return <svg width="30" height="22" viewBox="0 0 30 22"><rect x="1" y="1" width="28" height="14" fill="none" stroke={c}/><line x1="3" y1="17.5" x2="20" y2="17.5" stroke={c}/></svg>;
  if (id === 'grid') return <svg width="30" height="22" viewBox="0 0 30 22">{[0,1,2,3].map(x => [0,1,2].map(y => <rect key={`${x}-${y}`} x={1 + x * 7.25} y={1 + y * 6.66} width="6.25" height="5.66" fill="none" stroke={c}/>))}</svg>;
  return <svg width="30" height="22" viewBox="0 0 30 22">{[0,1,2,3,4,5].map(y => <line key={y} x1="1" y1={2 + y * 3.4} x2="29" y2={2 + y * 3.4} stroke={c}/>)}</svg>;
}

/* ============================ ICONS =================================== */
const I = (paths, vb = '0 0 24 24') => <svg width="14" height="14" viewBox={vb} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths}</svg>;
const Chevron = () => <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="6 9 12 15 18 9" /></svg>;
const PlusIcon = () => I(<><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></>);
const DesignIcon = () => I(<><path d="M12 19l7-7 3 3-7 7-3-3z" /><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" /></>);
const TableIcon = () => I(<><rect x="3" y="3" width="18" height="18" rx="1" /><line x1="3" y1="9" x2="21" y2="9" /><line x1="9" y1="3" x2="9" y2="21" /></>);
const EyeIcon = () => I(<><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></>);
const PagesIcon = () => I(<><rect x="3" y="3" width="14" height="18" rx="1" /><path d="M7 7v0 M7 11v0 M7 15v0" /></>);
const BrandIcon = () => I(<><circle cx="12" cy="12" r="9" /><path d="M8 14s1.5 2 4 2 4-2 4-2" /><line x1="9" y1="9" x2="9.01" y2="9" /><line x1="15" y1="9" x2="15.01" y2="9" /></>);
const LayoutIcon = () => I(<><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /></>);
const ContentIcon = () => I(<><line x1="4" y1="6" x2="20" y2="6" /><line x1="4" y1="12" x2="20" y2="12" /><line x1="4" y1="18" x2="14" y2="18" /></>);
const AssetsIcon = () => I(<><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" /></>);
const PlayGlyph = () => <svg width="10" height="10" viewBox="0 0 10 10"><polygon points="2,1 9,5 2,9" fill="currentColor" /></svg>;
const UndoIcon = () => I(<><polyline points="1 4 1 10 7 10" /><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" /></>);
const RedoIcon = () => I(<><polyline points="23 4 23 10 17 10" /><path d="M20.49 15a9 9 0 1 1-2.13-9.36L23 10" /></>);
const DesktopIcon = () => I(<><rect x="2" y="3" width="20" height="14" rx="2" /><line x1="8" y1="21" x2="16" y2="21" /><line x1="12" y1="17" x2="12" y2="21" /></>);
const TabletIcon = () => I(<><rect x="4" y="2" width="16" height="20" rx="2" /><line x1="12" y1="18" x2="12.01" y2="18" /></>);
const MobileIcon = () => I(<><rect x="6" y="2" width="12" height="20" rx="2" /><line x1="12" y1="18" x2="12.01" y2="18" /></>);
const EditIcon = () => I(<><path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" /></>);
const GridIcon = () => I(<><rect x="3" y="3" width="18" height="18" /><line x1="3" y1="9" x2="21" y2="9" /><line x1="3" y1="15" x2="21" y2="15" /><line x1="9" y1="3" x2="9" y2="21" /><line x1="15" y1="3" x2="15" y2="21" /></>);
const RulerIcon = () => I(<><path d="M14 4l6 6L6 24l-6-6z" transform="translate(0 -2)" /></>);
const SpacingIcon = () => I(<><path d="M21 3H3M21 21H3M12 7v10M8 7l4-4 4 4M8 17l4 4 4-4" /></>);
const FolderIcon = () => I(<><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" /></>);
const TrashIcon = () => I(<><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /></>);
const CopyIcon = () => I(<><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></>);
const AlignL = () => I(<><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="14" y2="12" /><line x1="3" y1="18" x2="18" y2="18" /></>);
const AlignC = () => I(<><line x1="3" y1="6" x2="21" y2="6" /><line x1="7" y1="12" x2="17" y2="12" /><line x1="5" y1="18" x2="19" y2="18" /></>);
const AlignR = () => I(<><line x1="3" y1="6" x2="21" y2="6" /><line x1="10" y1="12" x2="21" y2="12" /><line x1="6" y1="18" x2="21" y2="18" /></>);
const LayerUp = () => I(<><polygon points="12 2 2 7 12 12 22 7 12 2" /><polyline points="2 17 12 22 22 17" /></>);
const LayerDown = () => I(<><polyline points="2 7 12 12 22 7" /><polyline points="2 17 12 22 22 17" /><polyline points="2 12 12 17 22 12" /></>);

/* ============================ ROOT ==================================== */
function App() {
  const [tab, setTab] = useState('pages');
  const [mode, setMode] = useState('design');
  const [currentPage, setCurrentPage] = useState('p5'); // Bedroom cards
  const [zoom, setZoom] = useState(1);
  const [editMode, setEditMode] = useState(true);
  const [selected, setSelected] = useState({ id: 'title', type: 'Product name (text)' });
  const [docName, setDocName] = useState('AW26 · Issue 04');
  const [saveState] = useState('saved');
  const [generating] = useState(false);

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <AppBar docName={docName} setDocName={setDocName} mode={mode} setMode={setMode} saveState={saveState} />
      <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        <Sidebar tab={tab} setTab={setTab} currentPage={currentPage} setCurrentPage={setCurrentPage} />
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <PreviewToolbar zoom={zoom} setZoom={setZoom} editMode={editMode} setEditMode={setEditMode} currentPage={currentPage} />
          <Canvas zoom={zoom} editMode={editMode} currentPage={currentPage} selected={selected} setSelected={setSelected} generating={generating} />
          <PageRail currentPage={currentPage} setCurrentPage={setCurrentPage} />
        </div>
        <Inspector selected={selected} editMode={editMode} />
      </div>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
