// Color swatches ("färgprickar") — a row of small chips showing the other
// colourways a product is available in. The colours are product-unique data:
// they live in a 'colors' column in the product table, parsed here into CSS
// colour tokens. Rendered next to the product (card / grid / table) at a
// document-level placement. Round dots or squares; the user picks.

/** Parse a cell value ("#1b2a44, sand, #6b6256") into CSS colour tokens. */
export function parseColors(val) {
  if (!val) return [];
  return String(val)
    .split(/[;,/|]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 14);
}

export default function ColorChips({
  colors,
  shape = 'dot',
  size = 12,
  gap = 4,
  borderColor = 'rgba(0,0,0,0.18)',
  justify,
  style,
}) {
  if (!colors || colors.length === 0) return null;
  return (
    <div
      data-color-chips="true"
      style={{ display: 'flex', gap, flexWrap: 'wrap', alignItems: 'center', justifyContent: justify, ...style }}
    >
      {colors.map((c, i) => (
        <span
          key={`${c}-${i}`}
          title={c}
          style={{
            width: size,
            height: size,
            borderRadius: shape === 'square' ? Math.max(1, Math.round(size * 0.12)) : '50%',
            backgroundColor: c,
            border: `1px solid ${borderColor}`,
            display: 'inline-block',
            flexShrink: 0,
            boxSizing: 'border-box',
          }}
        />
      ))}
    </div>
  );
}
