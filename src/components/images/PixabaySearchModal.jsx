import { useState, useRef, useEffect, useCallback } from 'react';
import { searchPixabay, downloadPixabay } from '../../lib/pixabay';
import { ASSET_CATEGORIES, defaultCategoryForPixabayType } from '../../lib/assetCategories';

// Shared search-and-pick modal. Two consumer modes:
//   • mode='library' — onPick receives the downloaded image payload.
//     Caller (FolderView) calls addImage to put it in the Mood folder.
//   • mode='design'  — same callback; caller (CanvasContextMenu) sets
//     the page background AND mirrors a copy to the Mood folder so the
//     user's library accrues over time.
//
// The Pixabay-hosted thumbnail URLs (previewURL / webformatURL) appear
// ONLY inside this modal while the user is browsing. Once a result is
// picked, we POST to the edge fn which fetches the bytes server-side
// and returns a dataURL. From that point on the bytes live in our own
// storage; no pixabay.com URL is ever persisted.

const TYPE_OPTIONS = [
  { value: 'photo',         label: 'Photos' },
  { value: 'illustration',  label: 'Illustrations' },
  { value: 'vector',        label: 'Vectors' },
  { value: 'all',           label: 'All' },
];
const ORIENT_OPTIONS = [
  { value: 'all',         label: 'Any' },
  { value: 'horizontal',  label: 'Horizontal' },
  { value: 'vertical',    label: 'Vertical' },
];

