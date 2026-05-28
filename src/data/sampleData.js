export const defaultHeaders = [
  { id: '1', name: 'Name', type: 'text' },
  { id: '2', name: 'Size', type: 'text' },
  { id: '3', name: 'Scent', type: 'text' },
  { id: '4', name: 'Price', type: 'text' },
  { id: '5', name: 'SKU', type: 'text' },
  { id: '6', name: 'Category', type: 'text' },
  { id: '7', name: 'Subcategory', type: 'text' },
  { id: '8', name: 'Description', type: 'text' },
  { id: '9', name: 'Ingredients', type: 'text' },
  { id: '10', name: 'Origin', type: 'text' },
];

let _id = 0;
const row = (cells) => ({ id: String(++_id), cells });

export const defaultRows = [
  // ───────────────────────────────── HANDS · Hand Wash ──
  row(['Green Pepper Hand Wash 250ml', '250ml', 'Green Pepper', '149', '166058', 'Hands', 'Hand Wash', 'A crisp, invigorating hand wash with a sharp green pepper note that leaves hands feeling fresh and clean.', 'Aloe Vera, Green Pepper Extract, Glycerin, Vitamin E', 'Sweden']),
  row(['Oyster Fresh Hand Wash 250ml', '250ml', 'Oyster Fresh', '149', '166059', 'Hands', 'Hand Wash', 'A unique mineral-rich hand wash inspired by Nordic coastal air. Gently cleanses while nourishing dry hands.', 'Sea Minerals, Algae Extract, Coconut Oil, Panthenol', 'Sweden']),
  row(['Bergamot & Sage Hand Wash 250ml', '250ml', 'Bergamot & Sage', '149', '166070', 'Hands', 'Hand Wash', 'An aromatic hand wash that elevates the everyday ritual. Herbaceous sage meets bright bergamot.', 'Bergamot Oil, Sage Leaf Extract, Glycerin, Provitamin B5', 'Italy']),
  row(['Wild Juniper Hand Wash 250ml', '250ml', 'Juniper', '149', '166080', 'Hands', 'Hand Wash', 'A bracing hand wash with crushed juniper berries and birch bark. Born from a walk through Swedish forests.', 'Juniper Berry Oil, Birch Sap, Glycerin, Allantoin', 'Sweden']),
  row(['Cloudberry Hand Wash 250ml', '250ml', 'Cloudberry', '159', '166081', 'Hands', 'Hand Wash', 'Enriched with rare Arctic cloudberry seed oil. A gentle daily wash that leaves hands velvety soft.', 'Cloudberry Seed Oil, Bilberry Extract, Glycerin, Vitamin C', 'Finland']),

  // ───────────────────────────────── HANDS · Hand Cream ──
  row(['Almond Milk Hand Cream 75ml', '75ml', 'Almond', '129', '166065', 'Hands', 'Hand Cream', 'A rich yet fast-absorbing hand cream for dry, overworked hands. Pocket-sized for on-the-go care.', 'Sweet Almond Oil, Beeswax, Ceramide Complex, Allantoin', 'France']),
  row(['Shea Butter Repair Cream 50ml', '50ml', 'Unscented', '199', '166071', 'Hands', 'Hand Cream', 'A concentrated repair cream for extremely dry or cracked skin. Fragrance-free and dermatologically tested.', 'Shea Butter, Ceramide NP, Panthenol, Calendula Extract', 'France']),
  row(['Nordic Birch Hand Cream 75ml', '75ml', 'Birch', '139', '166082', 'Hands', 'Hand Cream', 'A lightweight Nordic formula with birch sap and meadowsweet. Absorbs in seconds, protects for hours.', 'Birch Sap, Meadowsweet Extract, Oat Lipid, Hyaluronic Acid', 'Sweden']),
  row(['Sea Buckthorn Hand Cream 75ml', '75ml', 'Sea Buckthorn', '149', '166083', 'Hands', 'Hand Cream', 'Packed with omega-rich sea buckthorn from the Baltic coast. Visibly repairs dry, weather-worn hands.', 'Sea Buckthorn Oil, Beeswax, Rosehip Seed Oil, Vitamin E', 'Sweden']),
  row(['Rose & Sandalwood Hand Cream 75ml', '75ml', 'Rose & Sandalwood', '159', '166084', 'Hands', 'Hand Cream', 'A perfumery-grade hand cream with damask rose and Indian sandalwood. An everyday luxury.', 'Rose Hip Oil, Sandalwood Extract, Murumuru Butter, Squalane', 'France']),

  // ───────────────────────────────── BODY · Body Lotion ──
  row(['Lavender Dreams Body Lotion 300ml', '300ml', 'Lavender', '249', '166060', 'Body', 'Body Lotion', 'Drift into calm with this silky body lotion. Slow-absorbed formula keeps skin hydrated for up to 24 hours.', 'Lavender Oil, Shea Butter, Jojoba Oil, Vitamin B5', 'France']),
  row(['White Tea Body Lotion 300ml', '300ml', 'White Tea', '249', '166085', 'Body', 'Body Lotion', 'A featherlight lotion with antioxidant-rich white tea. Hydrates without residue — perfect under linen.', 'White Tea Extract, Squalane, Hyaluronic Acid, Oat Lipid', 'Sweden']),
  row(['Midnight Fig Body Lotion 300ml', '300ml', 'Fig', '269', '166086', 'Body', 'Body Lotion', 'A slow-release moisture lotion with sun-dried fig and a whisper of cedarwood. For evening rituals.', 'Fig Extract, Cedarwood Oil, Shea Butter, Niacinamide', 'Italy']),
  row(['Oat & Honey Body Lotion 300ml', '300ml', 'Honey', '229', '166087', 'Body', 'Body Lotion', 'An ultra-gentle lotion for sensitive skin. Colloidal oatmeal soothes while honey locks in moisture.', 'Colloidal Oatmeal, Swedish Honey, Ceramide NP, Allantoin', 'Sweden']),
  row(['Arctic Moss Body Lotion 300ml', '300ml', 'Moss', '279', '166088', 'Body', 'Body Lotion', 'Formulated with resilient Arctic moss extract. Builds a moisture barrier that lasts through Nordic winters.', 'Arctic Moss Extract, Chia Seed Oil, Panthenol, Zinc PCA', 'Sweden']),

  // ───────────────────────────────── BODY · Shower Gel ──
  row(['Eucalyptus Shower Gel 500ml', '500ml', 'Eucalyptus', '199', '166066', 'Body', 'Shower Gel', 'Transform your shower into a Nordic spa. Aromatic eucalyptus clears the mind while the gel gently cleanses.', 'Eucalyptus Globulus Oil, Peppermint Leaf, Aloe Vera, Glycerin', 'Sweden']),
  row(['Pine & Cedarwood Shower Gel 500ml', '500ml', 'Pine & Cedar', '199', '166089', 'Body', 'Shower Gel', 'A grounding gel that captures the scent of a coniferous forest after rain. Sulphate-free and pH-balanced.', 'Scots Pine Oil, Cedarwood Oil, Aloe Vera, Glycerin', 'Sweden']),
  row(['Grapefruit Morning Shower Gel 500ml', '500ml', 'Grapefruit', '189', '166090', 'Body', 'Shower Gel', 'A bright, zesty gel designed for morning showers. The citrus burst helps you start the day energised.', 'Pink Grapefruit Oil, Guarana Extract, Glycerin, Vitamin C', 'Sweden']),
  row(['Birch Water Shower Gel 500ml', '500ml', 'Birch Water', '209', '166091', 'Body', 'Shower Gel', 'Made with fresh Swedish birch water collected each spring. Purifies and softens skin in equal measure.', 'Birch Water, Silver Birch Extract, Betaine, Panthenol', 'Sweden']),
  row(['Seaweed & Salt Shower Gel 500ml', '500ml', 'Sea Salt', '209', '166092', 'Body', 'Shower Gel', 'A mineral-rich gel with hand-harvested Nordic seaweed. Lightly exfoliating with fine sea salt crystals.', 'Fucus Vesiculosus, Sea Salt, Magnesium, Glycerin', 'Sweden']),

  // ───────────────────────────────── BODY · Body Scrub ──
  row(['Honey & Oat Body Scrub 200ml', '200ml', 'Honey & Oat', '219', '166064', 'Body', 'Body Scrub', 'A nurturing scrub that buffs away dullness with finely milled oat particles. Leaves skin impossibly soft.', 'Swedish Honey, Colloidal Oatmeal, Apricot Kernel Oil, Vitamin C', 'Sweden']),
  row(['Coffee & Cardamom Body Scrub 200ml', '200ml', 'Coffee', '229', '166093', 'Body', 'Body Scrub', 'Ground Arabica coffee beans with a hint of cardamom. Stimulates circulation and smooths rough skin.', 'Arabica Coffee, Cardamom Oil, Coconut Oil, Cane Sugar', 'Sweden']),
  row(['Pink Clay Body Scrub 200ml', '200ml', 'Rose', '239', '166094', 'Body', 'Body Scrub', 'A gentle dual-action scrub. French pink clay detoxifies while fine pumice polishes. For radiant all-over skin.', 'French Pink Clay, Pumice Powder, Rose Hip Oil, Jojoba Beads', 'France']),
  row(['Charcoal & Mint Body Scrub 200ml', '200ml', 'Mint', '219', '166095', 'Body', 'Body Scrub', 'A deep-cleansing scrub that draws out impurities. Peppermint gives a cooling tingle on contact.', 'Activated Charcoal, Peppermint Oil, Pumice, Dead Sea Salt', 'Sweden']),
  row(['Lingonberry Enzyme Scrub 200ml', '200ml', 'Lingonberry', '249', '166096', 'Body', 'Body Scrub', 'A Scandinavian favourite — natural fruit enzymes dissolve dead skin without harsh scrubbing. Radiance in a jar.', 'Lingonberry Enzymes, AHA Complex, Cranberry Seed Oil, Allantoin', 'Sweden']),

  // ───────────────────────────────── BODY · Body Butter ──
  row(['Coconut Paradise Body Butter 200ml', '200ml', 'Coconut', '279', '166067', 'Body', 'Body Butter', 'An ultra-rich body butter that melts into skin on contact. Perfect for winter-dry Scandinavian skin.', 'Virgin Coconut Oil, Shea Butter, Cocoa Butter, Squalane', 'Sweden']),
  row(['Mango & Lime Body Butter 200ml', '200ml', 'Mango & Lime', '269', '166097', 'Body', 'Body Butter', 'A tropical-inspired whipped butter with mango seed oil and cold-pressed lime. Summer in a jar.', 'Mango Seed Butter, Lime Oil, Cupuaçu Butter, Vitamin E', 'Sweden']),
  row(['Shea Blossom Body Butter 200ml', '200ml', 'Shea Blossom', '289', '166098', 'Body', 'Body Butter', 'Triple-whipped with raw shea from women\'s cooperatives in Ghana. Rich, ethical, and deeply nourishing.', 'Raw Shea Butter, Baobab Oil, Marula Oil, Cocoa Butter', 'Sweden']),
  row(['Winter Pine Body Butter 200ml', '200ml', 'Pine', '279', '166099', 'Body', 'Body Butter', 'A seasonal favourite. Dense and protective — formulated for sub-zero Scandinavian winters.', 'Pine Resin Extract, Beeswax, Shea Butter, Oat Lipid, Vitamin E', 'Sweden']),
  row(['Nordic Blueberry Body Butter 200ml', '200ml', 'Blueberry', '289', '166100', 'Body', 'Body Butter', 'Wild Nordic blueberries are among the world\'s richest antioxidant sources. This butter harnesses them.', 'Wild Blueberry Extract, Shea Butter, Grape Seed Oil, Resveratrol', 'Finland']),

  // ───────────────────────────────── BODY · Bar Soap ──
  row(['Tea Tree Purifying Soap 100g', '100g', 'Tea Tree', '89', '166068', 'Body', 'Bar Soap', 'A cold-pressed bar soap with natural antibacterial properties. Ideal for blemish-prone or oily skin.', 'Tea Tree Oil, Activated Charcoal, Kaolin Clay, Olive Oil', 'Sweden']),
  row(['Oat Milk Gentle Soap 100g', '100g', 'Unscented', '79', '166101', 'Body', 'Bar Soap', 'The gentlest soap we make. Colloidal oat milk creates a creamy lather safe for even eczema-prone skin.', 'Colloidal Oat Milk, Shea Butter, Olive Oil, Glycerin', 'Sweden']),
  row(['Tar & Birch Soap 100g', '100g', 'Birch Tar', '99', '166102', 'Body', 'Bar Soap', 'A traditional Nordic recipe. Birch tar soap has been used for centuries for its soothing, antiseptic qualities.', 'Birch Tar, Pine Tar, Olive Oil, Coconut Oil, Lye', 'Sweden']),
  row(['Lavender Marseille Soap 100g', '100g', 'Lavender', '99', '166103', 'Body', 'Bar Soap', 'Crafted in Provence using traditional Marseille methods. 72% olive oil, slow-cured for 28 days.', 'Olive Oil, Coconut Oil, Lavender Essential Oil, Lye', 'France']),
  row(['Rosemary & Nettle Soap 100g', '100g', 'Rosemary', '89', '166104', 'Body', 'Bar Soap', 'Foraged Nordic nettles meet Mediterranean rosemary. An invigorating bar for morning showers.', 'Nettle Extract, Rosemary Oil, Olive Oil, Shea Butter', 'Sweden']),

  // ───────────────────────────────── BODY · Body Mist ──
  row(['Vanilla Bean Body Mist 150ml', '150ml', 'Vanilla', '169', '166069', 'Body', 'Body Mist', 'A light, alcohol-free body mist with warm vanilla and a hint of tonka bean. Subtle enough for everyday wear.', 'Vanilla Planifolia Extract, Tonka Bean, Witch Hazel, Aloe Vera', 'France']),
  row(['Nordic Lily Body Mist 150ml', '150ml', 'Lily', '179', '166105', 'Body', 'Body Mist', 'A delicate floral mist inspired by lily of the valley in Scandinavian meadows. Fresh yet lasting.', 'Lily of the Valley Accord, Witch Hazel, Green Tea Extract, Glycerin', 'Sweden']),
  row(['Cucumber & Mint Body Mist 150ml', '150ml', 'Cucumber & Mint', '159', '166106', 'Body', 'Body Mist', 'Cool, crisp, and effortless. A refreshing mist for hot summer days or post-workout cool-down.', 'Cucumber Water, Peppermint Hydrosol, Aloe Vera, Witch Hazel', 'Sweden']),
  row(['Black Currant Body Mist 150ml', '150ml', 'Black Currant', '179', '166107', 'Body', 'Body Mist', 'A Swedish garden classic. Tart blackcurrant buds give this mist a distinctive, sophisticated edge.', 'Blackcurrant Bud Absolute, Cassis Extract, Witch Hazel, Glycerin', 'Sweden']),
  row(['Peony & Rhubarb Body Mist 150ml', '150ml', 'Peony & Rhubarb', '189', '166108', 'Body', 'Body Mist', 'A playful pairing of soft peony and tangy rhubarb. A bestseller among our Scandinavian customers.', 'Peony Extract, Rhubarb Accord, Rose Water, Witch Hazel', 'Sweden']),

  // ───────────────────────────────── HAIR · Shampoo ──
  row(['Citrus Burst Shampoo 400ml', '400ml', 'Citrus', '179', '166061', 'Hair', 'Shampoo', 'Wake up your morning routine with this energising citrus shampoo. Sulphate-free formula for all hair types.', 'Lemon Peel Oil, Orange Extract, Biotin, Wheat Protein', 'Sweden']),
  row(['Nettle & Zinc Shampoo 400ml', '400ml', 'Herbal', '189', '166109', 'Hair', 'Shampoo', 'A targeted formula for oily roots and flaky scalps. Nordic nettle and zinc restore balance without stripping.', 'Stinging Nettle Extract, Zinc Pyrithione, Salicylic Acid, Panthenol', 'Sweden']),
  row(['Argan Repair Shampoo 400ml', '400ml', 'Argan', '219', '166110', 'Hair', 'Shampoo', 'Intensive repair for colour-treated or heat-damaged hair. Cold-pressed Moroccan argan rebuilds from within.', 'Argan Oil, Keratin Complex, Silk Amino Acids, Vitamin E', 'Sweden']),
  row(['Birch Sap Volume Shampoo 400ml', '400ml', 'Birch', '189', '166111', 'Hair', 'Shampoo', 'Lightweight yet effective. Birch sap adds body to fine, flat Nordic hair without silicone build-up.', 'Birch Sap, Rice Protein, Biotin, Guar Hydroxypropyltrimonium', 'Sweden']),
  row(['Oat Protein Shampoo 400ml', '400ml', 'Oat', '179', '166112', 'Hair', 'Shampoo', 'Our gentlest shampoo. Hydrolysed oat protein strengthens each strand while keeping the scalp calm.', 'Hydrolysed Oat Protein, Aloe Vera, Panthenol, Chamomile Extract', 'Sweden']),

  // ───────────────────────────────── HAIR · Conditioner ──
  row(['Rose Petal Conditioner 400ml', '400ml', 'Rose', '189', '166062', 'Hair', 'Conditioner', 'A luxurious conditioner infused with damask rose. Deeply nourishes and detangles without weighing hair down.', 'Damask Rose Water, Argan Oil, Keratin, Silk Protein', 'France']),
  row(['Honey Glaze Conditioner 400ml', '400ml', 'Honey', '199', '166113', 'Hair', 'Conditioner', 'Swedish forest honey seals the cuticle for mirror-like shine. A leave-on or rinse-out dual-use formula.', 'Swedish Honey, Babassu Oil, Hydrolysed Silk, Provitamin B5', 'Sweden']),
  row(['Arctic Berry Conditioner 400ml', '400ml', 'Berry', '209', '166114', 'Hair', 'Conditioner', 'Antioxidant-rich Arctic berries protect colour-treated hair from fading. Keeps vibrancy wash after wash.', 'Lingonberry Oil, Cloudberry Extract, Quinoa Protein, Vitamin C', 'Finland']),
  row(['Coconut Milk Conditioner 400ml', '400ml', 'Coconut', '189', '166115', 'Hair', 'Conditioner', 'Deeply hydrating for thick or curly hair. Coconut milk smooths frizz and defines natural texture.', 'Coconut Milk, Murumuru Butter, Babassu Oil, Silk Amino Acids', 'Sweden']),
  row(['Mint Scalp Conditioner 400ml', '400ml', 'Peppermint', '189', '166116', 'Hair', 'Conditioner', 'A cooling conditioner that soothes dry, itchy scalps. Lightweight formula won\'t weigh fine hair down.', 'Peppermint Oil, Tea Tree Oil, Panthenol, Zinc PCA', 'Sweden']),

  // ───────────────────────────────── FACE · Face Wash ──
  row(['Ocean Breeze Face Wash 150ml', '150ml', 'Ocean Breeze', '159', '166063', 'Face', 'Face Wash', 'A gentle daily face wash with Nordic sea botanicals. Removes impurities without stripping natural moisture.', 'Sea Kelp, Hyaluronic Acid, Chamomile Extract, Zinc PCA', 'Sweden']),
  row(['Rosewater Cleansing Gel 150ml', '150ml', 'Rose', '169', '166117', 'Face', 'Face Wash', 'A pH-balanced gel cleanser with organic rosewater. Melts away makeup and sunscreen without tugging.', 'Damask Rose Water, Glycerin, Coco-Glucoside, Allantoin', 'France']),
  row(['Green Clay Purifying Wash 150ml', '150ml', 'Herbal', '179', '166118', 'Face', 'Face Wash', 'French green clay meets Nordic botanicals. A deep-cleaning wash for oily and combination skin types.', 'French Green Clay, Willow Bark, Niacinamide, Tea Tree Oil', 'Sweden']),
  row(['Oat Milk Gentle Face Wash 150ml', '150ml', 'Unscented', '159', '166119', 'Face', 'Face Wash', 'So gentle it can be used on newborn skin. Colloidal oat soothes redness and strengthens the skin barrier.', 'Colloidal Oatmeal, Ceramide NP, Panthenol, Allantoin', 'Sweden']),
  row(['Vitamin C Brightening Wash 150ml', '150ml', 'Citrus', '189', '166120', 'Face', 'Face Wash', 'A glow-boosting wash with stabilised vitamin C and Nordic cloudberry. Fades dark spots over time.', 'Ascorbyl Glucoside, Cloudberry Extract, Niacinamide, Glycerin', 'Sweden']),

  // ───────────────────────────────── FACE · Face Mask ──
  row(['Charcoal Detox Face Mask 100ml', '100ml', 'Charcoal & Mint', '249', '166072', 'Face', 'Face Mask', 'A deep-cleansing clay mask that draws out toxins and tightens pores. Use weekly for visibly clearer skin.', 'Activated Charcoal, Bentonite Clay, Peppermint Oil, Niacinamide', 'Sweden']),
  row(['Nordic Berry Glow Mask 100ml', '100ml', 'Berry', '269', '166121', 'Face', 'Face Mask', 'A radiance-boosting mask packed with wild Arctic berries. AHAs gently resurface for an instant glow.', 'Lingonberry AHA, Blueberry Extract, Hyaluronic Acid, Vitamin C', 'Finland']),
  row(['Honey & Propolis Repair Mask 100ml', '100ml', 'Honey', '259', '166122', 'Face', 'Face Mask', 'An SOS mask for stressed, dehydrated skin. Raw honey and propolis rebuild the moisture barrier overnight.', 'Raw Honey, Propolis Extract, Royal Jelly, Ceramide NP', 'Sweden']),
  row(['Kaolin & Lavender Calm Mask 100ml', '100ml', 'Lavender', '239', '166123', 'Face', 'Face Mask', 'A soothing pink clay mask for sensitive or redness-prone skin. Calms and mattifies in just 10 minutes.', 'Kaolin Clay, Lavender Oil, Chamomile Extract, Bisabolol', 'France']),
  row(['Sea Algae Hydration Mask 100ml', '100ml', 'Marine', '279', '166124', 'Face', 'Face Mask', 'Marine-grade hydration. Algae and seaweed extracts plump the skin with deep-sea minerals and moisture.', 'Spirulina, Chlorella, Sea Algae Extract, Hyaluronic Acid', 'Sweden']),
];

