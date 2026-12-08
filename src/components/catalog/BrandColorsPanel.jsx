import { followBrandColours } from '../../lib/followBrand';
import { takeCoalescedUndoSnapshot } from '../../lib/undoBus';
import useProfileStore from '../../store/useProfileStore';
import { fieldOfPaletteName } from '../../lib/brandSources';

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
    takeCoalescedUndoSnapshot(`brandcolor:${idx}`);
    const next = brandColors.map((c, i) => (i === idx ? { ...c, hex } : c));
    setBrandColors(next);
    // Kort brand-identity-from-store-url: a colour she sets is hers; the next store import leaves it.
    const field = fieldOfPaletteName(brandColors[idx]?.name);
    if (field) useProfileStore.getState().claimBrandField(field);
    followBrandColours();
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        {brandColors.map((c, idx) => (
          <label
            key={idx}
            className="flex flex-col items-center gap-1 cursor-pointer"
            title={`${c.name} — click to edit`}
          >
            <span
              className="relative inline-flex items-center justify-center rounded-full overflow-hidden transition-all"
              style={{ width: 36, height: 36, background: c.hex, border: '1px solid var(--rule-2)' }}
            >
              <input
                type="color"
                value={c.hex}
                onChange={(e) => updateColor(idx, e.target.value)}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </span>
            <span className="pl-mono pl-caps" style={{ fontSize: 9, color: 'var(--fg-3)', lineHeight: 1.1 }}>{c.name}</span>
          </label>
        ))}
      </div>
      <p className="pl-mono" style={{ fontSize: 9, color: 'var(--fg-4)', lineHeight: 1.5 }}>
        Brand colors apply across the catalog where templates reference them.
        Edit by clicking a swatch.
      </p>
    </div>
  );
}
