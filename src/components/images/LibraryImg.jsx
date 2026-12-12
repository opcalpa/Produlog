import { useState } from 'react';
import { useT } from '../../i18n/useI18n';

// En bild i biblioteket som säger till när den inte går att hämta (kort
// `lib-small-fixes`). Förr blev en död länk en grå ruta utan ord, och det gick
// inte att skilja från en bild som laddar. Nu står det i rutan vad som hänt.
//
// Räknas medvetet INTE in i useImageFailures: den storens ruta säger "de finns
// i din katalog", och en död länk i biblioteket är inte nödvändigtvis det.
//
// `compact` för små rutor (tabellvyns 40 px): bara ett tecken, hela meningen
// som verktygstips.
export default function LibraryImg({ src, alt = '', className, style, loading, compact = false }) {
  const t = useT();
  const [failedSrc, setFailedSrc] = useState(null);

  if (src && failedSrc === src) {
    return (
      <span
        role="img"
        aria-label={t('libImgFailed')}
        title={t('libImgFailedHint')}
        data-library-img-failed
        className={className}
        style={{
          ...style,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          padding: compact ? 0 : 4,
          boxSizing: 'border-box',
          fontSize: compact ? 13 : 10,
          lineHeight: 1.25,
          color: 'var(--fg-3, #6b7280)',
          background: 'var(--bg-3, #f3f4f6)',
        }}
      >
        {compact ? '!' : t('libImgFailed')}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      style={style}
      loading={loading}
      onError={() => setFailedSrc(src)}
    />
  );
}