export default function PixabaySearchModal({ onClose, onPick, mode = 'library' }) {
  const [q, setQ] = useState('');
  const [imageType, setImageType] = useState('photo');
  const [orientation, setOrientation] = useState('all');
  const [results, setResults] = useState(null); // null = not searched yet; { hits, totalHits }
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const [selected, setSelected] = useState(null); // a hit object
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState(null);
  const [category, setCategory] = useState('mood');
  const [categoryTouched, setCategoryTouched] = useState(false);
  const inputRef = useRef(null);

  // Auto-default category from image type if the user hasn't overridden.
  // Photos default to Mood, illustrations to Frames, vectors to Logos.
  useEffect(() => {
    if (categoryTouched) return;
    setCategory(defaultCategoryForPixabayType(imageType));
  }, [imageType, categoryTouched]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const runSearch = useCallback(async (overrides = {}) => {
    const params = {
      q: overrides.q ?? q,
      image_type: overrides.image_type ?? imageType,
      orientation: overrides.orientation ?? orientation,
      page: 1,
      per_page: 30,
    };
    if (!params.q.trim()) return;
    setSearching(true);
    setSearchError(null);
    setSelected(null);
    try {
      const data = await searchPixabay(params);
      setResults(data);
    } catch (e) {
      const msg = e?.code === 'LOGIN_REQUIRED'
        ? 'Sign in to search Pixabay.'
        : (e?.message || 'Search failed.');
      setSearchError(msg);
      setResults({ hits: [], totalHits: 0 });
    } finally {
      setSearching(false);
    }
  }, [q, imageType, orientation]);

  async function handlePick() {
    if (!selected || downloading) return;
    setDownloading(true);
    setDownloadError(null);
    try {
      const payload = await downloadPixabay({ id: selected.id, url: selected.largeImageURL });
      // Caller decides where to put it. Include hit dimensions so the bg
      // setter can size correctly without a second Image() load.
      onPick({
        ...payload,
        width: selected.imageWidth,
        height: selected.imageHeight,
        category, // caller decides whether to use it; we always include it
      });
      onClose();
    } catch (e) {
      setDownloadError(e?.message || 'Download failed.');
      setDownloading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.6)' }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="w-full max-w-4xl flex flex-col"
        style={{
          background: 'var(--bg-2)',
          border: '1px solid var(--rule-2)',
          boxShadow: '0 24px 60px rgba(0,0,0,0.55)',
          maxHeight: 'calc(100vh - 80px)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between"
          style={{ padding: '14px 18px', borderBottom: '1px solid var(--rule)' }}
        >
          <div>
            <h2
              className="pl-mono pl-caps"
              style={{ fontSize: 11, letterSpacing: '0.22em', color: 'var(--fg)', margin: 0 }}
            >
              Search Pixabay — mood &amp; backgrounds
            </h2>
            <p style={{ margin: '4px 0 0 0', fontSize: 11, color: 'var(--fg-3)', lineHeight: 1.4 }}>
              Royalty-free imagery for moodboards, page backgrounds, and ambient catalog visuals.
              Not for product photography.
            </p>
          </div>
          <button
            onClick={onClose}
            style={{ color: 'var(--fg-3)', padding: 4, background: 'transparent', border: 'none', cursor: 'pointer' }}
            aria-label="Close"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Search bar */}
        <form
          onSubmit={(e) => { e.preventDefault(); runSearch(); }}
          style={{ display: 'flex', gap: 8, alignItems: 'stretch', padding: '14px 18px', borderBottom: '1px solid var(--rule)' }}
        >
          <input
            ref={inputRef}
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="e.g. nordic interior, soft fabric, marble, autumn forest…"
            style={{
              flex: 1,
              padding: '8px 12px',
              background: 'var(--bg)',
              color: 'var(--fg)',
              border: '1px solid var(--rule-2)',
              fontSize: 14,
              outline: 'none',
            }}
          />
          <select
            value={imageType}
            onChange={(e) => { setImageType(e.target.value); if (results) runSearch({ image_type: e.target.value }); }}
            style={{ padding: '8px 10px', background: 'var(--bg)', color: 'var(--fg)', border: '1px solid var(--rule-2)', fontSize: 13, outline: 'none' }}
          >
            {TYPE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <select
            value={orientation}
            onChange={(e) => { setOrientation(e.target.value); if (results) runSearch({ orientation: e.target.value }); }}
            style={{ padding: '8px 10px', background: 'var(--bg)', color: 'var(--fg)', border: '1px solid var(--rule-2)', fontSize: 13, outline: 'none' }}
          >
            {ORIENT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <button
            type="submit"
            disabled={!q.trim() || searching}
            className="pl-mono pl-caps"
            style={{
              padding: '8px 18px',
              fontSize: 10,
              letterSpacing: '0.22em',
              background: q.trim() && !searching ? 'var(--accent)' : 'var(--bg-3)',
              color: q.trim() && !searching ? 'var(--bg)' : 'var(--fg-4)',
              border: '1px solid ' + (q.trim() && !searching ? 'var(--accent)' : 'var(--rule-2)'),
              cursor: q.trim() && !searching ? 'pointer' : 'not-allowed',
            }}
          >
            {searching ? 'Searching…' : 'Search'}
          </button>
        </form>

        {/* Category picker — defaults to the most likely category for the
            chosen image type; user can override per pick. */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 18px', borderBottom: '1px solid var(--rule)', flexWrap: 'wrap' }}>
          <span className="pl-mono pl-caps" style={{ fontSize: 9, letterSpacing: '0.22em', color: 'var(--fg-3)' }}>
            Save as
          </span>
          {ASSET_CATEGORIES.map((c) => {
            const active = category === c.key;
            return (
              <button
                key={c.key}
                onClick={() => { setCategory(c.key); setCategoryTouched(true); }}
                className="pl-mono pl-caps"
                title={c.hint}
                style={{
                  padding: '4px 10px',
                  fontSize: 10,
                  letterSpacing: '0.18em',
                  background: active ? 'var(--accent-tint)' : 'transparent',
                  color: active ? 'var(--accent)' : 'var(--fg-3)',
                  border: '1px solid ' + (active ? 'var(--accent)' : 'var(--rule-2)'),
                  cursor: 'pointer',
                }}
              >
                {c.label}
              </button>
            );
          })}
        </div>
        {/* Hint */}
        <div style={{ padding: '8px 18px', fontSize: 11, color: 'var(--fg-3)', lineHeight: 1.5, background: 'var(--bg-3)', borderBottom: '1px solid var(--rule)' }}>
          Tip: prefer environment, texture, and object imagery without recognisable people or brand logos —
          these images may appear in shared PDFs.
        </div>

        {/* Results grid */}
        <div style={{ flex: 1, overflowY: 'auto', padding: 14 }}>
          {searchError && (
            <div style={{ padding: 16, color: '#e26a4a', fontSize: 13 }}>{searchError}</div>
          )}
          {!results && !searchError && (
            <div style={{ padding: 40, textAlign: 'center', color: 'var(--fg-3)', fontSize: 13 }}>
              Search to see results from Pixabay.
            </div>
          )}
          {results && results.hits?.length === 0 && !searching && !searchError && (
            <div style={{ padding: 40, textAlign: 'center', color: 'var(--fg-3)', fontSize: 13 }}>
              No results for that search. Try a broader term.
            </div>
          )}
          {results && results.hits?.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 10 }}>
              {results.hits.map((hit) => {
                const isSelected = selected?.id === hit.id;
                return (
                  <button
                    key={hit.id}
                    onClick={() => setSelected(hit)}
                    style={{
                      position: 'relative',
                      aspectRatio: `${hit.previewWidth} / ${hit.previewHeight}`,
                      background: 'var(--bg-3)',
                      border: '2px solid ' + (isSelected ? 'var(--accent)' : 'transparent'),
                      padding: 0,
                      cursor: 'pointer',
                      overflow: 'hidden',
                    }}
                    title={hit.tags}
                  >
                    <img
                      src={hit.previewURL}
                      alt={hit.tags}
                      loading="lazy"
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                    {isSelected && (
                      <div
                        style={{
                          position: 'absolute', inset: 0,
                          background: 'rgba(0,0,0,0.25)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}
                      >
                        <span
                          className="pl-mono pl-caps"
                          style={{ background: 'var(--accent)', color: 'var(--bg)', padding: '4px 10px', fontSize: 9, letterSpacing: '0.22em' }}
                        >
                          Selected
                        </span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
            padding: '12px 18px',
            borderTop: '1px solid var(--rule)',
            background: 'var(--bg-2)',
          }}
        >
          <div style={{ fontSize: 11, color: 'var(--fg-3)' }}>
            {selected && (
              <>
                <span style={{ color: 'var(--fg-2)' }}>{selected.imageWidth} × {selected.imageHeight}</span>
                <span style={{ margin: '0 8px', color: 'var(--fg-4)' }}>·</span>
                <span>by {selected.user}</span>
                <span style={{ margin: '0 8px', color: 'var(--fg-4)' }}>·</span>
                <span>via Pixabay</span>
              </>
            )}
            {downloadError && <span style={{ color: '#e26a4a', marginLeft: 12 }}>{downloadError}</span>}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              onClick={onClose}
              className="pl-mono pl-caps"
              style={{ padding: '8px 14px', fontSize: 10, letterSpacing: '0.22em', background: 'transparent', color: 'var(--fg-3)', border: '1px solid var(--rule-2)', cursor: 'pointer' }}
            >
              Cancel
            </button>
            <button
              onClick={handlePick}
              disabled={!selected || downloading}
              className="pl-mono pl-caps"
              style={{
                padding: '8px 18px',
                fontSize: 10,
                letterSpacing: '0.22em',
                background: selected && !downloading ? 'var(--accent)' : 'var(--bg-3)',
                color: selected && !downloading ? 'var(--bg)' : 'var(--fg-4)',
                border: '1px solid ' + (selected && !downloading ? 'var(--accent)' : 'var(--rule-2)'),
                cursor: selected && !downloading ? 'pointer' : 'not-allowed',
              }}
            >
              {downloading
                ? 'Downloading…'
                : mode === 'design' ? 'Use as background' : 'Add to library'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
