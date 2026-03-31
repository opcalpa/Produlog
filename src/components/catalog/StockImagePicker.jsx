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
      <div ref={backdropRef} onClick={handleBackdropClick} className="fixed inset-0 z-[9999] bg-black/40 flex items-center justify-center p-4">
        <div className="bg-white rounded-xl shadow-2xl w-full max-w-md p-6">
          <h3 className="text-sm font-semibold text-gray-800 mb-2">Stock Images</h3>
          <p className="text-xs text-gray-500 mb-3">
            To use free stock images, add your Unsplash API key to <code className="bg-gray-100 px-1 rounded">.env.local</code>:
          </p>
          <pre className="text-xs bg-gray-50 p-3 rounded-lg text-gray-700 mb-4 overflow-x-auto">VITE_UNSPLASH_ACCESS_KEY=your_key_here</pre>
          <p className="text-xs text-gray-400 mb-4">
            Get a free key at <a href="https://unsplash.com/developers" target="_blank" rel="noopener noreferrer" className="text-indigo-500 underline">unsplash.com/developers</a>
          </p>
          <button onClick={onClose} className="text-xs px-4 py-2 bg-gray-100 rounded-lg hover:bg-gray-200 text-gray-700">Close</button>
        </div>
      </div>
    );
  }

  return (
    <div ref={backdropRef} onClick={handleBackdropClick} className="fixed inset-0 z-[9999] bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-gray-100 flex-shrink-0">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-800">Stock Images</h3>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-1">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
            </button>
          </div>

          {/* Search */}
          <form onSubmit={handleSearch} className="flex gap-2 mb-3">
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search free photos..."
              className="flex-1 text-sm border border-gray-200 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-300 focus:border-indigo-300"
            />
            <button
              type="submit"
              disabled={loading || !query.trim()}
              className="text-sm px-4 py-2 bg-indigo-500 text-white rounded-lg hover:bg-indigo-600 disabled:opacity-50 transition-colors"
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
                  className={`text-[10px] px-2 py-1 rounded-full border transition-colors ${
                    orientation === value
                      ? 'border-indigo-400 bg-indigo-50 text-indigo-700'
                      : 'border-gray-200 text-gray-500 hover:bg-gray-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Color swatches */}
            <div className="flex gap-1 items-center">
              <span className="text-[10px] text-gray-400 mr-1">Color:</span>
              {COLORS.map(({ value, label, swatch }) => (
                <button
                  key={value}
                  onClick={() => setColor(value)}
                  title={label || value}
                  className={`rounded-full border transition-all ${
                    color === value ? 'ring-2 ring-indigo-400 ring-offset-1' : ''
                  }`}
                  style={{
                    width: swatch ? 18 : undefined,
                    height: swatch ? 18 : undefined,
                    background: swatch || undefined,
                    borderColor: value === 'white' ? '#d1d5db' : 'transparent',
                  }}
                >
                  {!swatch && <span className="text-[10px] px-1.5 py-0.5 text-gray-500">{label}</span>}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Results grid */}
        <div className="flex-1 overflow-y-auto p-4">
          {error && (
            <div className="text-xs text-red-500 bg-red-50 rounded-lg p-3 mb-3">{error}</div>
          )}

          {results.length === 0 && !loading && !error && (
            <div className="text-center py-12 text-gray-400 text-sm">
              {query ? 'No results found' : 'Search for free high-quality photos'}
            </div>
          )}

          <div className="grid grid-cols-3 gap-2">
            {results.map((photo) => (
              <button
                key={photo.id}
                onClick={() => handleSelect(photo)}
                className="group relative aspect-[4/3] rounded-lg overflow-hidden bg-gray-100 hover:ring-2 hover:ring-indigo-400 transition-all cursor-pointer"
                style={{ backgroundColor: photo.color }}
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
                    <div className="text-[10px] text-white truncate">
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
                className="text-xs px-6 py-2 border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 disabled:opacity-50"
              >
                {loading ? 'Loading...' : 'Load more'}
              </button>
            </div>
          )}

          {loading && results.length === 0 && (
            <div className="text-center py-12">
              <div className="inline-block w-6 h-6 border-2 border-indigo-300 border-t-transparent rounded-full animate-spin" />
            </div>
          )}
        </div>

        {/* Footer with Unsplash attribution */}
        <div className="p-3 border-t border-gray-100 flex-shrink-0 text-center">
          <span className="text-[10px] text-gray-400">
            Photos by{' '}
            <a href="https://unsplash.com/?utm_source=produlog&utm_medium=referral" target="_blank" rel="noopener noreferrer" className="underline">
              Unsplash
            </a>
          </span>
        </div>
      </div>
    </div>
  );
}
