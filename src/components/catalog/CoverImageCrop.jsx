import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import BgCropOverlay from './BgCropOverlay';
import useCatalogPageStore from '../../store/useCatalogPageStore';
import useCoverCrop from '../../hooks/useCoverCrop';

// Beskärning av en sidbild i sin ruta (kort cover-image-crop-zoom, dom
// 2026-12-03). Samma verktyg som fria sidors bakgrund (BgCropOverlay: dra =
// flytta utsnittet, hörn = zooma), men ramen är bildens RUTA, inte hela sidan,
// och den mäts i DOM:en (reference_measure_dont_derive). Skriver heroPosX/Y och
// heroScale på sidan, i procent, så utsnittet följer med när upplägg, mall eller
// pappersformat byts. Klar: Esc, Retur eller klick utanför rutan.
export default function CoverImageCrop({ pageId, src, posX = 50, posY = 50, scale = 1, zoom = 1 }) {
  const ref = useRef(null);
  const [box, setBox] = useState(null);
  const [natural, setNatural] = useState(null);
  const stop = useCoverCrop((s) => s.stop);
  const snapped = useRef(false);

  useLayoutEffect(() => {
    const el = ref.current?.parentElement;
    if (!el) return undefined;
    const measure = () => setBox({ w: el.offsetWidth, h: el.offsetHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    let alive = true;
    const im = new Image();
    im.onload = () => { if (alive) setNatural({ w: im.naturalWidth, h: im.naturalHeight }); };
    im.src = src;
    return () => { alive = false; };
  }, [src]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); stop(); } };
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) stop(); };
    window.addEventListener('keydown', onKey, true);
    // Efter klicket som öppnade läget, annars stänger samma klick det direkt.
    const t = setTimeout(() => window.addEventListener('pointerdown', onDown, true), 0);
    return () => { clearTimeout(t); window.removeEventListener('keydown', onKey, true); window.removeEventListener('pointerdown', onDown, true); };
  }, [stop]);

  const onChange = (p) => {
    const st = useCatalogPageStore.getState();
    // Ett ångra-steg per beskärning, inte ett per musrörelse.
    if (!snapped.current) { st.snapshot?.(); snapped.current = true; }
    const patch = {};
    if (p.bgPositionX != null) patch.heroPosX = Math.round(p.bgPositionX * 10) / 10;
    if (p.bgPositionY != null) patch.heroPosY = Math.round(p.bgPositionY * 10) / 10;
    if (p.bgScale != null) patch.heroScale = Math.round(p.bgScale * 100) / 100;
    st.setPageColors(pageId, patch);
  };

  return (
    <div ref={ref} data-cover-crop style={{ position: 'absolute', inset: 0, zIndex: 30 }}>
      {box && natural && (
        <BgCropOverlay
          src={src}
          pageWidthPx={box.w}
          pageHeightPx={box.h}
          naturalW={natural.w}
          naturalH={natural.h}
          bgFit="cover"
          bgScale={scale}
          posX={posX}
          posY={posY}
          zoom={zoom}
          minScale={1}
          maxScale={3}
          insideHandles
          onChange={onChange}
        />
      )}
    </div>
  );
}
