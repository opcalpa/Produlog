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
