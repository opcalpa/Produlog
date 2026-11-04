// urlList.js — EN regel för hur en cell med flera bildadresser delas.
//
// En bildcell bär ofta en lista ("a.jpg, b.jpg"). Den delades vid VARJE
// komma, men adresser kan själva bära komman: Cloudflares bildproxy
// (`/cdn-cgi/image/format=auto,width=800/x.jpg`) och data-URI:er
// (`data:image/png;base64,…`). Mätt 2026-11-04: två av byredos bilder blev
// `https://www.byredo.com/cdn-cgi/image/format=auto`, en trasig ruta i
// katalogen. Nu delas listan bara vid mellanslag, eller vid ett komma som
// följs av en NY adress.

const SPLIT_RE = /\s*,\s*(?=(?:https?:\/\/|data:image\/))|\s+/i;

/** Alla adresser i en cell, i ordning. `allowData` släpper igenom data:image. */
export function splitUrlList(value, { allowData = false } = {}) {
  if (typeof value !== 'string' || !value.trim()) return [];
  const ok = allowData ? /^(https?:\/\/|data:image\/)/i : /^https?:\/\//i;
  return value.trim().split(SPLIT_RE).map((s) => s.trim().replace(/,+$/, '')).filter((s) => ok.test(s));
}
