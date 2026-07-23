// Client-side downscale of an uploaded image file → data URL.
// (Lived in EditorToolbar.jsx until 2026-07-23; extracted when the dead
// free-form editor UI was removed so the live importers keep one source.)
export function resizeImage(file, maxSize = 1200) {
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
      const dataUrl = isJpeg
        ? canvas.toDataURL('image/jpeg', 0.8)
        : canvas.toDataURL('image/png');
      resolve({ dataUrl, width, height });
    };
    img.src = url;
  });
}
