import { useT } from '../../i18n/useI18n';

export default function TocAutoContent({ categories, documentStyles, categoryPageMap = {}, pageColors = {} }) {
  const t = useT();
  const ds = documentStyles || {};
  const font = ds.headerFontFamily || ds.fontFamily || 'Georgia, serif';
  const color = pageColors.customTextColor || ds.cellColor || '#334155';
  const headingColor = pageColors.customTextColor || ds.headerColor || '#1e293b';
  const borderColor = ds.borderColor || '#e2e8f0';

  return (
    <div style={{ padding: 40, fontFamily: font }}>
      <h1
        data-style-target="header" data-style-label="Header font & size"
        style={{
          fontSize: 28,
          fontWeight: 'bold',
          textAlign: 'center',
          marginBottom: 40,
          color: headingColor,
        }}
      >
        {t('tableOfContents')}
      </h1>
      <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {categories.map((entry, i) => {
          // Support both old format (plain string) and new format ({ name, level })
          const name = typeof entry === 'string' ? entry : entry.name;
          const level = typeof entry === 'string' ? 0 : (entry.level ?? 0);
          const isSub = level > 0;
          const pageNum = categoryPageMap[name] || '';

          return (
            <li
              key={i}
              style={{
                fontSize: isSub ? 13 : 16,
                padding: isSub ? '8px 0 8px 28px' : '12px 0',
                borderBottom: isSub ? `1px solid ${borderColor}33` : `1px solid ${borderColor}`,
                color: isSub ? (ds.cellColor || '#64748b') : color,
                display: 'flex',
                alignItems: 'baseline',
                gap: 8,
              }}
            >
              <span
                data-style-target="body" data-style-label="Body text"
                style={{
                  fontWeight: isSub ? 400 : 500,
                  letterSpacing: isSub ? '0.01em' : undefined,
                }}
              >
                {name}
              </span>
              <span
                style={{
                  flex: 1,
                  borderBottom: `1px dotted ${isSub ? borderColor + '88' : borderColor}`,
                  minWidth: 20,
                  marginBottom: 4,
                }}
              />
              <span
                style={{
                  fontSize: isSub ? 12 : 14,
                  color: isSub ? (ds.cellColor || '#94a3b8') : headingColor,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {pageNum}
              </span>
            </li>
          );
        })}
      </ul>
      {categories.length === 0 && (
        <p style={{ color: '#94a3b8', textAlign: 'center', marginTop: 20, fontSize: 14 }}>
          {t('catalogNeedsProducts')}
        </p>
      )}
    </div>
  );
}
