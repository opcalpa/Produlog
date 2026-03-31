import useProfileStore from '../../store/useProfileStore';

/**
 * Auto-rendered Season/Collection page content.
 * Full-page hero with text overlay, styled from documentStyles.
 */
export default function SeasonContent({ documentStyles }) {
  const ds = documentStyles || {};
  const seasonTitle = useProfileStore((s) => s.seasonTitle);
  const seasonSubtitle = useProfileStore((s) => s.seasonSubtitle);
  const seasonImage = useProfileStore((s) => s.seasonImage);
  const seasonDescription = useProfileStore((s) => s.seasonDescription);

  const headerFont = ds.headerFontFamily || ds.fontFamily || 'Georgia, serif';
  const bodyFont = ds.fontFamily || 'Arial, sans-serif';
  const headingColor = ds.headerColor || '#1e293b';
  const bodyColor = ds.cellColor || '#475569';

  const hasImage = Boolean(seasonImage);
  const hasContent = Boolean(seasonTitle || seasonSubtitle);

  if (!hasContent && !hasImage) {
    return (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 40 }}>
        <p style={{ color: '#94a3b8', fontSize: 14, fontFamily: bodyFont, textAlign: 'center' }}>
          Add a collection title and image in the sidebar to populate this page.
        </p>
      </div>
    );
  }

  // Full-page hero with centered text overlay
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {/* Background image */}
      {hasImage && (
        <>
          <img
            src={seasonImage}
            alt={seasonTitle}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: 'block',
            }}
          />
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'linear-gradient(0deg, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0.15) 40%, rgba(0,0,0,0.1) 100%)',
            }}
          />
        </>
      )}

      {/* No-image fallback background */}
      {!hasImage && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: ds.groupHeaderBg || '#f1f5f9',
          }}
        />
      )}

      {/* Centered text */}
      <div
        style={{
          position: 'relative',
          textAlign: 'center',
          padding: '40px',
          maxWidth: '80%',
        }}
      >
        {/* Subtitle (e.g. "New Collection") */}
        {seasonSubtitle && (
          <div
            style={{
              fontFamily: bodyFont,
              fontSize: 12,
              fontWeight: 500,
              color: hasImage ? 'rgba(255,255,255,0.8)' : bodyColor,
              letterSpacing: '0.15em',
              textTransform: 'uppercase',
              marginBottom: 12,
              textShadow: hasImage ? '0 1px 4px rgba(0,0,0,0.3)' : undefined,
            }}
          >
            {seasonSubtitle}
          </div>
        )}

        {/* Main title (e.g. "Spring / Summer 2026") */}
        {seasonTitle && (
          <div
            style={{
              fontFamily: headerFont,
              fontSize: 36,
              fontWeight: 300,
              color: hasImage ? '#ffffff' : headingColor,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              lineHeight: 1.15,
              textShadow: hasImage ? '0 2px 8px rgba(0,0,0,0.3)' : undefined,
            }}
          >
            {seasonTitle}
          </div>
        )}

        {/* Decorative line */}
        <div
          style={{
            width: 50,
            height: 2,
            backgroundColor: hasImage ? 'rgba(255,255,255,0.5)' : (ds.borderColor || '#cbd5e1'),
            margin: '20px auto',
          }}
        />

        {/* Description */}
        {seasonDescription && (
          <div
            style={{
              fontFamily: bodyFont,
              fontSize: ds.fontSize ? ds.fontSize + 1 : 12,
              color: hasImage ? 'rgba(255,255,255,0.85)' : bodyColor,
              lineHeight: 1.7,
              maxWidth: 400,
              margin: '0 auto',
              textShadow: hasImage ? '0 1px 3px rgba(0,0,0,0.3)' : undefined,
            }}
          >
            {seasonDescription}
          </div>
        )}
      </div>
    </div>
  );
}
