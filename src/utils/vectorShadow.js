// En mjuk skugga som blir VEKTOR i PDF:en, så förhandsvisningen och exporten
// är samma bild (Calle 2026-11-03: "man borde kunna lita 100% på att
// exporterad katalog ser exakt likadan ut som på preview-ytan").
//
// 🔑 MÄTT: Chrome kan inte skriva en `box-shadow` MED oskärpa som vektor i en
// PDF. Den rastreras till en ogenomskinlig bitmapp per element, med sidans
// bakgrund inbakad och JPEG-komprimerad, och kanten mot den riktiga
// bakgrunden syns som en "kantig linje" (vanbruun-PDF:en: 12 extra bilder).
// En skugga UTAN oskärpa (blur 0, bara spread) ritas däremot som en fylld
// rektangel: vektor. Flera sådana lager med avtagande täckning ger nästan
// samma mjuka fall (jämfört i Chrome: blur-varianten 4 rasterbilder, den här
// 0), och eftersom samma sträng används på skärmen är de två alltid lika.
//
// vectorShadow(offsetY, blur, [r, g, b], alpha) → box-shadow-sträng.
export function vectorShadow(offsetY, blur, rgb, alpha, steps = 8) {
  if (!blur || blur <= 0 || !alpha) return `0 ${offsetY}px 0 0 rgba(${rgb.join(',')},${alpha})`;
  const layers = [];
  // Spread fördelad tätare nära kanten (där en gaussisk skugga är mörkast)
  // och glesare ut mot blurens ytterkant; täckningen delas lika.
  const per = alpha / steps;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const spread = Math.max(1, Math.round(blur * 0.5 * t * t + blur * 0.15 * t));
    const y = Math.round(offsetY * t);
    layers.push(`0 ${y}px 0 ${spread}px rgba(${rgb.join(',')},${(per * (1.25 - t * 0.5)).toFixed(4)})`);
  }
  return layers.join(', ');
}
