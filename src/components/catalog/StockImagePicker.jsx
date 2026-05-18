import { useState, useRef, useEffect, useCallback } from 'react';
import { searchPhotos, trackDownload, isUnsplashConfigured } from '../../lib/unsplash';

const ORIENTATIONS = [
  { value: '', label: 'Any' },
  { value: 'landscape', label: 'Landscape' },
  { value: 'portrait', label: 'Portrait' },
  { value: 'squarish', label: 'Square' },
];

const COLORS = [
  { value: '', label: 'Any', swatch: null },
  { value: 'black_and_white', label: 'B&W', swatch: 'linear-gradient(90deg, #000 50%, #fff 50%)' },
  { value: 'black', label: '', swatch: '#000000' },
  { value: 'white', label: '', swatch: '#ffffff' },
  { value: 'green', label: '', swatch: '#22c55e' },
  { value: 'teal', label: '', swatch: '#14b8a6' },
  { value: 'blue', label: '', swatch: '#3b82f6' },
  { value: 'purple', label: '', swatch: '#a855f7' },
  { value: 'red', label: '', swatch: '#ef4444' },
  { value: 'orange', label: '', swatch: '#f97316' },
  { value: 'yellow', label: '', swatch: '#eab308' },
];

/**
 * StockImagePicker — modal for searching and selecting Unsplash stock photos.
 *
 * @param {object} props
 * @param {boolean} props.open - Whether the picker is visible
 * @param {function} props.onClose - Called when the picker is closed
 * @param {function} props.onSelect - Called with { url, attribution } when an image is selected
 * @param {string} props.defaultQuery - Initial search query
 * @param {string} props.preferOrientation - Default orientation filter
 */
