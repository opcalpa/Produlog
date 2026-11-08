// A link as a QR code (kort custom-try-link-qr): made in the browser, no service,
// the library is loaded only when a code is shown.

/** url → an SVG data URL of its QR code (error correction M, 2-module quiet zone). */
export async function qrDataUrl(url, { cell = 8 } = {}) {
  const mod = await import('qrcode-generator');
  const qrcode = mod.default || mod;
  const qr = qrcode(0, 'M');
  qr.addData(String(url));
  qr.make();
  const svg = qr.createSvgTag({ cellSize: cell, margin: cell * 2, scalable: true });
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