/**
 * Category descriptions for group headers in catalog.
 * Keyed by `${columnName}::${value}` — e.g. 'Category::Hands', 'Subcategory::Hand Wash'.
 */
export const defaultCategoryDescriptions = {
  'Category::Hands': 'Nourishing formulas designed to cleanse, protect, and repair — from daily washes to intensive creams.',
  'Category::Body': 'Full-body care crafted with Nordic botanicals. Cleanse, exfoliate, moisturise, and mist.',
  'Category::Hair': 'Sulphate-free, salon-grade formulas for every hair type — from volumising shampoos to deep-repair conditioners.',
  'Category::Face': 'Targeted skincare built on Scandinavian simplicity. Gentle actives, visible results, no unnecessary steps.',
  'Subcategory::Hand Wash': 'Everyday hand hygiene elevated with plant-based formulas and essential oil fragrances.',
  'Subcategory::Hand Cream': 'Fast-absorbing, deeply nourishing creams that repair and protect overworked hands.',
  'Subcategory::Body Lotion': 'Lightweight to rich hydration for every season. All formulas absorb without residue.',
  'Subcategory::Shower Gel': 'Aromatic, pH-balanced gels that cleanse without stripping the skin\'s natural barrier.',
  'Subcategory::Body Scrub': 'Physical and enzymatic exfoliants that reveal smoother, brighter skin in one use.',
  'Subcategory::Body Butter': 'Ultra-rich, whipped textures for intensive moisture. Best applied to damp skin.',
  'Subcategory::Bar Soap': 'Cold-pressed and slow-cured bars made with traditional Nordic soap-making methods.',
  'Subcategory::Body Mist': 'Alcohol-free, skin-friendly fragrances for a subtle all-day scent layer.',
  'Subcategory::Shampoo': 'Sulphate-free, colour-safe formulas that cleanse the scalp and strengthen each strand.',
  'Subcategory::Conditioner': 'Nourishing formulas that detangle, smooth, and protect from root to tip.',
  'Subcategory::Face Wash': 'Gentle daily cleansers that remove impurities while respecting the skin barrier.',
  'Subcategory::Face Mask': 'Weekly treatment masks — from deep-cleansing clays to hydrating overnight formulas.',
};

