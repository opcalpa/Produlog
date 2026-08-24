// Downscale an already-encoded data URL to a max edge. Same maths as
// resizeImage() below, but takes a data URL instead of a File — the AI image
// analyser only ever has base64 in hand, never the original File.
//
// 🔑 VARFÖR 1568 OCH INTE MINDRE: MÄTT mot Anthropics count_tokens 2026-08-25 —
//   256px → 112 tokens · 800px → 853 · 1568px → 1533 · 3000px → 1533.
// Anthropic kapar SJÄLV vid 1568 px på långsidan. Att skicka 3000 px kostar
// alltså exakt lika mycket som 1568 — men tar uppladdningstid och äter av
// 8 MB-taket i validateImage. Att gå UNDER 1568 sparar ~680 tokens (≈0,007 kr)
// per bild och är därför frestande, men prompten säger uttryckligen "Look for
// text ON the product itself — labels, brand names, product names printed on
// bottles/packaging". Det är en läs-texten-uppgift där upplösning avgör, och
// målgruppen är premiumvarumärken där en felmatchad SKU är dyrare än
// tiotusendelen av en krona vi sparat. Kapa alltså till taket, inte under det.
// Faller tillbaka på originalet om bilden inte går att läsa — en oskarpare
// analys är bättre än ingen.
export function downscaleDataUrl(dataUrl, maxSize = 1568) {
  return new Promise((resolve) => {
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
      resolve(dataUrl);
      return;
    }
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      if (width <= maxSize && height <= maxSize) {
        resolve(dataUrl); // redan liten nog — koda inte om i onödan
        return;
      }
      if (width > height) {
        height = Math.round((height / width) * maxSize);
        width = maxSize;
      } else {
        width = Math.round((width / height) * maxSize);
        height = maxSize;
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.getContext('2d').drawImage(img, 0, 0, width, height);
      // JPEG för foton (mycket mindre), PNG bara om originalet var PNG —
      // en utklippt produktbild kan ha alfakanal som JPEG skulle svärta.
      const isPng = dataUrl.startsWith('data:image/png');
      resolve(isPng ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

// Downscale an uploaded image to a max edge and return a data URL.
// Shared by the Profile brand-logo upload and the Design ▸ Brand logo panel
// so both produce identically-sized data URLs into useProfileStore.brandLogo.
export function resizeImage(file, maxSize = 600) {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxSize || height > maxSize) {
        if (width > height) {
          height = Math.round((height / width) * maxSize);
          width = maxSize;
        } else {
          width = Math.round((width / height) * maxSize);
          height = maxSize;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      const isJpeg = file.type === 'image/jpeg';
      resolve(isJpeg ? canvas.toDataURL('image/jpeg', 0.8) : canvas.toDataURL('image/png'));
    };
    img.src = url;
  });
}
