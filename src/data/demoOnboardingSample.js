// demoOnboardingSample.js — canned sample for the /demo/onboarding shortcut.
//
// The onboarding "generate from a spreadsheet" flow (Fas 4a verifying image
// dialog + Fas 4b style presets) is 0-credit and deterministic, but it lives
// behind login because OnboardingWizard only renders in the signed-in shell.
// The demo route mounts the same wizard with a "try sample data" button that
// injects THIS set, so the flow is testable without an account (cowork-loop-
// auth-wall). No AI is involved — this is pure sample data.
//
// The image manifest deliberately mixes filenames that DO carry the product's
// SKU (auto-linked) with a few that DON'T (a lifestyle shot, a camera-numbered
// file) — so the Fas 4a verifying dialog actually triggers (unmatched images +
// SKU products present).

// Small SVG placeholder as a data URI — a tinted card with a label. Enough for
// the library + the SKU/name matching logic; the pixels don't matter.
function placeholder(label, hue) {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500">` +
    `<rect width="400" height="500" fill="hsl(${hue},32%,88%)"/>` +
    `<rect x="0" y="440" width="400" height="60" fill="hsl(${hue},30%,72%)"/>` +
    `<text x="200" y="250" font-family="Georgia,serif" font-size="26" fill="hsl(${hue},40%,30%)" text-anchor="middle">${label}</text>` +
    `</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

// 8 products (a slice of the sample apothecary line), each with a real SKU.
const PRODUCTS = [
  { name: 'Green Pepper Hand Wash 250ml', size: '250ml', scent: 'Green Pepper', price: '149', sku: '166058', cat: 'Hands', sub: 'Hand Wash', desc: 'A crisp, invigorating hand wash with a sharp green pepper note.' },
  { name: 'Oyster Fresh Hand Wash 250ml', size: '250ml', scent: 'Oyster Fresh', price: '149', sku: '166059', cat: 'Hands', sub: 'Hand Wash', desc: 'A mineral-rich hand wash inspired by Nordic coastal air.' },
  { name: 'Bergamot & Sage Hand Wash 250ml', size: '250ml', scent: 'Bergamot & Sage', price: '149', sku: '166070', cat: 'Hands', sub: 'Hand Wash', desc: 'Herbaceous sage meets bright bergamot in an everyday ritual.' },
  { name: 'Almond Milk Hand Cream 75ml', size: '75ml', scent: 'Almond', price: '129', sku: '166065', cat: 'Hands', sub: 'Hand Cream', desc: 'A rich yet fast-absorbing hand cream for dry, overworked hands.' },
  { name: 'Nordic Birch Hand Cream 75ml', size: '75ml', scent: 'Birch', price: '139', sku: '166082', cat: 'Hands', sub: 'Hand Cream', desc: 'A lightweight Nordic formula with birch sap and meadowsweet.' },
  { name: 'Lavender Dreams Body Lotion 300ml', size: '300ml', scent: 'Lavender', price: '249', sku: '166060', cat: 'Body', sub: 'Body Lotion', desc: 'A silky body lotion that keeps skin hydrated up to 24 hours.' },
  { name: 'White Tea Body Lotion 300ml', size: '300ml', scent: 'White Tea', price: '249', sku: '166085', cat: 'Body', sub: 'Body Lotion', desc: 'A featherlight lotion with antioxidant-rich white tea.' },
  { name: 'Eucalyptus Shower Gel 500ml', size: '500ml', scent: 'Eucalyptus', price: '199', sku: '166066', cat: 'Body', sub: 'Shower Gel', desc: 'Aromatic eucalyptus clears the mind while the gel cleanses.' },
];

const csvEscape = (v) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export function buildDemoOnboardingCsv() {
  const header = ['Name', 'Size', 'Scent', 'Price', 'SKU', 'Category', 'Subcategory', 'Description'];
  const lines = [header.join(',')];
  for (const p of PRODUCTS) {
    lines.push([p.name, p.size, p.scent, p.price, p.sku, p.cat, p.sub, p.desc].map(csvEscape).join(','));
  }
  return lines.join('\n');
}

// Image manifest: 5 filenames carry the SKU (auto-link), 3 don't (a lifestyle
// shot + two camera-numbered files) → the Fas 4a verifying dialog triggers.
export function buildDemoOnboardingImages() {
  const images = [];
  // Matched-by-SKU (first 5 products)
  PRODUCTS.slice(0, 5).forEach((p, i) => {
    images.push({ name: `${p.sku}_${p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.svg`, dataUrl: placeholder(p.scent, i * 43) });
  });
  // Unmatched (no SKU in filename) — force the verifying step
  images.push({ name: 'lifestyle-bathroom-shelf.svg', dataUrl: placeholder('Lifestyle', 200) });
  images.push({ name: 'IMG_4821.svg', dataUrl: placeholder('Almond', 30) });
  images.push({ name: 'studio-lavender-flatlay.svg', dataUrl: placeholder('Lavender', 270) });
  return { images };
}

export function getDemoOnboardingSample() {
  const csv = buildDemoOnboardingCsv();
  return {
    csv,
    csvMeta: { name: 'exempel-produkter.csv', rows: PRODUCTS.length, cols: 8 },
    manifest: buildDemoOnboardingImages(),
  };
}
