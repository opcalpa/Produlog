// Catalog Assets — categorization for the in-Design assets panel.
//
// Categories are stored as strings in image.tags.tags[] so an asset can
// belong to more than one (e.g. ['mood', 'pixabay'] or ['logo', 'brand']).
// The panel uses these as chip filters and as auto-defaults at add time.

export const ASSET_CATEGORIES = [
  { key: 'mood',    label: 'Mood',     hint: 'Photography for backgrounds and atmosphere' },
  { key: 'logo',    label: 'Logos',    hint: 'Brand marks, monograms, icons' },
  { key: 'banner',  label: 'Banners',  hint: 'Headers, dividers, ribbons' },
  { key: 'texture', label: 'Textures', hint: 'Patterns, surfaces, overlays' },
  { key: 'frame',   label: 'Frames',   hint: 'Decorative borders and corner ornaments' },
];

// Pixabay's image_type hints which category an asset most often belongs
// to. Used as the default selection in PixabaySearchModal so the user
// rarely needs to change it manually.
export function defaultCategoryForPixabayType(imageType) {
  if (imageType === 'vector') return 'logo';
  if (imageType === 'illustration') return 'frame';
  return 'mood'; // photo / all
}

// Read the primary category off an image. An image with multiple
// categories returns the first one in ASSET_CATEGORIES order, so the
// panel groups consistently.
export function primaryCategory(image) {
  const tags = image?.tags?.tags || [];
  for (const c of ASSET_CATEGORIES) {
    if (tags.includes(c.key)) return c.key;
  }
  return null;
}
