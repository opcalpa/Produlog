import useCatalogPageStore from '../../store/useCatalogPageStore';

/**
 * Compact color override bar shown when editing a special page.
 * Lets users override background and text colors per page.
 */
export default function PageColorBar({ pageId }) {
  const page = useCatalogPageStore((s) => s.specialPages[pageId]);
  const setPageColors = useCatalogPageStore((s) => s.setPageColors);

  if (!page) return null;

  const hasBg = Boolean(page.customBg);
  const hasText = Boolean(page.customTextColor);
  const hasAny = hasBg || hasText;

  return (
    <div className="flex items-center gap-3 px-3 py-1.5 bg-gray-50 border-b border-gray-100 text-xs">
      <span className="text-[10px] text-gray-400 font-medium uppercase tracking-wider">Page colors</span>

      <label className="flex items-center gap-1.5 text-gray-600">
        <input
          type="color"
          value={page.customBg || '#ffffff'}
          onChange={(e) => setPageColors(pageId, { customBg: e.target.value })}
          className="w-5 h-5 p-0 border rounded cursor-pointer"
        />
        Bg
      </label>

      <label className="flex items-center gap-1.5 text-gray-600">
        <input
          type="color"
          value={page.customTextColor || '#000000'}
          onChange={(e) => setPageColors(pageId, { customTextColor: e.target.value })}
          className="w-5 h-5 p-0 border rounded cursor-pointer"
        />
        Text
      </label>

      {hasAny && (
        <button
          onClick={() => setPageColors(pageId, { customBg: '', customTextColor: '' })}
          className="text-[10px] text-gray-400 hover:text-red-500 ml-auto"
        >
          Reset
        </button>
      )}
    </div>
  );
}
