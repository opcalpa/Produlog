/**
 * Unsplash API utility for searching royalty-free stock images.
 * Requires VITE_UNSPLASH_ACCESS_KEY in .env.local
 */

const BASE_URL = 'https://api.unsplash.com';

function getAccessKey() {
  return import.meta.env.VITE_UNSPLASH_ACCESS_KEY || '';
}

export function isUnsplashConfigured() {
  return Boolean(getAccessKey());
}

/**
 * Search photos on Unsplash.
 * @param {string} query - Search terms
 * @param {object} options
 * @param {number} options.page - Page number (default 1)
 * @param {number} options.perPage - Results per page (default 20, max 30)
 * @param {string} options.orientation - landscape, portrait, squarish
 * @param {string} options.color - black_and_white, black, white, yellow, orange, red, purple, magenta, green, teal, blue
 * @returns {Promise<{results: Array, total: number, totalPages: number}>}
 */
export async function searchPhotos(query, { page = 1, perPage = 20, orientation, color } = {}) {
  const key = getAccessKey();
  if (!key) throw new Error('Unsplash API key not configured');

  const params = new URLSearchParams({
    query,
    page: String(page),
    per_page: String(perPage),
    content_filter: 'high',
  });
  if (orientation) params.set('orientation', orientation);
  if (color) params.set('color', color);

  const res = await fetch(`${BASE_URL}/search/photos?${params}`, {
    headers: { Authorization: `Client-ID ${key}` },
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Unsplash API error ${res.status}: ${text}`);
  }

  const data = await res.json();
  return {
    results: data.results.map(mapPhoto),
    total: data.total,
    totalPages: data.total_pages,
  };
}

/**
 * Trigger download tracking (required by Unsplash API guidelines).
 */
export async function trackDownload(downloadLocation) {
  const key = getAccessKey();
  if (!key || !downloadLocation) return;
  try {
    await fetch(`${downloadLocation}?client_id=${key}`);
  } catch {
    // Non-critical — don't block the user
  }
}

/**
 * Map raw Unsplash photo object to a simplified structure.
 */
function mapPhoto(photo) {
  return {
    id: photo.id,
    description: photo.description || photo.alt_description || '',
    color: photo.color,
    width: photo.width,
    height: photo.height,
    urls: {
      thumb: photo.urls.thumb,     // 200px
      small: photo.urls.small,     // 400px
      regular: photo.urls.regular, // 1080px
      full: photo.urls.full,
    },
    user: {
      name: photo.user.name,
      username: photo.user.username,
      link: photo.user.links?.html || `https://unsplash.com/@${photo.user.username}`,
    },
    downloadLocation: photo.links?.download_location || '',
    unsplashLink: photo.links?.html || `https://unsplash.com/photos/${photo.id}`,
  };
}
