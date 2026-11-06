import { useT } from '../../i18n/useI18n';
// Produlog wordmark — "Token / Vertical bars" direction.
// Wordmark inherits currentColor; acid bars are fixed brand color.
// tight: crops the air around the bars (viewBox 86 18 188 60) so the word reads
// at app-bar height instead of shrinking to ~6px.
export default function Logo({ height = 24, acid = '#d4ed1f', className, style, title = 'Produlog', tight = false }) {
  const [vx, vy, vw, vh] = tight ? [86, 18, 188, 60] : [0, 0, 360, 96];
  return (
    <svg
      viewBox={`${vx} ${vy} ${vw} ${vh}`}
      height={height}
      width={height * (vw / vh)}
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

// The wordmark as the way home: every app bar shows it, and a click always
// lands on "/" (guests get the landing page, members their tables). A plain
// <a> on purpose — a full load leaves /demo cleanly instead of routing inside it.
export function HomeLogo({ height = 20, style }) {
  const t = useT();
  const label = t('logoToHome');
  return (
    <a href="/" data-home-logo title={label} aria-label={label}
      style={{ display: 'inline-flex', alignItems: 'center', color: 'var(--fg)', ...style }}>
      <Logo height={height} title={label} tight />
    </a>
  );
}