/**
 * Category images — Unsplash URLs keyed by category name.
 */
export const defaultCategoryImages = {
  'Category::Hands': 'https://images.unsplash.com/photo-1585751119414-ef2636f8aede?w=400&h=400&fit=crop',
  'Category::Body': 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?w=400&h=400&fit=crop',
  'Category::Hair': 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=400&h=400&fit=crop',
  'Category::Face': 'https://images.unsplash.com/photo-1596755389378-c31d21fd1273?w=400&h=400&fit=crop',
  'Subcategory::Hand Wash': 'https://images.unsplash.com/photo-1584305574647-0cc949a2bb9e?w=400&h=400&fit=crop',
  'Subcategory::Hand Cream': 'https://images.unsplash.com/photo-1611080626919-7cf5a9dbab5b?w=400&h=400&fit=crop',
  'Subcategory::Body Lotion': 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?w=400&h=400&fit=crop',
  'Subcategory::Shower Gel': 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=400&h=400&fit=crop',
  'Subcategory::Body Scrub': 'https://images.unsplash.com/photo-1600428877878-1a0ff561a6b7?w=400&h=400&fit=crop',
  'Subcategory::Body Butter': 'https://images.unsplash.com/photo-1601049676869-702ea24cfd58?w=400&h=400&fit=crop',
  'Subcategory::Bar Soap': 'https://images.unsplash.com/photo-1600857544200-b2f666a9a2ec?w=400&h=400&fit=crop',
  'Subcategory::Body Mist': 'https://images.unsplash.com/photo-1594035900144-17fc76f24c3b?w=400&h=400&fit=crop',
  'Subcategory::Shampoo': 'https://images.unsplash.com/photo-1535585209827-a15fcdbc4c2d?w=400&h=400&fit=crop',
  'Subcategory::Conditioner': 'https://images.unsplash.com/photo-1527799820374-dcf8d9d4a388?w=400&h=400&fit=crop',
  'Subcategory::Face Wash': 'https://images.unsplash.com/photo-1556228578-0d85b1a4d571?w=400&h=400&fit=crop',
  'Subcategory::Face Mask': 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=400&h=400&fit=crop',
};
