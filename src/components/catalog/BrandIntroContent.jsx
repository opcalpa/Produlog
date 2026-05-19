import useProfileStore from '../../store/useProfileStore';
import { pickTextColor } from '../../utils/contrast';

/**
 * Auto-rendered Brand Introduction page content.
 * Pulls data from profile store and styles from documentStyles.
 */
export default function BrandIntroContent({ documentStyles, pageColors = {} }) {
  const ds = documentStyles || {};
  const companyName = useProfileStore((s) => s.companyName);
  const brandName = useProfileStore((s) => s.brandName);
  const brandStory = useProfileStore((s) => s.brandStory);
  const brandImage = useProfileStore((s) => s.brandImage);
  const brandLogo = useProfileStore((s) => s.brandLogo);

  const headerFont = ds.headerFontFamily || ds.fontFamily || 'Georgia, serif';
  const bodyFont = ds.fontFamily || 'Arial, sans-serif';
  const pageBg = pageColors.customBg || '';
  // When the page has a custom background and the user hasn't pinned an
  // explicit text color, derive a readable color from the bg luminance so
  // the brand name doesn't vanish on a dark cover. No bg → keep the
  // template defaults (white/unknown page reads as light).
  const autoText = pageBg ? pickTextColor(pageBg) : null;
  const headingColor = pageColors.customTextColor || autoText || ds.headerColor || '#1e293b';
  const bodyColor = pageColors.customTextColor || autoText || ds.cellColor || '#475569';
  const accentColor = pageColors.customTextColor || autoText || ds.groupHeaderColor || ds.headerColor || '#64748b';
  const borderColor = ds.borderColor || '#e2e8f0';
  const displayName = brandName || companyName || 'Our Story';

  const hasImage = Boolean(brandImage);
  const hasContent = Boolean(brandStory || displayName);

  if (!hasContent && !hasImage) {
    return (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 40 }}>
        <p style={{ color: '#94a3b8', fontSize: 14, fontFamily: bodyFont, textAlign: 'center' }}>
          Add your brand story and image in the sidebar to populate this page.
        </p>
      </div>
    );
  }

  // Layout: image takes top ~55%, text takes bottom ~45%
  // If no image, text is centered
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        fontFamily: bodyFont,
        backgroundColor: pageBg || undefined,
      }}
    >
      {/* Hero image area */}
      {hasImage && (
        <div style={{ flex: '0 0 55%', position: 'relative', overflow: 'hidden' }}>
          <img
            src={brandImage}
            alt={displayName}
            data-style-target="image" data-style-label="Brand image"
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: 'block',
            }}
          />
        </div>
      )}

      {/* Text area */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: hasImage ? 'flex-start' : 'center',
          padding: hasImage ? '28px 40px 32px' : '40px',
          overflow: 'hidden',
        }}
      >
        {/* Logo */}
        {brandLogo && !hasImage && (
          <img
            src={brandLogo}
            alt=""
            style={{
              height: 40,
              width: 'auto',
              objectFit: 'contain',
              marginBottom: 20,
            }}
          />
        )}

        {/* Heading */}
        <div
          data-style-target="header" data-style-label="Brand name"
          style={{
            fontFamily: headerFont,
            fontSize: hasImage ? 22 : 28,
            fontWeight: 300,
            color: headingColor,
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
            lineHeight: 1.2,
            marginBottom: 12,
          }}
        >
          {displayName}
        </div>

        {/* Decorative line */}
        <div
          style={{
            width: 40,
            height: 2,
            backgroundColor: accentColor,
            marginBottom: 16,
            opacity: 0.6,
          }}
        />

        {/* Brand story text */}
        {brandStory && (
          <div
            data-style-target="body" data-style-label="Brand story"
            style={{
              fontSize: ds.fontSize ? ds.fontSize + 1 : 12,
              color: bodyColor,
              lineHeight: 1.75,
              whiteSpace: 'pre-wrap',
              overflow: 'hidden',
              display: '-webkit-box',
              WebkitLineClamp: hasImage ? 8 : 14,
              WebkitBoxOrient: 'vertical',
            }}
          >
            {brandStory}
          </div>
        )}
      </div>
    </div>
  );
}
