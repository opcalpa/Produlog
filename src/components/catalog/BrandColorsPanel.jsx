import useProfileStore from '../../store/useProfileStore';

// Mini-panel exposing brand colors directly in the DESIGN tab. The colors
// already lived inside DocumentStylePanel → Table colors and were also
// shown as a passive preview in Brand Kit; surfacing them as a dedicated
// section near the top of DESIGN matches the novice user mental model
// ("set my brand colors first, design after").
//
// Each swatch is click-to-edit via native color input. The data model
// (useProfileStore.brandColors) is unchanged — same field BrandSwitcher,
// Brand Kit preview, and Onboarding all read and write.

export default function BrandColorsPanel() {
  const brandColors = useProfileStore((s) => s.brandColors);
  const setBrandColors = useProfileStore((s) => s.setBrandColors);

  function updateColor(idx, hex) {
    const next = brandColors.map((c, i) => (i === idx ? { ...c, hex } : c));
    setBrandColors(next);
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        {brandColors.map((c, idx) => (
          <label
            key={idx}
            className="flex flex-col items-center gap-1 cursor-pointer group"
            title={`${c.name} — click to edit`}
          >
            <span
              className="relative inline-flex items-center justify-center rounded-full overflow-hidden ring-1 ring-gray-200 group-hover:ring-gray-400 transition-all"
              style={{ width: 36, height: 36, background: c.hex }}
            >
              <input
                type="color"
                value={c.hex}
                onChange={(e) => updateColor(idx, e.target.value)}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </span>
            <span className="text-[10px] text-gray-500 leading-tight">{c.name}</span>
          </label>
        ))}
      </div>
      <p className="text-[10px] text-gray-400 leading-tight">
        Brand colors apply across the catalog where templates reference them.
        Edit by clicking a swatch.
      </p>
    </div>
  );
}