export default function StockImagePicker({ open, onClose, onSelect, defaultQuery = '', preferOrientation = '' }) {
  const [query, setQuery] = useState(defaultQuery);
  const [orientation, setOrientation] = useState(preferOrientation);
  const [color, setColor] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const inputRef = useRef(null);
  const backdropRef = useRef(null);

  const configured = isUnsplashConfigured();

  // Focus input on open
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 100);
      if (defaultQuery && results.length === 0) {
        doSearch(defaultQuery, 1, orientation, color);
      }
    }
  }, [open]);

  // Reset when defaultQuery changes
  useEffect(() => {
    if (defaultQuery) setQuery(defaultQuery);
  }, [defaultQuery]);

  const doSearch = useCallback(async (q, p, orient, col) => {
    if (!q.trim()) return;
    setLoading(true);
    setError('');
    try {
      const data = await searchPhotos(q.trim(), { page: p, perPage: 20, orientation: orient || undefined, color: col || undefined });
      if (p === 1) {
        setResults(data.results);
      } else {
        setResults((prev) => [...prev, ...data.results]);
      }
      setTotalPages(data.totalPages);
      setPage(p);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Re-search when filters change (only if we already have results)
  const prevOrientation = useRef(orientation);
  const prevColor = useRef(color);
  useEffect(() => {
    if (prevOrientation.current !== orientation || prevColor.current !== color) {
      prevOrientation.current = orientation;
      prevColor.current = color;
      if (query.trim() && results.length > 0) {
        setResults([]);
        doSearch(query, 1, orientation, color);
      }
    }
  }, [orientation, color]);

  function handleSearch(e) {
    e.preventDefault();
    setResults([]);
    doSearch(query, 1, orientation, color);
  }

  function handleLoadMore() {
    if (page < totalPages) doSearch(query, page + 1, orientation, color);
  }

  async function handleSelect(photo) {
    // Track download per Unsplash API guidelines
    trackDownload(photo.downloadLocation);

    onSelect({
      url: photo.urls.regular,
      thumbUrl: photo.urls.small,
      attribution: {
        photographer: photo.user.name,
        photographerUrl: photo.user.link,
        unsplashUrl: photo.unsplashLink,
      },
    });
    onClose();
  }

  function handleBackdropClick(e) {
    if (e.target === backdropRef.current) onClose();
  }

  if (!open) return null;

  if (!configured) {
    return (
      <div ref={backdropRef} onClick={handleBackdropClick} className="fixed inset-0 z-[9999] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)' }}>
        <div style={{ background: 'var(--bg)', border: '1px solid var(--rule-2)', boxShadow: '0 40px 80px rgba(0,0,0,0.5)', width: '100%', maxWidth: 420, padding: 24, color: 'var(--fg)' }}>
          <h3 className="pl-display" style={{ fontSize: 16, fontWeight: 700, marginBottom: 8 }}>Stock Images</h3>
          <p className="pl-fg-2" style={{ fontSize: 12, marginBottom: 12 }}>
            To use free stock images, add your Unsplash API key to <code className="pl-mono" style={{ background: 'var(--bg-3)', padding: '1px 5px' }}>.env.local</code>:
          </p>
          <pre className="pl-mono" style={{ fontSize: 11, background: 'var(--bg-2)', border: '1px solid var(--rule)', padding: 12, color: 'var(--fg-2)', marginBottom: 16, overflowX: 'auto' }}>VITE_UNSPLASH_ACCESS_KEY=your_key_here</pre>
          <p className="pl-mono" style={{ fontSize: 11, color: 'var(--fg-3)', marginBottom: 16 }}>
            Get a free key at <a href="https://unsplash.com/developers" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', textDecoration: 'underline' }}>unsplash.com/developers</a>
          </p>
          <button onClick={onClose} className="pl-mono pl-caps" style={{ fontSize: 10, padding: '8px 14px', background: 'transparent', border: '1px solid var(--rule-2)', color: 'var(--fg-2)', cursor: 'pointer' }}>Close</button>
        </div>
      </div>
    );
  }

  return (
    <div ref={backdropRef} onClick={handleBackdropClick} className="fixed inset-0 z-[9999] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)' }}>
      <div style={{ background: 'var(--bg)', border: '1px solid var(--rule-2)', boxShadow: '0 40px 80px rgba(0,0,0,0.5)', width: '100%', maxWidth: 672, maxHeight: '85vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', color: 'var(--fg)' }}>
        {/* Header */}
        <div style={{ padding: 16, borderBottom: '1px solid var(--rule)', flexShrink: 0 }}>
          <div className="flex items-center justify-between mb-3">
            <h3 className="pl-display" style={{ fontSize: 16, fontWeight: 700 }}>Stock Images</h3>
            <button onClick={onClose} className="pl-mono" style={{ color: 'var(--fg-3)', background: 'transparent', border: 0, cursor: 'pointer', padding: 4, fontSize: 14 }}>✕</button>
          </div>

          {/* Search */}
          <form onSubmit={handleSearch} className="flex gap-2 mb-3">
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search free photos..."
              className="pl-mono flex-1"
              style={{ fontSize: 12, background: 'var(--bg-3)', border: '1px solid var(--rule-2)', padding: '8px 12px', outline: 'none', color: 'var(--fg)' }}
            />
            <button
              type="submit"
              disabled={loading || !query.trim()}
              className="pl-mono pl-caps"
              style={{ fontSize: 10, padding: '8px 16px', background: 'var(--accent)', color: 'var(--bg)', border: 0, fontWeight: 600, cursor: 'pointer', opacity: loading || !query.trim() ? 0.5 : 1 }}
            >
              {loading ? '...' : 'Search'}
            </button>
          </form>

          {/* Filters */}
          <div className="flex items-center gap-3 flex-wrap">
            {/* Orientation */}
            <div className="flex gap-1">
              {ORIENTATIONS.map(({ value, label }) => (
                <button
                  key={value}
                  onClick={() => setOrientation(value)}
                  className="pl-mono pl-caps"
                  style={{ fontSize: 9, padding: '4px 8px', border: '1px solid ' + (orientation === value ? 'var(--accent)' : 'var(--rule-2)'), background: orientation === value ? 'rgba(212,237,31,0.08)' : 'transparent', color: orientation === value ? 'var(--accent)' : 'var(--fg-3)', cursor: 'pointer' }}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Color swatches */}
            <div className="flex gap-1 items-center">
              <span className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', marginRight: 4 }}>Color:</span>
              {COLORS.map(({ value, label, swatch }) => (
                <button
                  key={value}
                  onClick={() => setColor(value)}
                  title={label || value}
                  style={{
                    width: swatch ? 18 : undefined,
                    height: swatch ? 18 : undefined,
                    background: swatch || 'transparent',
                    border: '1px solid ' + (value === 'white' ? 'var(--rule-3)' : 'transparent'),
                    outline: color === value ? '2px solid var(--accent)' : 'none',
                    outlineOffset: 1,
                    cursor: 'pointer',
                  }}
                >
                  {!swatch && <span className="pl-mono" style={{ fontSize: 9, padding: '2px 5px', color: 'var(--fg-3)' }}>{label}</span>}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Results grid */}
        <div className="flex-1 overflow-y-auto" style={{ padding: 16 }}>
          {error && (
            <div className="pl-mono" style={{ fontSize: 11, color: 'var(--warn)', background: 'rgba(255,138,92,0.08)', border: '1px solid rgba(255,138,92,0.3)', padding: 12, marginBottom: 12 }}>{error}</div>
          )}

          {results.length === 0 && !loading && !error && (
            <div className="pl-mono" style={{ textAlign: 'center', padding: '48px 0', color: 'var(--fg-3)', fontSize: 12 }}>
              {query ? 'No results found' : 'Search for free high-quality photos'}
            </div>
          )}

          <div className="grid grid-cols-3 gap-2">
            {results.map((photo) => (
              <button
                key={photo.id}
                onClick={() => handleSelect(photo)}
                className="group relative aspect-[4/3] overflow-hidden transition-all cursor-pointer"
                style={{ backgroundColor: photo.color || 'var(--bg-3)', border: '1px solid var(--rule)' }}
              >
                <img
                  src={photo.urls.small}
                  alt={photo.description}
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
                {/* Hover overlay with attribution */}
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-end">
                  <div className="w-full px-2 py-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                    <div className="pl-mono" style={{ fontSize: 10, color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      by {photo.user.name}
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>

          {/* Load more */}
          {page < totalPages && results.length > 0 && (
            <div className="text-center mt-4">
              <button
                onClick={handleLoadMore}
                disabled={loading}
                className="pl-mono pl-caps"
                style={{ fontSize: 10, padding: '8px 24px', border: '1px solid var(--rule-2)', color: 'var(--fg-2)', background: 'transparent', cursor: 'pointer', opacity: loading ? 0.5 : 1 }}
              >
                {loading ? 'Loading...' : 'Load more'}
              </button>
            </div>
          )}

          {loading && results.length === 0 && (
            <div className="text-center py-12">
              <div className="inline-block w-6 h-6 rounded-full animate-spin" style={{ border: '2px solid var(--rule-2)', borderTopColor: 'var(--accent)' }} />
            </div>
          )}
        </div>

        {/* Footer with Unsplash attribution */}
        <div style={{ padding: 12, borderTop: '1px solid var(--rule)', flexShrink: 0, textAlign: 'center' }}>
          <span className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)' }}>
            Photos by{' '}
            <a href="https://unsplash.com/?utm_source=produlog&utm_medium=referral" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--fg-3)', textDecoration: 'underline' }}>
              Unsplash
            </a>
          </span>
        </div>
      </div>
    </div>
  );
}
