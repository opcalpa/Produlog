// Produlog wordmark — "Token / Vertical bars" direction.
// Wordmark inherits currentColor; acid bars are fixed brand color.
export default function Logo({ height = 24, acid = '#d4ed1f', className, style, title = 'Produlog' }) {
  return (
    <svg
      viewBox="0 0 360 96"
      height={height}
      width={height * (360 / 96)}
      role="img"
      aria-label={title}
      className={className}
      style={style}
    >
      <title>{title}</title>
      <rect x="92" y="23" width="5" height="50" fill={acid} />
      <rect x="263" y="23" width="5" height="50" fill={acid} />
      <text
        x="180"
        y="48"
        fontFamily="'JetBrains Mono', ui-monospace, monospace"
        fontSize="28"
        fontWeight="600"
        letterSpacing="-0.02em"
        fill="currentColor"
        textAnchor="middle"
        dominantBaseline="central"
      >
        produlog
      </text>
    </svg>
  );
}
