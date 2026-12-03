import useCoverCrop from '../../hooks/useCoverCrop';
import CoverImageCrop from './CoverImageCrop';

// En sidbild som fyller sin ruta, med sidans utsnitt (heroPosX/Y) och zoom
// (heroScale), och beskärningsverktyget när sidan beskärs (kort
// cover-image-crop-zoom, steg d). Bilden kan bo i profilen (varumärkes- och
// säsongssidan), men utsnittet är SIDANS: samma foto kan sitta olika på två sidor.
// Föräldern måste vara position: relative (eller absolute) och ha sin storlek.
export default function CoverPhoto({ src, page = {}, filter, canEdit = false, zoom = 1, label, alt = '' }) {
  const cropping = useCoverCrop((st) => st.pageId) === page.id && canEdit && !!page.id;
  const start = useCoverCrop((st) => st.start);
  const x = page.heroPosX ?? 50;
  const y = page.heroPosY ?? 50;
  const scale = page.heroScale ?? 1;
  return (
    <>
      <img src={src} alt={alt} data-style-target="image" data-style-label={label}
        onDoubleClick={canEdit && page.id ? () => start(page.id) : undefined}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: `${x}% ${y}%`, transform: scale !== 1 ? `scale(${scale})` : undefined, transformOrigin: `${x}% ${y}%`, display: 'block', filter }} />
      {cropping && <CoverImageCrop pageId={page.id} src={src} posX={x} posY={y} scale={scale} zoom={zoom} />}
    </>
  );
}
