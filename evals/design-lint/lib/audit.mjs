// The in-page design audit. This function is serialized by Playwright and run
// INSIDE the rendered catalog page (page.evaluate(auditInPage, thresholds)), so
// it must be fully self-contained — no imports, no outer-scope references. It
// reads only the rendered DOM + the data-role/data-page contract that
// DocumentPreview/PreviewCards emit, and returns plain JSON.
//
// It scores objective polish proxies, not taste:
//   - WCAG contrast on every text node vs its resolved background
//   - text overflow / silent truncation on overflow:hidden pages
//   - an orphaned single product card on the last data page
//   - product-image source aspect-ratio spread (heavy-crop risk)
//   - oversized pages (a single row taller than the page box)
//   - UNIDENTIFIED OBJECTS: rendered text/rules that carry no precise
//     data-element-id + data-role, i.e. things the user cannot select and
//     restyle (the "template objects must behave as if the user placed them"
//     contract — see the 2026-08-23 card-eyebrow / card-rule regression)
//
// The WCAG luminance formula is the same one src/utils/contrast.js uses.

export function auditInPage(thresholds) {
  const T = thresholds;

  // — colour helpers (operate on computed rgb()/rgba() strings) —
  function parseColor(str) {
    if (!str) return null;
    const m = str.match(/rgba?\(([^)]+)\)/i);
    if (!m) return null;
    const parts = m[1].split(',').map((s) => parseFloat(s.trim()));
    const [r, g, b] = parts;
    const a = parts.length >= 4 ? parts[3] : 1;
    if ([r, g, b].some((v) => Number.isNaN(v))) return null;
    return { r, g, b, a };
  }
  function relLuminance({ r, g, b }) {
    const chan = (c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * chan(r) + 0.7152 * chan(g) + 0.0722 * chan(b);
  }
  function contrastRatio(fg, bg) {
    const l1 = relLuminance(fg);
    const l2 = relLuminance(bg);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }

  // Resolve the effective background behind a text element to the first
  // fully-opaque background colour. If a photo/gradient/<img> layer sits behind
  // the text before any opaque colour, the pair is "unjudgeable" — we can't
  // reliably score contrast over an image (matches ensureReadable's "non-hex bg
  // → skip the guard" behaviour), and cover/season titles legitimately sit over
  // scrimmed hero photos.
  //
  // Primary method: read the real paint stack via elementsFromPoint at the
  // text's centre — this catches sibling/absolutely-positioned image layers that
  // a DOM ancestor-walk misses (the exact cover/season false-positive case). It
  // needs the point inside the viewport, so the lint context uses a tall viewport
  // to fit every page; out-of-view pages fall back to the ancestor walk.
  function isImageLayer(node, cs) {
    const tag = node.tagName;
    if (tag === 'IMG' || tag === 'CANVAS' || tag === 'VIDEO' || tag === 'svg') return true;
    return !!(cs.backgroundImage && cs.backgroundImage !== 'none');
  }
  function ancestorWalk(el) {
    let node = el;
    while (node && node !== document.documentElement) {
      const cs = getComputedStyle(node);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') return { unjudgeable: true };
      const c = parseColor(cs.backgroundColor);
      if (c && c.a >= 0.999) return { color: c };
      node = node.parentElement;
    }
    return { color: { r: 255, g: 255, b: 255, a: 1 } };
  }
  function resolveBg(el) {
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      if (x >= 0 && y >= 0 && x < window.innerWidth && y < window.innerHeight) {
        const stack = document.elementsFromPoint(x, y);
        const idx = stack.indexOf(el);
        if (idx !== -1) {
          for (let i = idx; i < stack.length; i++) {
            const node = stack[i];
            const cs = getComputedStyle(node);
            if (i > idx && isImageLayer(node, cs)) return { unjudgeable: true };
            const c = parseColor(cs.backgroundColor);
            if (c && c.a >= 0.999) return { color: c };
          }
          return { color: { r: 255, g: 255, b: 255, a: 1 } };
        }
      }
    }
    return ancestorWalk(el); // out-of-viewport page: best-effort DOM walk
  }

  function isVisible(el) {
    if (!el || el.offsetParent === null) {
      // offsetParent is null for position:fixed too; guard with rects.
      if (!el || el.getClientRects().length === 0) return false;
    }
    const cs = getComputedStyle(el);
    return cs.visibility !== 'hidden' && cs.display !== 'none' && cs.opacity !== '0';
  }

  function roleOf(el) {
    let n = el;
    while (n && n !== document.body) {
      if (n.getAttribute && n.getAttribute('data-role')) return n.getAttribute('data-role');
      n = n.parentElement;
    }
    return null;
  }
  function elementIdOf(el) {
    let n = el;
    while (n && n !== document.body) {
      if (n.getAttribute && n.getAttribute('data-element-id')) {
        return n.getAttribute('data-element-id');
      }
      n = n.parentElement;
    }
    return null;
  }

  const pages = [...document.querySelectorAll('[data-page]')].filter(isVisible);

  // — 1. contrast —
  const contrastViolations = [];
  let unjudgeable = 0;
  const seen = new Set();
  for (const page of pages) {
    const walker = document.createTreeWalker(page, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) =>
        node.nodeValue && node.nodeValue.trim().length > 0
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_REJECT,
    });
    let tn;
    while ((tn = walker.nextNode())) {
      const el = tn.parentElement;
      if (!el || seen.has(el) || !isVisible(el)) continue;
      seen.add(el);

      const cs = getComputedStyle(el);
      const fg = parseColor(cs.color);
      if (!fg || fg.a < 0.1) continue; // invisible text
      const bg = resolveBg(el);
      if (bg.unjudgeable) {
        unjudgeable += 1;
        continue;
      }
      const ratio = contrastRatio(fg, bg.color);
      const fontSize = parseFloat(cs.fontSize) || 0;
      const weight = parseInt(cs.fontWeight, 10) || 400;
      const isLarge = fontSize >= 24 || (fontSize >= 18.66 && weight >= 700);
      const required = isLarge ? T.contrastLarge : T.contrastNormal;
      if (ratio < required) {
        contrastViolations.push({
          elementId: elementIdOf(el),
          role: roleOf(el),
          ratio: Math.round(ratio * 100) / 100,
          required,
          fg: `rgb(${fg.r},${fg.g},${fg.b})`,
          bg: `rgb(${bg.color.r},${bg.color.g},${bg.color.b})`,
          text: (tn.nodeValue || '').trim().slice(0, 40),
        });
      }
    }
  }

  // — 2. overflow / silent truncation —
  const overflowPages = [];
  for (const page of pages) {
    const cs = getComputedStyle(page);
    if (cs.overflow === 'hidden' || cs.overflowY === 'hidden') {
      if (page.scrollHeight - page.clientHeight > T.overflowTolerancePx) {
        overflowPages.push({
          page: page.getAttribute('data-page'),
          overflowPx: page.scrollHeight - page.clientHeight,
        });
      }
    }
  }

  // — 3. orphan card on last data page —
  const dataPages = pages.filter((p) => p.getAttribute('data-role') === 'page');
  const cardCounts = dataPages.map((p) => ({
    page: p.getAttribute('data-page'),
    count: p.querySelectorAll('[data-role="productCard"]').length,
  }));
  const totalCards = cardCounts.reduce((s, c) => s + c.count, 0);
  const pagesWithCards = cardCounts.filter((c) => c.count > 0);
  const lastWithCards = pagesWithCards[pagesWithCards.length - 1];
  let orphan = null;
  if (lastWithCards && lastWithCards.count === 1 && totalCards >= T.orphanMinTotalCards) {
    orphan = { page: lastWithCards.page, count: 1, totalCards };
  }

  // — 4. product-image aspect-ratio spread —
  const ratios = [];
  for (const img of document.querySelectorAll('[data-role="productImage"] img, img[data-role="productImage"]')) {
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      ratios.push(img.naturalWidth / img.naturalHeight);
    }
  }
  // Some templates put data-role on the wrapper, image inside — also catch bare imgs under productImage nodes.
  if (ratios.length === 0) {
    for (const wrap of document.querySelectorAll('[data-role="productImage"]')) {
      const img = wrap.tagName === 'IMG' ? wrap : wrap.querySelector('img');
      if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
        ratios.push(img.naturalWidth / img.naturalHeight);
      }
    }
  }
  let aspect = { stdev: 0, samples: ratios.length };
  if (ratios.length > 1) {
    const mean = ratios.reduce((s, r) => s + r, 0) / ratios.length;
    const variance = ratios.reduce((s, r) => s + (r - mean) ** 2, 0) / ratios.length;
    aspect = {
      stdev: Math.round(Math.sqrt(variance) * 1000) / 1000,
      samples: ratios.length,
      mean: Math.round(mean * 1000) / 1000,
    };
  }

  // — 5. oversized pages (single row taller than the page box → overflow lifted) —
  const oversizedPages = dataPages
    .filter((p) => {
      const cs = getComputedStyle(p);
      return cs.overflow === 'visible' || cs.overflowY === 'visible';
    })
    .map((p) => p.getAttribute('data-page'));

  // — 6. unidentified objects (the selectability contract) —
  // Produlog's promise: every object in a template behaves as if the user
  // placed it — click it, restyle it, either catalog-wide or just this one.
  // That only works when the renderer stamps a PRECISE data-element-id +
  // data-role on it. Container roles (a whole card / cover / page) are
  // deliberately coarse click targets, so an object whose nearest identity is
  // only a container is still unreachable — that is exactly how the card
  // eyebrow ("02 · DINING") and card rule shipped unselectable.
  const COARSE_ROLES = new Set(['productCard', 'cover', 'page']);
  const unidentified = [];
  const seenUnid = new Set();

  function nearestIdentity(el) {
    let n = el;
    while (n && n !== document.body) {
      if (n.getAttribute && n.getAttribute('data-element-id')) {
        return { node: n, role: n.getAttribute('data-role') || null };
      }
      n = n.parentElement;
    }
    return null;
  }

  for (const page of pages) {
    const pageId = page.getAttribute('data-page');
    for (const el of page.querySelectorAll('*')) {
      if (!isVisible(el)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) continue;

      const cs = getComputedStyle(el);
      const ownText = [...el.childNodes]
        .filter((n) => n.nodeType === 3)
        .map((n) => n.nodeValue.trim())
        .join(' ')
        .trim();

      // What KIND of object is this? Only three kinds are auditable:
      //   text  — carries its own copy
      //   rule  — a hairline/bar decoration (a painted box thinner than 5px)
      //   image — a rendered photo
      let kind = null;
      if (ownText) kind = 'text';
      else if (el.tagName === 'IMG') kind = 'image';
      else if (el.children.length === 0 && rect.width >= 2 && rect.height >= 2) {
        const painted =
          (parseColor(cs.backgroundColor)?.a || 0) > 0.05 ||
          (cs.backgroundImage && cs.backgroundImage !== 'none');
        const thin = rect.height <= 5 || rect.width <= 5;
        if (painted && thin) kind = 'rule';
      }
      if (!kind) continue;

      const identity = nearestIdentity(el);
      // Precise identity = the element itself is identified, OR it sits inside
      // a non-container role (e.g. the <span> inside a productName node).
      if (identity && (identity.node === el || !COARSE_ROLES.has(identity.role))) continue;

      const label = kind === 'text' ? ownText.slice(0, 40) : `${Math.round(rect.width)}×${Math.round(rect.height)}`;
      const onlyRole = identity ? identity.role : null;
      const key = `${kind}|${label}|${onlyRole}`;
      if (seenUnid.has(key)) continue;
      seenUnid.add(key);
      unidentified.push({ kind, label, onlyRole, page: pageId, tag: el.tagName });
    }
  }

  // — 7. suddig text-skugga (kort `pdf-text-shadow-rasters-as-plate`) —
  // Chrome kan inte skriva en text-shadow med blur som vektor: den rastreras
  // per textrad och syns i PDF-läsare som en mörk kantig platta bakom texten
  // (mätt 2026-11-05 på Björks omslag i macOS Preview). Blur 0 är vektor och tillåten.
  const blurTextShadows = [];
  for (const el of document.querySelectorAll('[data-page] *')) {
    const ts = getComputedStyle(el).textShadow;
    if (!ts || ts === 'none') continue;
    // "rgba(0, 0, 0, 0.35) 0px 2px 8px" — blur är tredje längden i varje lager.
    const blurred = ts.split(/,(?![^(]*\))/).some((layer) => {
      const lens = layer.replace(/rgba?\([^)]*\)/, '').trim().split(/\s+/).map(parseFloat);
      return (lens[2] || 0) > 0;
    });
    if (blurred && (el.textContent || '').trim()) {
      blurTextShadows.push({ page: el.closest('[data-page]')?.getAttribute('data-page'), text: el.textContent.trim().slice(0, 30) });
      if (blurTextShadows.length >= 10) break;
    }
  }

  return {
    blurTextShadows,
    contrastViolations,
    unjudgeable,
    overflowPages,
    orphan,
    aspect,
    oversizedPages,
    unidentified,
    pageCount: pages.length,
    dataPageCount: dataPages.length,
    totalCards,
  };
}
