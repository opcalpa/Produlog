import { useT } from '../../i18n/useI18n';

export default function TocAutoContent({ categories, documentStyles, categoryPageMap = {} }) {
  const t = useT();
  const ds = documentStyles || {};
  const font = ds.headerFontFamily || ds.fontFamily || 'Georgia, serif';
  const color = ds.cellColor || '#334155';
  const headingColor = ds.headerColor || '#1e293b';
  const borderColor = ds.borderColor || '#e2e8f0';

  return (
    <div style={{ padding: 40, fontFamily: font }}>
      <h1
        data-style-target="header"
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
        {categories.map((name, i) => (
          <li
            key={i}
            style={{
              fontSize: 16,
              padding: '12px 0',
              borderBottom: `1px solid ${borderColor}`,
              color,
              display: 'flex',
              alignItems: 'baseline',
              gap: 8,
            }}
          >
            <span data-style-target="body">{name}</span>
            <span style={{ flex: 1, borderBottom: `1px dotted ${borderColor}`, minWidth: 20, marginBottom: 4 }} />
            <span style={{ fontSize: 14, color: headingColor, fontVariantNumeric: 'tabular-nums' }}>
              {categoryPageMap[name] || ''}
            </span>
          </li>
        ))}
      </ul>
      {categories.length === 0 && (
        <p style={{ color: '#94a3b8', textAlign: 'center', marginTop: 20, fontSize: 14 }}>
          {t('catalogNeedsProducts')}
        </p>
      )}
    </div>
  );
}
