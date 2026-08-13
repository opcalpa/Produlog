/* === design-canvas.jsx === */
(function(){
const DC = {
  bg: '#f0eee9',
  grid: 'rgba(0,0,0,0.06)',
  label: 'rgba(60,50,40,0.7)',
  title: 'rgba(40,30,20,0.85)',
  subtitle: 'rgba(60,50,40,0.6)',
  postitBg: '#fef4a8',
  postitText: '#5a4a2a',
  font: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif'
};
if (typeof document !== 'undefined' && !document.getElementById('dc-styles')) {
  const s = document.createElement('style');
  s.id = 'dc-styles';
  s.textContent = ['.dc-editable{cursor:text;outline:none;white-space:nowrap;border-radius:3px;padding:0 2px;margin:0 -2px}', '.dc-editable:focus{background:#fff;box-shadow:0 0 0 1.5px #c96442}', '[data-dc-slot]{transition:transform .18s cubic-bezier(.2,.7,.3,1)}', '[data-dc-slot].dc-dragging{transition:none;z-index:10;pointer-events:none}', '[data-dc-slot].dc-dragging .dc-card{box-shadow:0 12px 40px rgba(0,0,0,.25),0 0 0 2px #c96442;transform:scale(1.02)}', '.dc-card{isolation:isolate;transition:box-shadow .15s,transform .15s}', '.dc-card *{scrollbar-width:none}', '.dc-card *::-webkit-scrollbar{display:none}', '.dc-header{position:absolute;bottom:100%;left:-4px;margin-bottom:calc(4px * var(--dc-inv-zoom,1));z-index:2;', '  display:flex;align-items:center;container-type:inline-size}', '.dc-labelrow{display:flex;align-items:center;gap:4px;height:24px;flex:1 1 auto;min-width:0}', '.dc-grip{flex:0 0 auto;cursor:grab;display:flex;align-items:center;padding:5px 4px;border-radius:4px;transition:background .12s,opacity .12s}', '.dc-grip:hover{background:rgba(0,0,0,.08)}', '.dc-grip:active{cursor:grabbing}', '.dc-labeltext{flex:1 1 auto;min-width:0;cursor:pointer;border-radius:4px;padding:3px 6px;', '  display:flex;align-items:center;transition:background .12s;overflow:hidden}', '@container (max-width: 110px){', '  .dc-labeltext{display:none}', '  .dc-grip{opacity:0}', '  [data-dc-slot]:hover .dc-grip{opacity:1}', '}', '.dc-labeltext:hover{background:rgba(0,0,0,.05)}', '.dc-labeltext .dc-editable{overflow:hidden;text-overflow:ellipsis;max-width:100%}', '.dc-labeltext .dc-editable:focus{overflow:visible;text-overflow:clip}', '.dc-btns{flex:0 0 auto;margin-left:auto;display:flex;gap:2px;opacity:0;transition:opacity .12s}', '[data-dc-slot]:hover .dc-btns,.dc-btns:has(.dc-menu){opacity:1}', '.dc-expand,.dc-kebab{width:22px;height:22px;border-radius:5px;border:none;cursor:pointer;padding:0;', '  background:transparent;color:rgba(60,50,40,.7);display:flex;align-items:center;justify-content:center;', '  font:inherit;transition:background .12s,color .12s}', '.dc-expand:hover,.dc-kebab:hover{background:rgba(0,0,0,.06);color:#2a251f}', '[data-dc-slot]:has(.dc-menu){z-index:10}', '.dc-menu{position:absolute;top:100%;right:0;margin-top:4px;background:#fff;border-radius:8px;', '  box-shadow:0 8px 28px rgba(0,0,0,.18),0 0 0 1px rgba(0,0,0,.05);padding:4px;min-width:160px;z-index:10}', '.dc-menu button{display:block;width:100%;padding:7px 10px;border:0;background:transparent;', '  border-radius:5px;font-family:inherit;font-size:13px;font-weight:500;line-height:1.2;', '  color:#29261b;cursor:pointer;text-align:left;transition:background .12s;white-space:nowrap}', '.dc-menu button:hover{background:rgba(0,0,0,.05)}', '.dc-menu hr{border:0;border-top:1px solid rgba(0,0,0,.08);margin:4px 2px}', '.dc-menu .dc-danger{color:#c96442}', '.dc-menu .dc-danger:hover{background:rgba(201,100,66,.1)}', '.dc-header{width:calc((100% + 4px) / var(--dc-inv-zoom,1));', '  transform:scale(var(--dc-inv-zoom,1));transform-origin:bottom left}', '.dc-sectionhead{zoom:var(--dc-inv-zoom,1)}'].join('\n');
  document.head.appendChild(s);
}
const DCCtx = React.createContext(null);
function dcFlatten(children) {
  const out = [];
  React.Children.forEach(children, c => {
    if (c && c.type === React.Fragment) out.push(...dcFlatten(c.props.children));else out.push(c);
  });
  return out;
}
const DC_STATE_FILE = '.design-canvas.state.json';
function DesignCanvas({
  children,
  minScale,
  maxScale,
  style
}) {
  const [state, setState] = React.useState({
    sections: {},
    focus: null
  });
  const [ready, setReady] = React.useState(false);
  const didRead = React.useRef(false);
  const skipNextWrite = React.useRef(false);
  React.useEffect(() => {
    let off = false;
    fetch('./' + DC_STATE_FILE).then(r => r.ok ? r.json() : null).then(saved => {
      if (off || !saved || !saved.sections) return;
      skipNextWrite.current = true;
      setState(s => ({
        ...s,
        sections: saved.sections
      }));
    }).catch(() => {}).finally(() => {
      didRead.current = true;
      if (!off) setReady(true);
    });
    const t = setTimeout(() => {
      if (!off) setReady(true);
    }, 150);
    return () => {
      off = true;
      clearTimeout(t);
    };
  }, []);
  React.useEffect(() => {
    if (!didRead.current) return;
    if (skipNextWrite.current) {
      skipNextWrite.current = false;
      return;
    }
    const t = setTimeout(() => {
      window.omelette?.writeFile(DC_STATE_FILE, JSON.stringify({
        sections: state.sections
      })).catch(() => {});
    }, 250);
    return () => clearTimeout(t);
  }, [state.sections]);
  const registry = {};
  const sectionMeta = {};
  const sectionOrder = [];
  dcFlatten(children).forEach(sec => {
    if (!sec || sec.type !== DCSection) return;
    const sid = sec.props.id ?? sec.props.title;
    if (!sid) return;
    sectionOrder.push(sid);
    const persisted = state.sections[sid] || {};
    const abs = [];
    dcFlatten(sec.props.children).forEach(ab => {
      if (!ab || ab.type !== DCArtboard) return;
      const aid = ab.props.id ?? ab.props.label;
      if (aid) abs.push([aid, ab]);
    });
    const srcKey = abs.map(([k]) => k).join('\x1f');
    const hidden = persisted.srcKey === srcKey ? persisted.hidden || [] : [];
    const srcIds = [];
    abs.forEach(([aid, ab]) => {
      if (hidden.includes(aid)) return;
      registry[`${sid}/${aid}`] = {
        sectionId: sid,
        artboard: ab
      };
      srcIds.push(aid);
    });
    const kept = (persisted.order || []).filter(k => srcIds.includes(k));
    sectionMeta[sid] = {
      title: persisted.title ?? sec.props.title,
      subtitle: sec.props.subtitle,
      slotIds: [...kept, ...srcIds.filter(k => !kept.includes(k))]
    };
  });
  const api = React.useMemo(() => ({
    state,
    section: id => state.sections[id] || {},
    patchSection: (id, p) => setState(s => ({
      ...s,
      sections: {
        ...s.sections,
        [id]: {
          ...s.sections[id],
          ...(typeof p === 'function' ? p(s.sections[id] || {}) : p)
        }
      }
    })),
    setFocus: slotId => setState(s => ({
      ...s,
      focus: slotId
    }))
  }), [state]);
  React.useEffect(() => {
    const onKey = e => {
      if (e.key === 'Escape') api.setFocus(null);
    };
    const onPd = e => {
      const ae = document.activeElement;
      if (ae && ae.isContentEditable && !ae.contains(e.target)) ae.blur();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPd, true);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPd, true);
    };
  }, [api]);
  return React.createElement(DCCtx.Provider, {
    value: api
  }, React.createElement(DCViewport, {
    minScale: minScale,
    maxScale: maxScale,
    style: style
  }, ready && children), state.focus && registry[state.focus] && React.createElement(DCFocusOverlay, {
    entry: registry[state.focus],
    sectionMeta: sectionMeta,
    sectionOrder: sectionOrder
  }));
}
function DCViewport({
  children,
  minScale = 0.1,
  maxScale = 8,
  style = {}
}) {
  const vpRef = React.useRef(null);
  const worldRef = React.useRef(null);
  const tf = React.useRef({
    x: 0,
    y: 0,
    scale: 1
  });
  const tfKey = 'dc-viewport:' + location.pathname;
  const saveT = React.useRef(0);
  const lastPostedScale = React.useRef();
  const apply = React.useCallback(() => {
    const {
      x,
      y,
      scale
    } = tf.current;
    const el = worldRef.current;
    if (!el) return;
    el.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
    el.style.setProperty('--dc-inv-zoom', String(1 / scale));
    if (lastPostedScale.current !== scale) {
      lastPostedScale.current = scale;
      window.parent.postMessage({
        type: '__dc_zoom',
        scale
      }, '*');
    }
    clearTimeout(saveT.current);
    saveT.current = setTimeout(() => {
      try {
        localStorage.setItem(tfKey, JSON.stringify(tf.current));
      } catch {}
    }, 200);
  }, [tfKey]);
  React.useLayoutEffect(() => {
    const flush = () => {
      clearTimeout(saveT.current);
      try {
        localStorage.setItem(tfKey, JSON.stringify(tf.current));
      } catch {}
    };
    try {
      const s = JSON.parse(localStorage.getItem(tfKey) || 'null');
      if (s && Number.isFinite(s.x) && Number.isFinite(s.y) && Number.isFinite(s.scale)) {
        tf.current = {
          x: s.x,
          y: s.y,
          scale: Math.min(maxScale, Math.max(minScale, s.scale))
        };
        apply();
      }
    } catch {}
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, []);
  React.useEffect(() => {
    const vp = vpRef.current;
    if (!vp) return;
    const zoomAt = (cx, cy, factor) => {
      const r = vp.getBoundingClientRect();
      const px = cx - r.left,
        py = cy - r.top;
      const t = tf.current;
      const next = Math.min(maxScale, Math.max(minScale, t.scale * factor));
      const k = next / t.scale;
      let marker = null,
        markerY0 = 0;
      if (k !== 1) {
        const hit = document.elementFromPoint(cx, cy);
        marker = hit && hit.closest ? hit.closest('[data-dc-slot],[data-dc-section]') : null;
        if (marker) markerY0 = marker.getBoundingClientRect().top;
      }
      t.x = px - (px - t.x) * k;
      t.y = py - (py - t.y) * k;
      t.scale = next;
      apply();
      if (marker) {
        const drift = marker.getBoundingClientRect().top - (cy + (markerY0 - cy) * k);
        if (Math.abs(drift) > 0.1) {
          t.y -= drift;
          apply();
        }
      }
    };
    const isMouseWheel = e => e.deltaMode !== 0 || e.deltaX === 0 && Number.isInteger(e.deltaY) && Math.abs(e.deltaY) >= 40;
    const onWheel = e => {
      e.preventDefault();
      if (isGesturing) return;
      if ((e.ctrlKey || e.metaKey) && !isMouseWheel(e)) {
        zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.01));
      } else if (isMouseWheel(e)) {
        zoomAt(e.clientX, e.clientY, Math.exp(-Math.sign(e.deltaY) * 0.18));
      } else {
        tf.current.x -= e.deltaX;
        tf.current.y -= e.deltaY;
        apply();
      }
    };
    let gsBase = 1;
    let isGesturing = false;
    const onGestureStart = e => {
      e.preventDefault();
      isGesturing = true;
      gsBase = tf.current.scale;
    };
    const onGestureChange = e => {
      e.preventDefault();
      zoomAt(e.clientX, e.clientY, gsBase * e.scale / tf.current.scale);
    };
    const onGestureEnd = e => {
      e.preventDefault();
      isGesturing = false;
    };
    let drag = null;
    const onPointerDown = e => {
      const onBg = !e.target.closest('[data-dc-slot], .dc-editable');
      if (!(e.button === 1 || e.button === 0 && onBg)) return;
      e.preventDefault();
      vp.setPointerCapture(e.pointerId);
      drag = {
        id: e.pointerId,
        lx: e.clientX,
        ly: e.clientY
      };
      vp.style.cursor = 'grabbing';
    };
    const onPointerMove = e => {
      if (!drag || e.pointerId !== drag.id) return;
      tf.current.x += e.clientX - drag.lx;
      tf.current.y += e.clientY - drag.ly;
      drag.lx = e.clientX;
      drag.ly = e.clientY;
      apply();
    };
    const onPointerUp = e => {
      if (!drag || e.pointerId !== drag.id) return;
      vp.releasePointerCapture(e.pointerId);
      drag = null;
      vp.style.cursor = '';
    };
    const onHostMsg = e => {
      const d = e.data;
      if (d && d.type === '__dc_set_zoom' && typeof d.scale === 'number') {
        const r = vp.getBoundingClientRect();
        zoomAt(r.left + r.width / 2, r.top + r.height / 2, d.scale / tf.current.scale);
      } else if (d && d.type === '__dc_probe') {
        window.parent.postMessage({
          type: '__dc_present'
        }, '*');
        lastPostedScale.current = undefined;
        apply();
      }
    };
    window.addEventListener('message', onHostMsg);
    window.parent.postMessage({
      type: '__dc_present'
    }, '*');
    lastPostedScale.current = undefined;
    apply();
    vp.addEventListener('wheel', onWheel, {
      passive: false
    });
    vp.addEventListener('gesturestart', onGestureStart, {
      passive: false
    });
    vp.addEventListener('gesturechange', onGestureChange, {
      passive: false
    });
    vp.addEventListener('gestureend', onGestureEnd, {
      passive: false
    });
    vp.addEventListener('pointerdown', onPointerDown);
    vp.addEventListener('pointermove', onPointerMove);
    vp.addEventListener('pointerup', onPointerUp);
    vp.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('message', onHostMsg);
      vp.removeEventListener('wheel', onWheel);
      vp.removeEventListener('gesturestart', onGestureStart);
      vp.removeEventListener('gesturechange', onGestureChange);
      vp.removeEventListener('gestureend', onGestureEnd);
      vp.removeEventListener('pointerdown', onPointerDown);
      vp.removeEventListener('pointermove', onPointerMove);
      vp.removeEventListener('pointerup', onPointerUp);
      vp.removeEventListener('pointercancel', onPointerUp);
    };
  }, [apply, minScale, maxScale]);
  const gridSvg = `url("data:image/svg+xml,%3Csvg width='120' height='120' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M120 0H0v120' fill='none' stroke='${encodeURIComponent(DC.grid)}' stroke-width='1'/%3E%3C/svg%3E")`;
  return React.createElement("div", {
    ref: vpRef,
    className: "design-canvas",
    style: {
      height: '100vh',
      width: '100vw',
      background: DC.bg,
      overflow: 'hidden',
      overscrollBehavior: 'none',
      touchAction: 'none',
      position: 'relative',
      fontFamily: DC.font,
      boxSizing: 'border-box',
      ...style
    }
  }, React.createElement("div", {
    ref: worldRef,
    style: {
      position: 'absolute',
      top: 0,
      left: 0,
      transformOrigin: '0 0',
      willChange: 'transform',
      width: 'max-content',
      minWidth: '100%',
      minHeight: '100%',
      padding: '60px 0 80px'
    }
  }, React.createElement("div", {
    style: {
      position: 'absolute',
      inset: -6000,
      backgroundImage: gridSvg,
      backgroundSize: '120px 120px',
      pointerEvents: 'none',
      zIndex: -1
    }
  }), children));
}
function DCSection({
  id,
  title,
  subtitle,
  children,
  gap = 48
}) {
  const ctx = React.useContext(DCCtx);
  const sid = id ?? title;
  const all = React.Children.toArray(dcFlatten(children));
  const artboards = all.filter(c => c && c.type === DCArtboard);
  const rest = all.filter(c => !(c && c.type === DCArtboard));
  const sec = ctx && sid && ctx.section(sid) || {};
  const allIds = artboards.map(a => a.props.id ?? a.props.label).filter(Boolean);
  const srcKey = allIds.join('\x1f');
  const hidden = sec.srcKey === srcKey ? sec.hidden || [] : [];
  const srcOrder = allIds.filter(k => !hidden.includes(k));
  const order = React.useMemo(() => {
    const kept = (sec.order || []).filter(k => srcOrder.includes(k));
    return [...kept, ...srcOrder.filter(k => !kept.includes(k))];
  }, [sec.order, srcOrder.join('|')]);
  const byId = Object.fromEntries(artboards.map(a => [a.props.id ?? a.props.label, a]));
  return React.createElement("div", {
    "data-dc-section": sid,
    style: {
      marginBottom: 'calc(80px * var(--dc-inv-zoom, 1))',
      position: 'relative'
    }
  }, React.createElement("div", {
    style: {
      padding: '0 60px'
    }
  }, React.createElement("div", {
    className: "dc-sectionhead",
    style: {
      paddingBottom: 36
    }
  }, React.createElement(DCEditable, {
    tag: "div",
    value: sec.title ?? title,
    onChange: v => ctx && sid && ctx.patchSection(sid, {
      title: v
    }),
    style: {
      fontSize: 28,
      fontWeight: 600,
      color: DC.title,
      letterSpacing: -0.4,
      marginBottom: 6,
      display: 'inline-block'
    }
  }), subtitle && React.createElement("div", {
    style: {
      fontSize: 16,
      color: DC.subtitle
    }
  }, subtitle))), React.createElement("div", {
    style: {
      display: 'flex',
      gap,
      padding: '0 60px',
      alignItems: 'flex-start',
      width: 'max-content'
    }
  }, order.map(k => React.createElement(DCArtboardFrame, {
    key: k,
    sectionId: sid,
    artboard: byId[k],
    order: order,
    label: (sec.labels || {})[k] ?? byId[k].props.label,
    onRename: v => ctx && ctx.patchSection(sid, x => ({
      labels: {
        ...x.labels,
        [k]: v
      }
    })),
    onReorder: next => ctx && ctx.patchSection(sid, {
      order: next
    }),
    onDelete: () => ctx && ctx.patchSection(sid, x => ({
      hidden: [...(x.srcKey === srcKey ? x.hidden || [] : []), k],
      srcKey
    })),
    onFocus: () => ctx && ctx.setFocus(`${sid}/${k}`)
  }))), rest);
}
function DCArtboard() {
  return null;
}
async function dcExport(node, w, h, name, kind) {
  try {
    await document.fonts.ready;
  } catch {}
  const toDataURL = url => fetch(url).then(r => r.blob()).then(b => new Promise(res => {
    const fr = new FileReader();
    fr.onload = () => res(fr.result);
    fr.onerror = () => res(url);
    fr.readAsDataURL(b);
  })).catch(() => url);
  const fontRules = [],
    pending = [],
    seen = new Set();
  const scrapeCss = href => {
    if (seen.has(href)) return;
    seen.add(href);
    pending.push(fetch(href).then(r => r.text()).then(css => {
      for (const m of css.match(/@font-face\s*{[^}]*}/g) || []) fontRules.push({
        css: m,
        base: href
      });
      for (const m of css.matchAll(/@import\s+(?:url\()?['"]?([^'")\s;]+)/g)) scrapeCss(new URL(m[1], href).href);
    }).catch(() => {}));
  };
  const walk = (rules, base) => {
    for (const r of rules) {
      if (r.type === CSSRule.FONT_FACE_RULE) fontRules.push({
        css: r.cssText,
        base
      });else if (r.type === CSSRule.IMPORT_RULE && r.styleSheet) {
        const ibase = r.styleSheet.href || base;
        try {
          walk(r.styleSheet.cssRules, ibase);
        } catch {
          scrapeCss(ibase);
        }
      } else if (r.cssRules) walk(r.cssRules, base);
    }
  };
  for (const ss of document.styleSheets) {
    const base = ss.href || location.href;
    try {
      walk(ss.cssRules, base);
    } catch {
      if (ss.href) scrapeCss(ss.href);
    }
  }
  while (pending.length) await pending.shift();
  const fontCss = (await Promise.all(fontRules.map(async rule => {
    let out = rule.css,
      m;
    const re = /url\((['"]?)([^'")]+)\1\)/g;
    while (m = re.exec(rule.css)) {
      if (m[2].indexOf('data:') === 0) continue;
      let abs;
      try {
        abs = new URL(m[2], rule.base).href;
      } catch {
        continue;
      }
      out = out.split(m[0]).join('url("' + (await toDataURL(abs)) + '")');
    }
    return out;
  }))).join('\n');
  const cloneStyled = src => {
    if (src.nodeType === 8 || src.nodeType === 1 && src.tagName === 'SCRIPT') return document.createTextNode('');
    const dst = src.cloneNode(false);
    if (src.nodeType === 1) {
      const cs = getComputedStyle(src);
      let txt = '';
      for (let i = 0; i < cs.length; i++) txt += cs[i] + ':' + cs.getPropertyValue(cs[i]) + ';';
      dst.setAttribute('style', txt + 'animation:none;transition:none;');
      if (src.tagName === 'CANVAS') try {
        const im = document.createElement('img');
        im.src = src.toDataURL();
        im.setAttribute('style', txt);
        return im;
      } catch {}
    }
    for (let c = src.firstChild; c; c = c.nextSibling) dst.appendChild(cloneStyled(c));
    return dst;
  };
  const clone = cloneStyled(node);
  clone.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
  clone.style.boxShadow = 'none';
  clone.style.borderRadius = '0';
  const jobs = [];
  clone.querySelectorAll('img').forEach(el => {
    const s = el.getAttribute('src');
    if (s && s.indexOf('data:') !== 0) jobs.push(toDataURL(el.src).then(d => el.setAttribute('src', d)));
  });
  [clone, ...clone.querySelectorAll('*')].forEach(el => {
    const bg = el.style.backgroundImage;
    if (!bg) return;
    let m;
    const re = /url\(["']?([^"')]+)["']?\)/g;
    while (m = re.exec(bg)) {
      const tok = m[0],
        url = m[1];
      if (url.indexOf('data:') === 0) continue;
      jobs.push(toDataURL(url).then(d => {
        el.style.backgroundImage = el.style.backgroundImage.split(tok).join('url("' + d + '")');
      }));
    }
  });
  await Promise.all(jobs);
  const xml = new XMLSerializer().serializeToString(clone);
  const save = (blob, ext) => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name + '.' + ext;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  if (kind === 'html') {
    const html = '<!doctype html><html><head><meta charset="utf-8"><title>' + name + '</title>' + (fontCss ? '<style>' + fontCss + '</style>' : '') + '</head><body style="margin:0">' + xml + '</body></html>';
    return save(new Blob([html], {
      type: 'text/html'
    }), 'html');
  }
  const px = 3;
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w * px + '" height="' + h * px + '" viewBox="0 0 ' + w + ' ' + h + '"><foreignObject width="' + w + '" height="' + h + '">' + (fontCss ? '<style><![CDATA[' + fontCss + ']]></style>' : '') + xml + '</foreignObject></svg>';
  const img = new Image();
  await new Promise((res, rej) => {
    img.onload = res;
    img.onerror = () => rej(new Error('svg load failed'));
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
  const cv = document.createElement('canvas');
  cv.width = w * px;
  cv.height = h * px;
  cv.getContext('2d').drawImage(img, 0, 0);
  cv.toBlob(blob => save(blob, 'png'), 'image/png');
}
function DCArtboardFrame({
  sectionId,
  artboard,
  label,
  order,
  onRename,
  onReorder,
  onFocus,
  onDelete
}) {
  const {
    id: rawId,
    label: rawLabel,
    width = 260,
    height = 480,
    children,
    style = {}
  } = artboard.props;
  const id = rawId ?? rawLabel;
  const ref = React.useRef(null);
  const cardRef = React.useRef(null);
  const menuRef = React.useRef(null);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [confirming, setConfirming] = React.useState(false);
  React.useEffect(() => {
    if (!menuOpen) {
      setConfirming(false);
      return;
    }
    const off = e => {
      if (!menuRef.current || !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener('pointerdown', off, true);
    return () => document.removeEventListener('pointerdown', off, true);
  }, [menuOpen]);
  const doExport = kind => {
    setMenuOpen(false);
    if (!cardRef.current) return;
    const name = String(label || id || 'artboard').replace(/[^\w\s.-]+/g, '_');
    dcExport(cardRef.current, width, height, name, kind).catch(e => console.error('[design-canvas] export failed:', e));
  };
  const onGripDown = e => {
    e.preventDefault();
    e.stopPropagation();
    const me = ref.current;
    const scale = me.getBoundingClientRect().width / me.offsetWidth || 1;
    const peers = Array.from(document.querySelectorAll(`[data-dc-section="${sectionId}"] [data-dc-slot]`));
    const homes = peers.map(el => ({
      el,
      id: el.dataset.dcSlot,
      x: el.getBoundingClientRect().left
    }));
    const slotXs = homes.map(h => h.x);
    const startIdx = order.indexOf(id);
    const startX = e.clientX;
    let liveOrder = order.slice();
    me.classList.add('dc-dragging');
    const layout = () => {
      for (const h of homes) {
        if (h.id === id) continue;
        const slot = liveOrder.indexOf(h.id);
        h.el.style.transform = `translateX(${(slotXs[slot] - h.x) / scale}px)`;
      }
    };
    const move = ev => {
      const dx = ev.clientX - startX;
      me.style.transform = `translateX(${dx / scale}px)`;
      const cur = homes[startIdx].x + dx;
      let nearest = 0,
        best = Infinity;
      for (let i = 0; i < slotXs.length; i++) {
        const d = Math.abs(slotXs[i] - cur);
        if (d < best) {
          best = d;
          nearest = i;
        }
      }
      if (liveOrder.indexOf(id) !== nearest) {
        liveOrder = order.filter(k => k !== id);
        liveOrder.splice(nearest, 0, id);
        layout();
      }
    };
    const up = () => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      const finalSlot = liveOrder.indexOf(id);
      me.classList.remove('dc-dragging');
      me.style.transform = `translateX(${(slotXs[finalSlot] - homes[startIdx].x) / scale}px)`;
      setTimeout(() => {
        for (const h of homes) {
          h.el.style.transition = 'none';
          h.el.style.transform = '';
        }
        if (liveOrder.join('|') !== order.join('|')) onReorder(liveOrder);
        requestAnimationFrame(() => requestAnimationFrame(() => {
          for (const h of homes) h.el.style.transition = '';
        }));
      }, 180);
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up);
  };
  return React.createElement("div", {
    ref: ref,
    "data-dc-slot": id,
    style: {
      position: 'relative',
      flexShrink: 0
    }
  }, React.createElement("div", {
    className: "dc-header",
    "data-omelette-chrome": "",
    style: {
      color: DC.label
    },
    onPointerDown: e => e.stopPropagation()
  }, React.createElement("div", {
    className: "dc-labelrow"
  }, React.createElement("div", {
    className: "dc-grip",
    onPointerDown: onGripDown,
    title: "Drag to reorder"
  }, React.createElement("svg", {
    width: "9",
    height: "13",
    viewBox: "0 0 9 13",
    fill: "currentColor"
  }, React.createElement("circle", {
    cx: "2",
    cy: "2",
    r: "1.1"
  }), React.createElement("circle", {
    cx: "7",
    cy: "2",
    r: "1.1"
  }), React.createElement("circle", {
    cx: "2",
    cy: "6.5",
    r: "1.1"
  }), React.createElement("circle", {
    cx: "7",
    cy: "6.5",
    r: "1.1"
  }), React.createElement("circle", {
    cx: "2",
    cy: "11",
    r: "1.1"
  }), React.createElement("circle", {
    cx: "7",
    cy: "11",
    r: "1.1"
  }))), React.createElement("div", {
    className: "dc-labeltext",
    onClick: onFocus,
    title: "Click to focus"
  }, React.createElement(DCEditable, {
    value: label,
    onChange: onRename,
    onClick: e => e.stopPropagation(),
    style: {
      fontSize: 15,
      fontWeight: 500,
      color: DC.label,
      lineHeight: 1
    }
  }))), React.createElement("div", {
    className: "dc-btns"
  }, React.createElement("div", {
    ref: menuRef,
    style: {
      position: 'relative'
    }
  }, React.createElement("button", {
    className: "dc-kebab",
    title: "More",
    onClick: () => setMenuOpen(o => !o)
  }, React.createElement("svg", {
    width: "12",
    height: "12",
    viewBox: "0 0 12 12",
    fill: "currentColor"
  }, React.createElement("circle", {
    cx: "2.5",
    cy: "6",
    r: "1.1"
  }), React.createElement("circle", {
    cx: "6",
    cy: "6",
    r: "1.1"
  }), React.createElement("circle", {
    cx: "9.5",
    cy: "6",
    r: "1.1"
  }))), menuOpen && React.createElement("div", {
    className: "dc-menu",
    onPointerDown: e => e.stopPropagation()
  }, React.createElement("button", {
    onClick: () => doExport('png')
  }, "Download PNG"), React.createElement("button", {
    onClick: () => doExport('html')
  }, "Download HTML"), React.createElement("hr", null), React.createElement("button", {
    className: "dc-danger",
    onClick: () => {
      if (confirming) {
        setMenuOpen(false);
        onDelete();
      } else setConfirming(true);
    }
  }, confirming ? 'Click again to delete' : 'Delete'))), React.createElement("button", {
    className: "dc-expand",
    onClick: onFocus,
    title: "Focus"
  }, React.createElement("svg", {
    width: "12",
    height: "12",
    viewBox: "0 0 12 12",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.6",
    strokeLinecap: "round"
  }, React.createElement("path", {
    d: "M7 1h4v4M5 11H1V7M11 1L7.5 4.5M1 11l3.5-3.5"
  }))))), React.createElement("div", {
    ref: cardRef,
    className: "dc-card",
    style: {
      borderRadius: 2,
      boxShadow: '0 1px 3px rgba(0,0,0,.08),0 4px 16px rgba(0,0,0,.06)',
      overflow: 'hidden',
      width,
      height,
      background: '#fff',
      ...style
    }
  }, children || React.createElement("div", {
    style: {
      height: '100%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: '#bbb',
      fontSize: 13,
      fontFamily: DC.font
    }
  }, id)));
}
function DCEditable({
  value,
  onChange,
  style,
  tag = 'span',
  onClick
}) {
  const T = tag;
  return React.createElement(T, {
    className: "dc-editable",
    contentEditable: true,
    suppressContentEditableWarning: true,
    onClick: onClick,
    onPointerDown: e => e.stopPropagation(),
    onBlur: e => onChange && onChange(e.currentTarget.textContent),
    onKeyDown: e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        e.currentTarget.blur();
      }
    },
    style: style
  }, value);
}
function DCFocusOverlay({
  entry,
  sectionMeta,
  sectionOrder
}) {
  const ctx = React.useContext(DCCtx);
  const {
    sectionId,
    artboard
  } = entry;
  const sec = ctx.section(sectionId);
  const meta = sectionMeta[sectionId];
  const peers = meta.slotIds;
  const aid = artboard.props.id ?? artboard.props.label;
  const idx = peers.indexOf(aid);
  const secIdx = sectionOrder.indexOf(sectionId);
  const go = d => {
    const n = peers[(idx + d + peers.length) % peers.length];
    if (n) ctx.setFocus(`${sectionId}/${n}`);
  };
  const goSection = d => {
    const n = sectionOrder.length;
    for (let i = 1; i < n; i++) {
      const ns = sectionOrder[((secIdx + d * i) % n + n) % n];
      const first = sectionMeta[ns] && sectionMeta[ns].slotIds[0];
      if (first) {
        ctx.setFocus(`${ns}/${first}`);
        return;
      }
    }
  };
  React.useEffect(() => {
    const k = e => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        go(-1);
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        go(1);
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        goSection(-1);
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        goSection(1);
      }
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  });
  const {
    width = 260,
    height = 480,
    children
  } = artboard.props;
  const [vp, setVp] = React.useState({
    w: window.innerWidth,
    h: window.innerHeight
  });
  React.useEffect(() => {
    const r = () => setVp({
      w: window.innerWidth,
      h: window.innerHeight
    });
    window.addEventListener('resize', r);
    return () => window.removeEventListener('resize', r);
  }, []);
  const scale = Math.max(0.1, Math.min((vp.w - 200) / width, (vp.h - 260) / height, 2));
  const [ddOpen, setDd] = React.useState(false);
  const Arrow = ({
    dir,
    onClick
  }) => React.createElement("button", {
    onClick: e => {
      e.stopPropagation();
      onClick();
    },
    style: {
      position: 'absolute',
      top: '50%',
      [dir]: 28,
      transform: 'translateY(-50%)',
      border: 'none',
      background: 'rgba(255,255,255,.08)',
      color: 'rgba(255,255,255,.9)',
      width: 44,
      height: 44,
      borderRadius: 22,
      fontSize: 18,
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      transition: 'background .15s'
    },
    onMouseEnter: e => e.currentTarget.style.background = 'rgba(255,255,255,.18)',
    onMouseLeave: e => e.currentTarget.style.background = 'rgba(255,255,255,.08)'
  }, React.createElement("svg", {
    width: "18",
    height: "18",
    viewBox: "0 0 18 18",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2",
    strokeLinecap: "round"
  }, React.createElement("path", {
    d: dir === 'left' ? 'M11 3L5 9l6 6' : 'M7 3l6 6-6 6'
  })));
  return ReactDOM.createPortal(React.createElement("div", {
    onClick: () => ctx.setFocus(null),
    onWheel: e => e.preventDefault(),
    style: {
      position: 'fixed',
      inset: 0,
      zIndex: 100,
      background: 'rgba(24,20,16,.6)',
      backdropFilter: 'blur(14px)',
      fontFamily: DC.font,
      color: '#fff'
    }
  }, React.createElement("div", {
    onClick: e => e.stopPropagation(),
    style: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      height: 72,
      display: 'flex',
      alignItems: 'flex-start',
      padding: '16px 20px 0',
      gap: 16
    }
  }, React.createElement("div", {
    style: {
      position: 'relative'
    }
  }, React.createElement("button", {
    onClick: () => setDd(o => !o),
    style: {
      border: 'none',
      background: 'transparent',
      color: '#fff',
      cursor: 'pointer',
      padding: '6px 8px',
      borderRadius: 6,
      textAlign: 'left',
      fontFamily: 'inherit'
    }
  }, React.createElement("span", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8
    }
  }, React.createElement("span", {
    style: {
      fontSize: 18,
      fontWeight: 600,
      letterSpacing: -0.3
    }
  }, meta.title), React.createElement("svg", {
    width: "11",
    height: "11",
    viewBox: "0 0 11 11",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.8",
    strokeLinecap: "round",
    style: {
      opacity: .7
    }
  }, React.createElement("path", {
    d: "M2 4l3.5 3.5L9 4"
  }))), meta.subtitle && React.createElement("span", {
    style: {
      display: 'block',
      fontSize: 13,
      opacity: .6,
      fontWeight: 400,
      marginTop: 2
    }
  }, meta.subtitle)), ddOpen && React.createElement("div", {
    style: {
      position: 'absolute',
      top: '100%',
      left: 0,
      marginTop: 4,
      background: '#2a251f',
      borderRadius: 8,
      boxShadow: '0 8px 32px rgba(0,0,0,.4)',
      padding: 4,
      minWidth: 200,
      zIndex: 10
    }
  }, sectionOrder.filter(sid => sectionMeta[sid].slotIds.length).map(sid => React.createElement("button", {
    key: sid,
    onClick: () => {
      setDd(false);
      const f = sectionMeta[sid].slotIds[0];
      if (f) ctx.setFocus(`${sid}/${f}`);
    },
    style: {
      display: 'block',
      width: '100%',
      textAlign: 'left',
      border: 'none',
      cursor: 'pointer',
      background: sid === sectionId ? 'rgba(255,255,255,.1)' : 'transparent',
      color: '#fff',
      padding: '8px 12px',
      borderRadius: 5,
      fontSize: 14,
      fontWeight: sid === sectionId ? 600 : 400,
      fontFamily: 'inherit'
    }
  }, sectionMeta[sid].title)))), React.createElement("div", {
    style: {
      flex: 1
    }
  }), React.createElement("button", {
    onClick: () => ctx.setFocus(null),
    onMouseEnter: e => e.currentTarget.style.background = 'rgba(255,255,255,.12)',
    onMouseLeave: e => e.currentTarget.style.background = 'transparent',
    style: {
      border: 'none',
      background: 'transparent',
      color: 'rgba(255,255,255,.7)',
      width: 32,
      height: 32,
      borderRadius: 16,
      fontSize: 20,
      cursor: 'pointer',
      lineHeight: 1,
      transition: 'background .12s'
    }
  }, "\xD7")), React.createElement("div", {
    style: {
      position: 'absolute',
      top: 64,
      bottom: 56,
      left: 100,
      right: 100,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 16
    }
  }, React.createElement("div", {
    onClick: e => e.stopPropagation(),
    style: {
      width: width * scale,
      height: height * scale,
      position: 'relative'
    }
  }, React.createElement("div", {
    style: {
      width,
      height,
      transform: `scale(${scale})`,
      transformOrigin: 'top left',
      background: '#fff',
      borderRadius: 2,
      overflow: 'hidden',
      boxShadow: '0 20px 80px rgba(0,0,0,.4)'
    }
  }, children || React.createElement("div", {
    style: {
      height: '100%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: '#bbb'
    }
  }, aid))), React.createElement("div", {
    onClick: e => e.stopPropagation(),
    style: {
      fontSize: 14,
      fontWeight: 500,
      opacity: .85,
      textAlign: 'center'
    }
  }, (sec.labels || {})[aid] ?? artboard.props.label, React.createElement("span", {
    style: {
      opacity: .5,
      marginLeft: 10,
      fontVariantNumeric: 'tabular-nums'
    }
  }, idx + 1, " / ", peers.length))), React.createElement(Arrow, {
    dir: "left",
    onClick: () => go(-1)
  }), React.createElement(Arrow, {
    dir: "right",
    onClick: () => go(1)
  }), React.createElement("div", {
    onClick: e => e.stopPropagation(),
    style: {
      position: 'absolute',
      bottom: 20,
      left: '50%',
      transform: 'translateX(-50%)',
      display: 'flex',
      gap: 8
    }
  }, peers.map((p, i) => React.createElement("button", {
    key: p,
    onClick: () => ctx.setFocus(`${sectionId}/${p}`),
    style: {
      border: 'none',
      padding: 0,
      cursor: 'pointer',
      width: 6,
      height: 6,
      borderRadius: 3,
      background: i === idx ? '#fff' : 'rgba(255,255,255,.3)'
    }
  })))), document.body);
}
function DCPostIt({
  children,
  top,
  left,
  right,
  bottom,
  rotate = -2,
  width = 180
}) {
  return React.createElement("div", {
    style: {
      position: 'absolute',
      top,
      left,
      right,
      bottom,
      width,
      background: DC.postitBg,
      padding: '14px 16px',
      fontFamily: '"Comic Sans MS", "Marker Felt", "Segoe Print", cursive',
      fontSize: 14,
      lineHeight: 1.4,
      color: DC.postitText,
      boxShadow: '0 2px 8px rgba(0,0,0,0.12), 0 1px 2px rgba(0,0,0,0.08)',
      transform: `rotate(${rotate}deg)`,
      zIndex: 5
    }
  }, children);
}
Object.assign(window, {
  DesignCanvas,
  DCSection,
  DCArtboard,
  DCPostIt
});
})();

/* === variants/common.jsx === */
(function(){
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const Icon = ({
  d,
  size = 16,
  sw = 1.5,
  fill = 'none',
  children,
  viewBox = '0 0 24 24',
  style
}) => React.createElement("svg", {
  width: size,
  height: size,
  viewBox: viewBox,
  fill: fill,
  stroke: "currentColor",
  strokeWidth: sw,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  style: style
}, d ? React.createElement("path", {
  d: d
}) : children);
const Icons = {
  search: p => React.createElement(Icon, p, React.createElement("circle", {
    cx: "11",
    cy: "11",
    r: "7"
  }), React.createElement("path", {
    d: "m21 21-4.3-4.3"
  })),
  sparkle: p => React.createElement(Icon, p, React.createElement("path", {
    d: "M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"
  })),
  template: p => React.createElement(Icon, p, React.createElement("rect", {
    x: "3",
    y: "3",
    width: "18",
    height: "6",
    rx: "1.5"
  }), React.createElement("rect", {
    x: "3",
    y: "13",
    width: "8",
    height: "8",
    rx: "1.5"
  }), React.createElement("rect", {
    x: "14",
    y: "13",
    width: "7",
    height: "8",
    rx: "1.5"
  })),
  database: p => React.createElement(Icon, p, React.createElement("ellipse", {
    cx: "12",
    cy: "5",
    rx: "8",
    ry: "2.5"
  }), React.createElement("path", {
    d: "M4 5v6c0 1.4 3.6 2.5 8 2.5s8-1.1 8-2.5V5"
  }), React.createElement("path", {
    d: "M4 11v6c0 1.4 3.6 2.5 8 2.5s8-1.1 8-2.5v-6"
  })),
  grid: p => React.createElement(Icon, p, React.createElement("rect", {
    x: "3",
    y: "3",
    width: "7",
    height: "7",
    rx: "1"
  }), React.createElement("rect", {
    x: "14",
    y: "3",
    width: "7",
    height: "7",
    rx: "1"
  }), React.createElement("rect", {
    x: "3",
    y: "14",
    width: "7",
    height: "7",
    rx: "1"
  }), React.createElement("rect", {
    x: "14",
    y: "14",
    width: "7",
    height: "7",
    rx: "1"
  })),
  list: p => React.createElement(Icon, p, React.createElement("path", {
    d: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"
  })),
  type: p => React.createElement(Icon, p, React.createElement("path", {
    d: "M4 7V4h16v3M9 20h6M12 4v16"
  })),
  palette: p => React.createElement(Icon, p, React.createElement("path", {
    d: "M12 22a10 10 0 1 1 10-10c0 2.5-2.5 3-4 3h-2a2 2 0 0 0-2 2 2 2 0 0 1-2 2 2 2 0 0 0 0 3z"
  }), React.createElement("circle", {
    cx: "7.5",
    cy: "10.5",
    r: ".8",
    fill: "currentColor"
  }), React.createElement("circle", {
    cx: "12",
    cy: "7",
    r: ".8",
    fill: "currentColor"
  }), React.createElement("circle", {
    cx: "16.5",
    cy: "10.5",
    r: ".8",
    fill: "currentColor"
  })),
  brand: p => React.createElement(Icon, p, React.createElement("path", {
    d: "M12 2 4 6v6c0 5 3.4 9.3 8 10 4.6-.7 8-5 8-10V6l-8-4z"
  })),
  pages: p => React.createElement(Icon, p, React.createElement("rect", {
    x: "4",
    y: "3",
    width: "11",
    height: "14",
    rx: "1.5"
  }), React.createElement("rect", {
    x: "9",
    y: "7",
    width: "11",
    height: "14",
    rx: "1.5"
  })),
  layers: p => React.createElement(Icon, p, React.createElement("path", {
    d: "M12 3 3 8l9 5 9-5-9-5z"
  }), React.createElement("path", {
    d: "m3 12 9 5 9-5"
  }), React.createElement("path", {
    d: "m3 16 9 5 9-5"
  })),
  image: p => React.createElement(Icon, p, React.createElement("rect", {
    x: "3",
    y: "3",
    width: "18",
    height: "18",
    rx: "2"
  }), React.createElement("circle", {
    cx: "9",
    cy: "9",
    r: "2"
  }), React.createElement("path", {
    d: "m21 15-5-5L5 21"
  })),
  settings: p => React.createElement(Icon, p, React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "3"
  }), React.createElement("path", {
    d: "M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"
  })),
  check: p => React.createElement(Icon, p, React.createElement("path", {
    d: "M20 6 9 17l-5-5"
  })),
  chev_down: p => React.createElement(Icon, p, React.createElement("path", {
    d: "m6 9 6 6 6-6"
  })),
  chev_right: p => React.createElement(Icon, p, React.createElement("path", {
    d: "m9 6 6 6-6 6"
  })),
  chev_left: p => React.createElement(Icon, p, React.createElement("path", {
    d: "m15 6-6 6 6 6"
  })),
  plus: p => React.createElement(Icon, p, React.createElement("path", {
    d: "M12 5v14M5 12h14"
  })),
  arrow_right: p => React.createElement(Icon, p, React.createElement("path", {
    d: "M5 12h14M13 5l7 7-7 7"
  })),
  edit: p => React.createElement(Icon, p, React.createElement("path", {
    d: "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"
  })),
  layout: p => React.createElement(Icon, p, React.createElement("rect", {
    x: "3",
    y: "3",
    width: "18",
    height: "18",
    rx: "2"
  }), React.createElement("path", {
    d: "M3 9h18M9 21V9"
  })),
  download: p => React.createElement(Icon, p, React.createElement("path", {
    d: "M12 3v12M7 10l5 5 5-5M5 21h14"
  })),
  share: p => React.createElement(Icon, p, React.createElement("circle", {
    cx: "18",
    cy: "5",
    r: "3"
  }), React.createElement("circle", {
    cx: "6",
    cy: "12",
    r: "3"
  }), React.createElement("circle", {
    cx: "18",
    cy: "19",
    r: "3"
  }), React.createElement("path", {
    d: "m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"
  })),
  more: p => React.createElement(Icon, p, React.createElement("circle", {
    cx: "5",
    cy: "12",
    r: "1",
    fill: "currentColor"
  }), React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "1",
    fill: "currentColor"
  }), React.createElement("circle", {
    cx: "19",
    cy: "12",
    r: "1",
    fill: "currentColor"
  })),
  help: p => React.createElement(Icon, p, React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "10"
  }), React.createElement("path", {
    d: "M9.1 9a3 3 0 1 1 5.8 1c0 2-3 3-3 3"
  }), React.createElement("path", {
    d: "M12 17h.01"
  })),
  command: p => React.createElement(Icon, p, React.createElement("path", {
    d: "M18 3a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3H6a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3V6a3 3 0 0 0-3-3 3 3 0 0 0-3 3 3 3 0 0 0 3 3h12a3 3 0 0 0 3-3 3 3 0 0 0-3-3z"
  })),
  filter: p => React.createElement(Icon, p, React.createElement("path", {
    d: "M3 5h18l-7 8v6l-4-2v-4z"
  })),
  zap: p => React.createElement(Icon, p, React.createElement("path", {
    d: "M13 2 4 14h7l-1 8 9-12h-7l1-8z"
  })),
  back: p => React.createElement(Icon, p, React.createElement("path", {
    d: "m15 18-6-6 6-6"
  })),
  close: p => React.createElement(Icon, p, React.createElement("path", {
    d: "M18 6 6 18M6 6l12 12"
  }))
};
const Logo = ({
  size = 28,
  color = '#d8f24a',
  text = '#0a0a0a'
}) => React.createElement("div", {
  style: {
    width: size,
    height: size,
    background: color,
    color: text,
    borderRadius: 6,
    display: 'grid',
    placeItems: 'center',
    fontFamily: 'Geist, system-ui',
    fontWeight: 700,
    fontSize: size * 0.55,
    letterSpacing: '-0.02em',
    flexShrink: 0
  }
}, "P");
const ProductCard = ({
  name,
  scent,
  hue = 200,
  dark,
  hideTags = false,
  accent
}) => React.createElement("div", {
  style: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10
  }
}, React.createElement("div", {
  style: {
    width: '100%',
    aspectRatio: '1 / 1.05',
    borderRadius: 2,
    background: dark ? `oklch(0.22 0.01 ${hue})` : `oklch(0.93 0.012 ${hue})`,
    backgroundImage: dark ? 'repeating-linear-gradient(135deg, rgba(255,255,255,.04) 0 1px, transparent 1px 14px)' : 'repeating-linear-gradient(135deg, rgba(0,0,0,.04) 0 1px, transparent 1px 14px)',
    position: 'relative',
    overflow: 'hidden'
  }
}, React.createElement("div", {
  style: {
    position: 'absolute',
    inset: '22% 30%',
    background: dark ? `oklch(0.32 0.015 ${hue})` : `oklch(0.82 0.018 ${hue})`,
    borderRadius: 1
  }
}), React.createElement("div", {
  style: {
    position: 'absolute',
    inset: '38% 38% 22% 38%',
    background: accent || (dark ? `oklch(0.48 0.05 ${hue})` : `oklch(0.62 0.04 ${hue})`)
  }
})), React.createElement("div", {
  style: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4
  }
}, React.createElement("div", {
  style: {
    fontSize: 9,
    letterSpacing: '0.04em',
    fontWeight: 600,
    color: dark ? '#e8e8e6' : '#1a1a18'
  }
}, name.toUpperCase()), !hideTags && React.createElement("div", {
  style: {
    display: 'flex',
    flexDirection: 'column',
    gap: 1.5,
    fontSize: 7,
    color: dark ? '#888' : '#777',
    fontFamily: 'Geist Mono, monospace'
  }
}, React.createElement("div", null, React.createElement("span", {
  style: {
    color: dark ? '#666' : '#aaa'
  }
}, "SCENT"), " \xB7 ", scent), React.createElement("div", null, React.createElement("span", {
  style: {
    color: dark ? '#666' : '#aaa'
  }
}, "SIZE"), " \xB7 250ml"), React.createElement("div", null, React.createElement("span", {
  style: {
    color: dark ? '#666' : '#aaa'
  }
}, "SKU"), " \xB7 1660", Math.floor(20 + name.length * 7 % 80)))));
const FauxPreview = ({
  dark = false,
  columns = 3,
  scale = 1,
  accent
}) => {
  const products = [{
    name: 'Bergamot & Sage',
    scent: 'Bergamot',
    hue: 110
  }, {
    name: 'Wild Juniper',
    scent: 'Juniper',
    hue: 130
  }, {
    name: 'Cedar Mist',
    scent: 'Cedar',
    hue: 90
  }, {
    name: 'Oyster Fresh',
    scent: 'Oyster',
    hue: 200
  }, {
    name: 'Green Pepper',
    scent: 'Pepper',
    hue: 140
  }, {
    name: 'Salt Bloom',
    scent: 'Salt',
    hue: 220
  }];
  const shown = products.slice(0, columns * 2);
  return React.createElement("div", {
    style: {
      background: dark ? '#1a1a18' : '#ebe9e4',
      flex: 1,
      padding: '24px 28px',
      display: 'flex',
      gap: 18,
      justifyContent: 'center',
      alignItems: 'flex-start',
      overflow: 'hidden'
    }
  }, [0, 1].map(page => React.createElement("div", {
    key: page,
    style: {
      background: dark ? '#0e0e0c' : '#fff',
      width: 280,
      aspectRatio: '210 / 297',
      padding: '28px 26px',
      boxShadow: dark ? '0 1px 0 rgba(255,255,255,.04), 0 20px 40px rgba(0,0,0,.4)' : '0 1px 0 rgba(0,0,0,.04), 0 20px 40px rgba(0,0,0,.08)',
      display: 'flex',
      flexDirection: 'column',
      gap: 10
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      fontSize: 7,
      fontFamily: 'Geist Mono, monospace',
      color: dark ? '#888' : '#999',
      marginBottom: 6
    }
  }, React.createElement("span", null, "COJA \xB7 HANDS"), React.createElement("span", null, "\u2014 ", page === 0 ? '4' : '5', " \u2014")), React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: `repeat(${columns}, 1fr)`,
      gap: 14,
      flex: 1
    }
  }, shown.slice(page * columns, page * columns + columns).map((p, i) => React.createElement(ProductCard, _extends({
    key: i
  }, p, {
    dark: dark,
    accent: accent
  })))))));
};
const TemplateThumb = ({
  kind = 'grid',
  accent = '#1a1a18',
  bg = '#fff',
  label,
  selected,
  dark,
  onClick
}) => {
  const blockColor = dark ? '#2a2a26' : '#f0eee9';
  const lineColor = dark ? '#3a3a35' : '#d4d2cc';
  return React.createElement("button", {
    onClick: onClick,
    style: {
      all: 'unset',
      cursor: 'pointer',
      display: 'flex',
      flexDirection: 'column',
      gap: 6,
      padding: 4,
      borderRadius: 8,
      outline: selected ? `2px solid ${dark ? '#d8f24a' : '#7c5cff'}` : `1px solid ${dark ? '#2a2a26' : '#e6e3dc'}`,
      outlineOffset: selected ? -2 : -1
    }
  }, React.createElement("div", {
    style: {
      width: '100%',
      aspectRatio: '210 / 297',
      background: bg,
      padding: 10,
      display: 'flex',
      flexDirection: 'column',
      gap: 4,
      overflow: 'hidden',
      borderRadius: 2
    }
  }, kind === 'grid' && React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: 4,
      flex: 1
    }
  }, [0, 1, 2, 3].map(i => React.createElement("div", {
    key: i,
    style: {
      background: blockColor,
      borderRadius: 1
    }
  }))), kind === 'list' && React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 3,
      flex: 1
    }
  }, [0, 1, 2, 3, 4].map(i => React.createElement("div", {
    key: i,
    style: {
      display: 'flex',
      gap: 4,
      alignItems: 'center'
    }
  }, React.createElement("div", {
    style: {
      width: 10,
      height: 10,
      background: blockColor
    }
  }), React.createElement("div", {
    style: {
      flex: 1,
      height: 1.5,
      background: lineColor
    }
  })))), kind === 'hero' && React.createElement(React.Fragment, null, React.createElement("div", {
    style: {
      height: '40%',
      background: accent
    }
  }), React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: 3,
      flex: 1
    }
  }, [0, 1].map(i => React.createElement("div", {
    key: i,
    style: {
      background: blockColor
    }
  })))), kind === 'editorial' && React.createElement(React.Fragment, null, React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      fontSize: 3.5,
      color: lineColor
    }
  }, React.createElement("span", null, "\u2014"), React.createElement("span", null, "01")), React.createElement("div", {
    style: {
      flex: 1,
      background: blockColor,
      margin: '4px 0'
    }
  }), React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 1.5
    }
  }, React.createElement("div", {
    style: {
      width: '60%',
      height: 1.5,
      background: lineColor
    }
  }), React.createElement("div", {
    style: {
      width: '40%',
      height: 1.5,
      background: lineColor
    }
  })))), label && React.createElement("div", {
    style: {
      fontSize: 10,
      color: dark ? '#aaa' : '#666',
      fontFamily: 'Geist, system-ui',
      padding: '0 2px',
      textAlign: 'left'
    }
  }, label));
};
Object.assign(window, {
  Icons,
  Logo,
  FauxPreview,
  TemplateThumb
});
})();

/* === variants/v1-steps.jsx === */
(function(){
const v1 = {
  bg: '#f7f5f0',
  panel: '#ffffff',
  border: '#e6e3dc',
  borderSoft: '#efece5',
  text: '#1a1a18',
  textMute: '#6b6960',
  textDim: '#9a9890',
  accent: '#7c5cff',
  accentSoft: '#efebff',
  okGreen: '#3a8a4a',
  font: '"Geist", -apple-system, system-ui, sans-serif',
  mono: '"Geist Mono", ui-monospace, monospace'
};
const StepCard = ({
  n,
  title,
  summary,
  active,
  done,
  children,
  onClick
}) => React.createElement("div", {
  style: {
    background: v1.panel,
    border: `1px solid ${active ? v1.accent : v1.border}`,
    borderRadius: 12,
    boxShadow: active ? '0 4px 16px rgba(124,92,255,0.08)' : 'none',
    overflow: 'hidden'
  }
}, React.createElement("button", {
  onClick: onClick,
  style: {
    all: 'unset',
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '14px 16px',
    cursor: 'pointer',
    width: '100%',
    boxSizing: 'border-box'
  }
}, React.createElement("div", {
  style: {
    width: 26,
    height: 26,
    borderRadius: 999,
    background: done ? v1.okGreen : active ? v1.accent : '#f0eee9',
    color: done || active ? '#fff' : v1.textMute,
    display: 'grid',
    placeItems: 'center',
    fontSize: 12,
    fontWeight: 600,
    flexShrink: 0
  }
}, done ? React.createElement(Icons.check, {
  size: 14,
  sw: 2.5
}) : n), React.createElement("div", {
  style: {
    flex: 1,
    minWidth: 0,
    textAlign: 'left'
  }
}, React.createElement("div", {
  style: {
    fontSize: 13,
    fontWeight: 600,
    color: v1.text,
    marginBottom: 2
  }
}, title), summary && !active && React.createElement("div", {
  style: {
    fontSize: 11.5,
    color: v1.textMute,
    fontFamily: v1.mono,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap'
  }
}, summary)), React.createElement("div", {
  style: {
    color: v1.textDim,
    transform: active ? 'rotate(90deg)' : 'none',
    transition: 'transform .2s'
  }
}, React.createElement(Icons.chev_right, {
  size: 14
}))), active && children && React.createElement("div", {
  style: {
    padding: '4px 16px 18px',
    borderTop: `1px solid ${v1.borderSoft}`
  }
}, children));
const V1Steps = () => {
  const [active, setActive] = React.useState(1);
  return React.createElement("div", {
    style: {
      width: '100%',
      height: '100%',
      background: v1.bg,
      color: v1.text,
      fontFamily: v1.font,
      display: 'flex',
      flexDirection: 'column',
      fontSize: 13
    }
  }, React.createElement("div", {
    style: {
      height: 56,
      display: 'flex',
      alignItems: 'center',
      padding: '0 20px',
      gap: 16,
      background: '#fff',
      borderBottom: `1px solid ${v1.border}`
    }
  }, React.createElement(Logo, {
    size: 28
  }), React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      fontSize: 12
    }
  }, React.createElement("span", {
    style: {
      color: v1.textMute,
      fontFamily: v1.mono,
      textTransform: 'uppercase',
      fontSize: 10,
      letterSpacing: '0.05em'
    }
  }, "Swedign /"), React.createElement("span", {
    style: {
      fontWeight: 600,
      color: v1.text
    }
  }, "COJA Hand Wash \u2014 Spring '26")), React.createElement("div", {
    style: {
      flex: 1
    }
  }), React.createElement("div", {
    style: {
      fontSize: 11,
      color: v1.textMute,
      fontFamily: v1.mono,
      padding: '6px 10px',
      background: '#f5f3ee',
      borderRadius: 6
    }
  }, "A4 \xB7 20 PAGES"), React.createElement("button", {
    style: {
      all: 'unset',
      padding: '7px 12px',
      borderRadius: 7,
      background: '#f0eee9',
      fontSize: 12,
      fontWeight: 500,
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      gap: 6
    }
  }, React.createElement(Icons.share, {
    size: 13
  }), " Share"), React.createElement("button", {
    style: {
      all: 'unset',
      padding: '7px 14px',
      borderRadius: 7,
      background: v1.text,
      color: '#fff',
      fontSize: 12,
      fontWeight: 500,
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      gap: 6
    }
  }, React.createElement(Icons.download, {
    size: 13
  }), " Export")), React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      width: 360,
      background: v1.bg,
      padding: '18px 16px',
      display: 'flex',
      flexDirection: 'column',
      gap: 10,
      overflow: 'auto',
      borderRight: `1px solid ${v1.border}`
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '0 4px 6px'
    }
  }, React.createElement("div", {
    style: {
      flex: 1,
      height: 4,
      background: '#e6e3dc',
      borderRadius: 999,
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      width: `${active / 5 * 100}%`,
      height: '100%',
      background: v1.accent,
      transition: 'width .25s'
    }
  })), React.createElement("span", {
    style: {
      fontSize: 10.5,
      color: v1.textMute,
      fontFamily: v1.mono
    }
  }, active, "/5")), React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '9px 12px',
      background: '#fff',
      borderRadius: 9,
      border: `1px solid ${v1.border}`,
      color: v1.textMute,
      fontSize: 12.5,
      cursor: 'pointer'
    }
  }, React.createElement(Icons.sparkle, {
    size: 14,
    style: {
      color: v1.accent
    }
  }), React.createElement("span", null, "Ask AI or jump to anything\u2026"), React.createElement("span", {
    style: {
      marginLeft: 'auto',
      fontSize: 10,
      fontFamily: v1.mono,
      padding: '2px 5px',
      background: '#f0eee9',
      borderRadius: 3
    }
  }, "\u2318K")), React.createElement(StepCard, {
    n: 1,
    title: "Choose a template",
    summary: "Editorial Grid \xB7 2 per row",
    active: active === 1,
    done: active > 1,
    onClick: () => setActive(active === 1 ? 0 : 1)
  }, React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: 8,
      marginTop: 10
    }
  }, React.createElement(TemplateThumb, {
    kind: "editorial",
    label: "Editorial",
    selected: true
  }), React.createElement(TemplateThumb, {
    kind: "grid",
    label: "Showcase"
  }), React.createElement(TemplateThumb, {
    kind: "list",
    label: "Catalogue"
  }), React.createElement(TemplateThumb, {
    kind: "hero",
    label: "Lookbook"
  })), React.createElement("button", {
    style: {
      all: 'unset',
      marginTop: 12,
      padding: '9px 12px',
      width: '100%',
      boxSizing: 'border-box',
      background: v1.text,
      color: '#fff',
      borderRadius: 7,
      fontSize: 12,
      fontWeight: 500,
      textAlign: 'center',
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6
    }
  }, "Browse all 6 templates ", React.createElement(Icons.arrow_right, {
    size: 12
  }))), React.createElement(StepCard, {
    n: 2,
    title: "Pick products & data",
    summary: "47 of 312 products \xB7 6 columns",
    active: active === 2,
    onClick: () => setActive(active === 2 ? 0 : 2)
  }, React.createElement("div", {
    style: {
      marginTop: 10,
      padding: 12,
      background: '#fafaf8',
      borderRadius: 8
    }
  }, React.createElement("div", {
    style: {
      fontSize: 11,
      color: v1.textMute,
      fontFamily: v1.mono,
      textTransform: 'uppercase',
      letterSpacing: '0.05em',
      marginBottom: 8
    }
  }, "Selection"), React.createElement("div", {
    style: {
      fontSize: 22,
      fontWeight: 600,
      marginBottom: 2
    }
  }, "47", React.createElement("span", {
    style: {
      color: v1.textDim,
      fontSize: 14,
      fontWeight: 400
    }
  }, "/312")), React.createElement("div", {
    style: {
      fontSize: 11.5,
      color: v1.textMute
    }
  }, "products \xB7 category \"Hands\""), React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6,
      marginTop: 12,
      flexWrap: 'wrap'
    }
  }, ['Name', 'Image', 'Size', 'Scent', 'Category', 'SKU'].map(c => React.createElement("span", {
    key: c,
    style: {
      fontSize: 10.5,
      padding: '3px 8px',
      background: '#fff',
      border: `1px solid ${v1.border}`,
      borderRadius: 999,
      fontFamily: v1.mono
    }
  }, c)), React.createElement("span", {
    style: {
      fontSize: 10.5,
      padding: '3px 8px',
      background: '#fff',
      border: `1px dashed ${v1.border}`,
      borderRadius: 999,
      fontFamily: v1.mono,
      color: v1.textDim
    }
  }, "+ add"))), React.createElement("button", {
    style: {
      all: 'unset',
      marginTop: 10,
      padding: '8px 12px',
      width: '100%',
      boxSizing: 'border-box',
      background: '#fff',
      border: `1px solid ${v1.border}`,
      borderRadius: 7,
      fontSize: 12,
      fontWeight: 500,
      textAlign: 'center',
      cursor: 'pointer'
    }
  }, "Edit selection \u2192")), React.createElement(StepCard, {
    n: 3,
    title: "Layout",
    summary: "Visual grid \xB7 2 per row \xB7 normal density",
    active: active === 3,
    onClick: () => setActive(active === 3 ? 0 : 3)
  }), React.createElement(StepCard, {
    n: 4,
    title: "Brand",
    summary: "S\xF6hne \xB7 3 colors \xB7 COJA logo",
    active: active === 4,
    onClick: () => setActive(active === 4 ? 0 : 4)
  }, React.createElement("div", {
    style: {
      marginTop: 10,
      display: 'flex',
      flexDirection: 'column',
      gap: 10
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      padding: 10,
      background: '#fafaf8',
      borderRadius: 8
    }
  }, React.createElement("div", {
    style: {
      width: 36,
      height: 36,
      background: v1.text,
      color: '#fff',
      borderRadius: 4,
      display: 'grid',
      placeItems: 'center',
      fontWeight: 700,
      fontSize: 16
    }
  }, "C"), React.createElement("div", {
    style: {
      flex: 1
    }
  }, React.createElement("div", {
    style: {
      fontSize: 12,
      fontWeight: 600
    }
  }, "COJA"), React.createElement("div", {
    style: {
      fontSize: 10.5,
      color: v1.textMute,
      fontFamily: v1.mono
    }
  }, "From Brand Kit")), React.createElement(Icons.edit, {
    size: 14,
    style: {
      color: v1.textMute
    }
  })), React.createElement("div", null, React.createElement("div", {
    style: {
      fontSize: 10.5,
      fontFamily: v1.mono,
      color: v1.textMute,
      textTransform: 'uppercase',
      letterSpacing: '0.05em',
      marginBottom: 6
    }
  }, "Colors"), React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6
    }
  }, ['#1a1a18', '#e6e3dc', '#a8946b', '#7c5cff'].map(c => React.createElement("div", {
    key: c,
    style: {
      width: 28,
      height: 28,
      background: c,
      borderRadius: 5,
      border: `1px solid ${v1.border}`
    }
  })))), React.createElement("div", null, React.createElement("div", {
    style: {
      fontSize: 10.5,
      fontFamily: v1.mono,
      color: v1.textMute,
      textTransform: 'uppercase',
      letterSpacing: '0.05em',
      marginBottom: 6
    }
  }, "Typography"), React.createElement("div", {
    style: {
      padding: '8px 10px',
      background: '#fafaf8',
      borderRadius: 6,
      fontSize: 13
    }
  }, "S\xF6hne / S\xF6hne Mono")))), React.createElement(StepCard, {
    n: 5,
    title: "Pages & polish",
    summary: "A4 portrait \xB7 20 pages \xB7 footer on",
    active: active === 5,
    onClick: () => setActive(active === 5 ? 0 : 5)
  }), React.createElement("div", {
    style: {
      flex: 1
    }
  }), React.createElement("button", {
    style: {
      all: 'unset',
      padding: '11px',
      textAlign: 'center',
      cursor: 'pointer',
      color: v1.textMute,
      fontSize: 11.5,
      border: `1px dashed ${v1.border}`,
      borderRadius: 7,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6
    }
  }, React.createElement(Icons.settings, {
    size: 12
  }), " Power mode \xB7 all controls")), React.createElement("div", {
    style: {
      flex: 1,
      position: 'relative',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '10px 18px',
      borderBottom: `1px solid ${v1.border}`,
      background: '#fff',
      fontSize: 11,
      color: v1.textMute,
      fontFamily: v1.mono
    }
  }, React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      padding: '4px 8px',
      background: '#f5f3ee',
      borderRadius: 5
    }
  }, "\u2212 100% +"), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      padding: '4px 8px'
    }
  }, "FIT WIDTH"), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      padding: '4px 8px'
    }
  }, "FIT PAGE"), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("span", null, "Pages 4\u20135 of 20")), React.createElement(FauxPreview, {
    columns: 2
  }))));
};
window.V1Steps = V1Steps;
})();

/* === variants/v2-smart.jsx === */
(function(){
const v2 = {
  bg: '#0e0e0c',
  panel: '#16161410',
  panelSolid: '#1a1a17',
  border: 'rgba(255,255,255,0.07)',
  borderStrong: 'rgba(255,255,255,0.12)',
  text: '#e8e6df',
  textMute: '#8e8a7e',
  textDim: '#5f5c54',
  accent: '#d8f24a',
  accentText: '#0a0a0a',
  blue: '#7aa8ff',
  font: '"Geist", -apple-system, system-ui, sans-serif',
  mono: '"Geist Mono", ui-monospace, monospace'
};
const V2Row = ({
  icon,
  label,
  value,
  onClick,
  danger,
  hot
}) => React.createElement("button", {
  onClick: onClick,
  style: {
    all: 'unset',
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '8px 10px',
    cursor: 'pointer',
    borderRadius: 7,
    color: v2.text,
    fontSize: 12.5,
    width: '100%',
    boxSizing: 'border-box'
  }
}, React.createElement("span", {
  style: {
    color: hot ? v2.accent : v2.textMute,
    display: 'flex'
  }
}, icon), React.createElement("span", null, label), React.createElement("span", {
  style: {
    flex: 1
  }
}), value && React.createElement("span", {
  style: {
    color: v2.textMute,
    fontFamily: v2.mono,
    fontSize: 11
  }
}, value));
const V2Section = ({
  title,
  badge,
  defaultOpen,
  children
}) => {
  const [open, setOpen] = React.useState(defaultOpen);
  return React.createElement("div", null, React.createElement("button", {
    onClick: () => setOpen(!open),
    style: {
      all: 'unset',
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      width: '100%',
      boxSizing: 'border-box',
      padding: '8px 4px',
      cursor: 'pointer'
    }
  }, React.createElement(Icons.chev_right, {
    size: 12,
    style: {
      color: v2.textDim,
      transform: open ? 'rotate(90deg)' : 'none',
      transition: 'transform .15s'
    }
  }), React.createElement("span", {
    style: {
      fontSize: 10.5,
      fontFamily: v2.mono,
      color: v2.textMute,
      textTransform: 'uppercase',
      letterSpacing: '0.08em'
    }
  }, title), badge && React.createElement("span", {
    style: {
      fontSize: 9.5,
      padding: '1px 5px',
      background: 'rgba(216,242,74,0.15)',
      color: v2.accent,
      borderRadius: 3,
      fontFamily: v2.mono
    }
  }, badge)), open && React.createElement("div", {
    style: {
      padding: '2px 0 8px'
    }
  }, children));
};
const V2Smart = () => {
  return React.createElement("div", {
    style: {
      width: '100%',
      height: '100%',
      background: v2.bg,
      color: v2.text,
      fontFamily: v2.font,
      display: 'flex',
      flexDirection: 'column',
      fontSize: 13
    }
  }, React.createElement("div", {
    style: {
      height: 52,
      display: 'flex',
      alignItems: 'center',
      padding: '0 16px',
      gap: 14,
      borderBottom: `1px solid ${v2.border}`
    }
  }, React.createElement(Logo, {
    size: 26
  }), React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      fontSize: 12
    }
  }, React.createElement("span", {
    style: {
      color: v2.textMute,
      fontFamily: v2.mono,
      textTransform: 'uppercase',
      fontSize: 10,
      letterSpacing: '0.05em'
    }
  }, "Swedign"), React.createElement("span", {
    style: {
      color: v2.textDim
    }
  }, "/"), React.createElement("span", {
    style: {
      fontWeight: 500,
      color: v2.text
    }
  }, "COJA Spring '26")), React.createElement("div", {
    style: {
      flex: 1
    }
  }), React.createElement("button", {
    style: {
      all: 'unset',
      padding: '6px 12px',
      borderRadius: 6,
      color: v2.text,
      border: `1px solid ${v2.borderStrong}`,
      fontSize: 12,
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      gap: 6
    }
  }, React.createElement(Icons.share, {
    size: 12
  }), " Share"), React.createElement("button", {
    style: {
      all: 'unset',
      padding: '6px 14px',
      borderRadius: 6,
      background: v2.accent,
      color: v2.accentText,
      fontSize: 12,
      fontWeight: 600,
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      gap: 6
    }
  }, "Export PDF")), React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      width: 48,
      borderRight: `1px solid ${v2.border}`,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 4,
      padding: '12px 0',
      background: v2.bg
    }
  }, [{
    icon: React.createElement(Icons.pages, {
      size: 18
    }),
    label: 'Pages',
    active: false
  }, {
    icon: React.createElement(Icons.image, {
      size: 18
    }),
    label: 'Assets',
    active: false
  }].map((b, i) => React.createElement("button", {
    key: i,
    style: {
      all: 'unset',
      width: 36,
      height: 36,
      borderRadius: 7,
      display: 'grid',
      placeItems: 'center',
      cursor: 'pointer',
      color: b.active ? v2.accent : v2.textMute,
      background: b.active ? 'rgba(216,242,74,0.1)' : 'transparent'
    },
    title: b.label
  }, b.icon)), React.createElement("div", {
    style: {
      flex: 1
    }
  }), React.createElement("button", {
    style: {
      all: 'unset',
      width: 36,
      height: 36,
      borderRadius: 7,
      display: 'grid',
      placeItems: 'center',
      cursor: 'pointer',
      color: v2.textMute
    }
  }, React.createElement(Icons.help, {
    size: 18
  }))), React.createElement("div", {
    style: {
      width: 340,
      display: 'flex',
      flexDirection: 'column',
      borderRight: `1px solid ${v2.border}`,
      background: v2.bg,
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      padding: '14px 14px 10px'
    }
  }, React.createElement("div", {
    style: {
      background: '#1a1a17',
      borderRadius: 10,
      border: `1px solid ${v2.borderStrong}`,
      padding: '11px 12px',
      display: 'flex',
      alignItems: 'flex-start',
      gap: 10
    }
  }, React.createElement(Icons.sparkle, {
    size: 15,
    style: {
      color: v2.accent,
      marginTop: 1
    }
  }), React.createElement("div", {
    style: {
      flex: 1,
      fontSize: 12.5,
      color: v2.text,
      lineHeight: 1.5
    }
  }, "Make it more editorial \u2014 bigger images, drop SKU, add prices", React.createElement("span", {
    style: {
      display: 'inline-block',
      width: 1.5,
      height: 14,
      background: v2.accent,
      verticalAlign: 'middle',
      marginLeft: 2,
      animation: 'blink 1s infinite'
    }
  })), React.createElement("span", {
    style: {
      fontSize: 9.5,
      fontFamily: v2.mono,
      padding: '2px 5px',
      background: '#0e0e0c',
      borderRadius: 3,
      color: v2.textMute,
      marginTop: 1
    }
  }, "\u21B5")), React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6,
      marginTop: 8,
      flexWrap: 'wrap'
    }
  }, ['Add prices', 'Use 3-up grid', 'Lighter typography'].map(s => React.createElement("button", {
    key: s,
    style: {
      all: 'unset',
      cursor: 'pointer',
      padding: '4px 9px',
      fontSize: 11,
      borderRadius: 999,
      border: `1px solid ${v2.border}`,
      color: v2.textMute
    }
  }, React.createElement("span", {
    style: {
      color: v2.accent,
      marginRight: 4
    }
  }, "\u2726"), s)))), React.createElement("div", {
    style: {
      padding: '0 14px',
      marginBottom: 8
    }
  }, React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      padding: '10px 12px',
      background: '#1a1a17',
      borderRadius: 9,
      width: '100%',
      boxSizing: 'border-box',
      border: `1px solid ${v2.border}`
    }
  }, React.createElement(Icons.database, {
    size: 14,
    style: {
      color: v2.textMute
    }
  }), React.createElement("div", {
    style: {
      flex: 1,
      fontSize: 12.5
    }
  }, React.createElement("span", {
    style: {
      color: v2.text,
      fontWeight: 500
    }
  }, "47 products"), React.createElement("span", {
    style: {
      color: v2.textDim
    }
  }, " \xD7 "), React.createElement("span", {
    style: {
      color: v2.text,
      fontWeight: 500
    }
  }, "6 columns")), React.createElement("span", {
    style: {
      color: v2.textMute,
      fontSize: 11,
      fontFamily: v2.mono
    }
  }, "Edit \u2192"))), React.createElement("div", {
    style: {
      flex: 1,
      overflow: 'auto',
      padding: '4px 14px'
    }
  }, React.createElement(V2Section, {
    title: "Template",
    defaultOpen: true
  }, React.createElement("div", {
    style: {
      display: 'flex',
      gap: 10,
      padding: 10,
      background: '#1a1a17',
      borderRadius: 9,
      border: `1px solid ${v2.border}`
    }
  }, React.createElement("div", {
    style: {
      width: 54
    }
  }, React.createElement(TemplateThumb, {
    kind: "editorial",
    dark: true
  })), React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between'
    }
  }, React.createElement("div", null, React.createElement("div", {
    style: {
      fontSize: 12.5,
      fontWeight: 600
    }
  }, "Editorial Grid"), React.createElement("div", {
    style: {
      fontSize: 11,
      color: v2.textMute,
      fontFamily: v2.mono,
      marginTop: 2
    }
  }, "2-up \xB7 spacious")), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      fontSize: 11,
      color: v2.accent,
      fontFamily: v2.mono
    }
  }, "Browse 6 \u2192")))), React.createElement(V2Section, {
    title: "Layout",
    defaultOpen: true,
    badge: "ACTIVE"
  }, React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: 6,
      marginBottom: 8
    }
  }, React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      padding: '8px 10px',
      border: `1px solid ${v2.border}`,
      borderRadius: 7,
      fontSize: 11.5,
      display: 'flex',
      alignItems: 'center',
      gap: 7,
      color: v2.textMute
    }
  }, React.createElement(Icons.list, {
    size: 13
  }), " Table"), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      padding: '8px 10px',
      background: 'rgba(216,242,74,0.12)',
      borderRadius: 7,
      border: `1px solid ${v2.accent}`,
      fontSize: 11.5,
      display: 'flex',
      alignItems: 'center',
      gap: 7,
      color: v2.accent
    }
  }, React.createElement(Icons.grid, {
    size: 13
  }), " Grid")), React.createElement(V2Row, {
    icon: React.createElement(Icons.layout, {
      size: 14
    }),
    label: "Per row",
    value: "2"
  }), React.createElement(V2Row, {
    icon: React.createElement(Icons.layers, {
      size: 14
    }),
    label: "Density",
    value: "Normal"
  }), React.createElement(V2Row, {
    icon: React.createElement(Icons.zap, {
      size: 14
    }),
    label: "Featured",
    value: "1st in cat."
  })), React.createElement(V2Section, {
    title: "Page setup"
  }, React.createElement(V2Row, {
    icon: React.createElement(Icons.pages, {
      size: 14
    }),
    label: "Size",
    value: "A4 \xB7 210\xD7297"
  }), React.createElement(V2Row, {
    icon: React.createElement(Icons.layout, {
      size: 14
    }),
    label: "Header & footer",
    value: "On"
  }), React.createElement(V2Row, {
    icon: React.createElement(Icons.layers, {
      size: 14
    }),
    label: "Category breaks",
    value: "Auto"
  }))), React.createElement("div", {
    style: {
      padding: '12px 14px',
      borderTop: `1px solid ${v2.border}`,
      background: 'linear-gradient(180deg, transparent, rgba(216,242,74,0.02))'
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      marginBottom: 9
    }
  }, React.createElement(Icons.brand, {
    size: 12,
    style: {
      color: v2.accent
    }
  }), React.createElement("span", {
    style: {
      fontSize: 10.5,
      fontFamily: v2.mono,
      color: v2.textMute,
      textTransform: 'uppercase',
      letterSpacing: '0.08em'
    }
  }, "Brand Kit \xB7 source"), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      fontSize: 11,
      color: v2.textMute,
      fontFamily: v2.mono
    }
  }, "Edit \u2192")), React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 10
    }
  }, React.createElement("div", {
    style: {
      width: 32,
      height: 32,
      background: '#e8e6df',
      color: '#0a0a0a',
      borderRadius: 5,
      display: 'grid',
      placeItems: 'center',
      fontWeight: 700,
      fontSize: 14
    }
  }, "C"), React.createElement("div", {
    style: {
      display: 'flex',
      gap: 3
    }
  }, ['#0a0a0a', '#e8e6df', '#a8946b', '#3a8a4a'].map(c => React.createElement("div", {
    key: c,
    style: {
      width: 18,
      height: 18,
      background: c,
      borderRadius: 4,
      border: `1px solid ${v2.border}`
    }
  }))), React.createElement("div", {
    style: {
      flex: 1,
      fontSize: 11,
      color: v2.textMute,
      fontFamily: v2.mono
    }
  }, "S\xF6hne")))), React.createElement("div", {
    style: {
      flex: 1,
      position: 'relative',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '8px 18px',
      borderBottom: `1px solid ${v2.border}`,
      fontSize: 11,
      color: v2.textMute,
      fontFamily: v2.mono
    }
  }, React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      padding: '4px 8px'
    }
  }, "\u2212"), React.createElement("span", null, "100%"), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      padding: '4px 8px'
    }
  }, "+"), React.createElement("span", {
    style: {
      width: 1,
      height: 14,
      background: v2.border,
      margin: '0 6px'
    }
  }), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      padding: '4px 8px'
    }
  }, "FIT"), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("span", null, "4\u20135 / 20")), React.createElement(FauxPreview, {
    dark: true,
    columns: 2
  }))));
};
window.V2Smart = V2Smart;
})();

/* === variants/v3-studio.jsx === */
(function(){
const v3 = {
  bg: '#fafaf7',
  panel: '#ffffff',
  panelMute: '#f4f2ec',
  border: '#e6e3dc',
  borderSoft: '#efece5',
  text: '#1a1a18',
  textMute: '#6b6960',
  textDim: '#9a9890',
  accent: '#2563eb',
  accentSoft: '#eef2ff',
  font: '"Geist", -apple-system, system-ui, sans-serif',
  mono: '"Geist Mono", ui-monospace, monospace'
};
const V3Group = ({
  label,
  children,
  divider = true
}) => React.createElement("div", {
  style: {
    padding: '12px 14px',
    borderBottom: divider ? `1px solid ${v3.borderSoft}` : 'none'
  }
}, label && React.createElement("div", {
  style: {
    fontSize: 10,
    fontFamily: v3.mono,
    color: v3.textMute,
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
    marginBottom: 9,
    display: 'flex',
    alignItems: 'center',
    gap: 6
  }
}, label), children);
const V3Field = ({
  label,
  children,
  half
}) => React.createElement("div", {
  style: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    flex: half ? 1 : 'unset'
  }
}, React.createElement("div", {
  style: {
    fontSize: 10.5,
    color: v3.textMute,
    fontFamily: v3.mono
  }
}, label), children);
const V3Input = ({
  value,
  suffix,
  mono = true
}) => React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    padding: '5px 8px',
    background: v3.panelMute,
    border: `1px solid ${v3.borderSoft}`,
    borderRadius: 5,
    fontSize: 12,
    fontFamily: mono ? v3.mono : v3.font
  }
}, React.createElement("span", {
  style: {
    flex: 1,
    color: v3.text
  }
}, value), suffix && React.createElement("span", {
  style: {
    color: v3.textDim,
    fontSize: 11
  }
}, suffix));
const V3Seg = ({
  options,
  active,
  onChange
}) => React.createElement("div", {
  style: {
    display: 'flex',
    background: v3.panelMute,
    padding: 2,
    borderRadius: 6,
    border: `1px solid ${v3.borderSoft}`
  }
}, options.map(o => React.createElement("button", {
  key: o.id,
  onClick: () => onChange && onChange(o.id),
  style: {
    all: 'unset',
    cursor: 'pointer',
    flex: 1,
    padding: '5px 8px',
    background: active === o.id ? '#fff' : 'transparent',
    boxShadow: active === o.id ? '0 1px 2px rgba(0,0,0,.08)' : 'none',
    borderRadius: 4,
    textAlign: 'center',
    fontSize: 11.5,
    color: active === o.id ? v3.text : v3.textMute,
    fontWeight: active === o.id ? 600 : 400,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5
  }
}, o.icon, o.label)));
const V3OutlineRow = ({
  icon,
  label,
  active,
  onClick,
  sub
}) => React.createElement("button", {
  onClick: onClick,
  style: {
    all: 'unset',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 4,
    padding: '10px 0',
    color: active ? v3.accent : v3.textMute,
    background: active ? v3.accentSoft : 'transparent',
    borderLeft: active ? `2px solid ${v3.accent}` : '2px solid transparent',
    width: '100%',
    boxSizing: 'border-box'
  }
}, icon, React.createElement("span", {
  style: {
    fontSize: 9.5,
    fontFamily: v3.mono,
    textTransform: 'uppercase',
    letterSpacing: '0.04em'
  }
}, label), sub && React.createElement("span", {
  style: {
    fontSize: 9,
    color: v3.textDim,
    fontFamily: v3.mono
  }
}, sub));
const V3Studio = () => {
  const [section, setSection] = React.useState('layout');
  const [layoutMode, setLayoutMode] = React.useState('grid');
  return React.createElement("div", {
    style: {
      width: '100%',
      height: '100%',
      background: v3.bg,
      color: v3.text,
      fontFamily: v3.font,
      display: 'flex',
      flexDirection: 'column',
      fontSize: 12.5
    }
  }, React.createElement("div", {
    style: {
      height: 48,
      display: 'flex',
      alignItems: 'center',
      padding: '0 14px',
      gap: 12,
      background: '#fff',
      borderBottom: `1px solid ${v3.border}`
    }
  }, React.createElement(Logo, {
    size: 24
  }), React.createElement("span", {
    style: {
      color: v3.textMute,
      fontFamily: v3.mono,
      fontSize: 10.5,
      textTransform: 'uppercase',
      letterSpacing: '0.05em'
    }
  }, "Swedign"), React.createElement("span", {
    style: {
      color: v3.textDim
    }
  }, "/"), React.createElement("span", {
    style: {
      fontWeight: 500,
      fontSize: 12.5
    }
  }, "COJA Spring '26.indd"), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '5px 10px',
      background: v3.panelMute,
      borderRadius: 6,
      fontSize: 11,
      color: v3.textMute,
      fontFamily: v3.mono
    }
  }, React.createElement(Icons.search, {
    size: 12
  }), " Find or run command", React.createElement("span", {
    style: {
      fontSize: 9.5,
      padding: '1px 4px',
      background: '#fff',
      border: `1px solid ${v3.border}`,
      borderRadius: 3
    }
  }, "\u2318K")), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("span", {
    style: {
      fontSize: 10.5,
      color: v3.textMute,
      fontFamily: v3.mono,
      textTransform: 'uppercase',
      letterSpacing: '0.05em'
    }
  }, "A4 \xB7 20p"), React.createElement("button", {
    style: {
      all: 'unset',
      padding: '5px 10px',
      border: `1px solid ${v3.border}`,
      borderRadius: 5,
      fontSize: 11.5,
      cursor: 'pointer'
    }
  }, "Share"), React.createElement("button", {
    style: {
      all: 'unset',
      padding: '5px 12px',
      background: v3.text,
      color: '#fff',
      borderRadius: 5,
      fontSize: 11.5,
      fontWeight: 500,
      cursor: 'pointer'
    }
  }, "Export")), React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      width: 64,
      background: v3.panel,
      borderRight: `1px solid ${v3.border}`,
      display: 'flex',
      flexDirection: 'column',
      paddingTop: 6
    }
  }, React.createElement(V3OutlineRow, {
    icon: React.createElement(Icons.template, {
      size: 18
    }),
    label: "Tmpl",
    active: section === 'template',
    onClick: () => setSection('template')
  }), React.createElement(V3OutlineRow, {
    icon: React.createElement(Icons.database, {
      size: 18
    }),
    label: "Data",
    sub: "47",
    active: section === 'data',
    onClick: () => setSection('data')
  }), React.createElement(V3OutlineRow, {
    icon: React.createElement(Icons.layout, {
      size: 18
    }),
    label: "Layout",
    active: section === 'layout',
    onClick: () => setSection('layout')
  }), React.createElement(V3OutlineRow, {
    icon: React.createElement(Icons.type, {
      size: 18
    }),
    label: "Type",
    active: section === 'type',
    onClick: () => setSection('type')
  }), React.createElement(V3OutlineRow, {
    icon: React.createElement(Icons.palette, {
      size: 18
    }),
    label: "Color",
    active: section === 'color',
    onClick: () => setSection('color')
  }), React.createElement(V3OutlineRow, {
    icon: React.createElement(Icons.pages, {
      size: 18
    }),
    label: "Pages",
    active: section === 'pages',
    onClick: () => setSection('pages')
  }), React.createElement(V3OutlineRow, {
    icon: React.createElement(Icons.layers, {
      size: 18
    }),
    label: "Elem",
    active: section === 'elem',
    onClick: () => setSection('elem')
  }), React.createElement("div", {
    style: {
      flex: 1
    }
  }), React.createElement(V3OutlineRow, {
    icon: React.createElement(Icons.brand, {
      size: 18
    }),
    label: "Brand"
  }), React.createElement(V3OutlineRow, {
    icon: React.createElement(Icons.settings, {
      size: 18
    }),
    label: "Setup"
  })), React.createElement("div", {
    style: {
      width: 280,
      background: '#fff',
      borderRight: `1px solid ${v3.border}`,
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      padding: '12px 14px 10px',
      borderBottom: `1px solid ${v3.border}`,
      display: 'flex',
      alignItems: 'center',
      gap: 8
    }
  }, React.createElement(Icons.layout, {
    size: 15,
    style: {
      color: v3.textMute
    }
  }), React.createElement("span", {
    style: {
      fontSize: 13,
      fontWeight: 600
    }
  }, "Layout"), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      color: v3.textDim
    }
  }, React.createElement(Icons.more, {
    size: 14
  }))), React.createElement("div", {
    style: {
      flex: 1,
      overflow: 'auto'
    }
  }, React.createElement(V3Group, {
    label: "Display"
  }, React.createElement(V3Seg, {
    active: layoutMode,
    onChange: setLayoutMode,
    options: [{
      id: 'table',
      label: 'Table',
      icon: React.createElement(Icons.list, {
        size: 11
      })
    }, {
      id: 'grid',
      label: 'Grid',
      icon: React.createElement(Icons.grid, {
        size: 11
      })
    }]
  })), React.createElement(V3Group, {
    label: "Grid"
  }, React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8
    }
  }, React.createElement(V3Field, {
    label: "Per row",
    half: true
  }, React.createElement(V3Input, {
    value: "2",
    suffix: "cards"
  })), React.createElement(V3Field, {
    label: "Gap",
    half: true
  }, React.createElement(V3Input, {
    value: "24",
    suffix: "px"
  }))), React.createElement("div", {
    style: {
      marginTop: 10
    }
  }, React.createElement(V3Field, {
    label: "Density"
  }, React.createElement(V3Seg, {
    active: "normal",
    options: [{
      id: 'compact',
      label: 'Compact'
    }, {
      id: 'normal',
      label: 'Normal'
    }, {
      id: 'airy',
      label: 'Airy'
    }]
  })))), React.createElement(V3Group, {
    label: "Card composition"
  }, React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 4
    }
  }, [{
    name: 'Image',
    on: true
  }, {
    name: 'Name',
    on: true,
    bold: true
  }, {
    name: 'Size',
    on: true,
    mono: true
  }, {
    name: 'Scent',
    on: true,
    mono: true
  }, {
    name: 'Category',
    on: true,
    mono: true
  }, {
    name: 'SKU',
    on: true,
    mono: true
  }, {
    name: 'Price',
    on: false,
    mono: true
  }].map((r, i) => React.createElement("div", {
    key: i,
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '5px 8px',
      background: r.on ? v3.panelMute : 'transparent',
      borderRadius: 4,
      fontSize: 11.5,
      fontFamily: r.mono ? v3.mono : v3.font,
      color: r.on ? v3.text : v3.textDim
    }
  }, React.createElement("div", {
    style: {
      width: 9,
      height: 9,
      borderRadius: 2,
      border: `1.5px solid ${r.on ? v3.accent : v3.textDim}`,
      background: r.on ? v3.accent : 'transparent',
      display: 'grid',
      placeItems: 'center',
      color: '#fff'
    }
  }, r.on && React.createElement(Icons.check, {
    size: 7,
    sw: 3
  })), React.createElement("span", {
    style: {
      flex: 1,
      fontWeight: r.bold ? 600 : 400
    }
  }, r.name), React.createElement("span", {
    style: {
      fontSize: 9.5,
      color: v3.textDim
    }
  }, "\u2261"))))), React.createElement(V3Group, {
    label: "Featured"
  }, React.createElement(V3Field, {
    label: "Highlight"
  }, React.createElement(V3Input, {
    value: "1st in category",
    mono: false
  })), React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8,
      marginTop: 8
    }
  }, React.createElement(V3Field, {
    label: "Size mult.",
    half: true
  }, React.createElement(V3Input, {
    value: "1.5\xD7"
  })), React.createElement(V3Field, {
    label: "Position",
    half: true
  }, React.createElement(V3Input, {
    value: "Top-left",
    mono: false
  })))), React.createElement(V3Group, {
    label: "Labels",
    divider: false
  }, React.createElement(V3Seg, {
    active: "caps",
    options: [{
      id: 'lower',
      label: 'name'
    }, {
      id: 'title',
      label: 'Name'
    }, {
      id: 'caps',
      label: 'NAME'
    }]
  })))), React.createElement("div", {
    style: {
      flex: 1,
      position: 'relative',
      display: 'flex',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      padding: '7px 14px',
      borderBottom: `1px solid ${v3.border}`,
      background: '#fff',
      fontSize: 11,
      color: v3.textMute,
      fontFamily: v3.mono
    }
  }, ['−', '100%', '+'].map((t, i) => React.createElement("button", {
    key: i,
    style: {
      all: 'unset',
      cursor: 'pointer',
      padding: '3px 7px',
      borderRadius: 4
    }
  }, t)), React.createElement("span", {
    style: {
      width: 1,
      height: 14,
      background: v3.border,
      margin: '0 4px'
    }
  }), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      padding: '3px 7px'
    }
  }, "FIT"), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("span", null, "4\u20135/20")), React.createElement(FauxPreview, {
    columns: 2
  })), React.createElement("div", {
    style: {
      width: 240,
      background: '#fff',
      borderLeft: `1px solid ${v3.border}`,
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      padding: '12px 14px 10px',
      borderBottom: `1px solid ${v3.border}`,
      display: 'flex',
      alignItems: 'center',
      gap: 8
    }
  }, React.createElement("div", {
    style: {
      width: 6,
      height: 6,
      background: v3.accent,
      borderRadius: 1
    }
  }), React.createElement("span", {
    style: {
      fontSize: 12.5,
      fontWeight: 600
    }
  }, "Selected \xB7 Name"), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      color: v3.textDim
    }
  }, React.createElement(Icons.close, {
    size: 13
  }))), React.createElement("div", {
    style: {
      flex: 1,
      overflow: 'auto'
    }
  }, React.createElement(V3Group, {
    label: "Type"
  }, React.createElement(V3Field, {
    label: "Font"
  }, React.createElement(V3Input, {
    value: "S\xF6hne",
    mono: false
  })), React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6,
      marginTop: 8
    }
  }, React.createElement(V3Field, {
    label: "Weight",
    half: true
  }, React.createElement(V3Input, {
    value: "Semibold",
    mono: false
  })), React.createElement(V3Field, {
    label: "Size",
    half: true
  }, React.createElement(V3Input, {
    value: "9",
    suffix: "pt"
  }))), React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6,
      marginTop: 8
    }
  }, React.createElement(V3Field, {
    label: "Tracking",
    half: true
  }, React.createElement(V3Input, {
    value: "0.04",
    suffix: "em"
  })), React.createElement(V3Field, {
    label: "Leading",
    half: true
  }, React.createElement(V3Input, {
    value: "1.2"
  })))), React.createElement(V3Group, {
    label: "Color"
  }, React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6,
      alignItems: 'center'
    }
  }, React.createElement("div", {
    style: {
      width: 28,
      height: 28,
      background: '#1a1a18',
      borderRadius: 5,
      border: `1px solid ${v3.border}`
    }
  }), React.createElement(V3Input, {
    value: "#1A1A18"
  }))), React.createElement(V3Group, {
    label: "Apply to",
    divider: false
  }, React.createElement(V3Seg, {
    active: "all",
    options: [{
      id: 'this',
      label: 'This'
    }, {
      id: 'all',
      label: 'All names'
    }]
  }), React.createElement("div", {
    style: {
      fontSize: 10.5,
      color: v3.textMute,
      marginTop: 8,
      lineHeight: 1.45
    }
  }, "Changes apply to all 47 product names in the catalog.")))))));
};
window.V3Studio = V3Studio;
})();

/* === variants/v4-adaptive.jsx === */
(function(){
const v4 = {
  bg: '#f7f5f0',
  panel: '#ffffff',
  panelMute: '#f4f2ec',
  border: '#e6e3dc',
  borderSoft: '#efece5',
  text: '#1a1a18',
  textMute: '#6b6960',
  textDim: '#9a9890',
  accent: '#7c5cff',
  accentSoft: '#efebff',
  okGreen: '#3a8a4a',
  blue: '#2563eb',
  font: '"Geist", -apple-system, system-ui, sans-serif',
  mono: '"Geist Mono", ui-monospace, monospace'
};
const V4StepCard = ({
  n,
  title,
  summary,
  active,
  done,
  children,
  onClick
}) => React.createElement("div", {
  style: {
    background: v4.panel,
    border: `1px solid ${active ? v4.accent : v4.border}`,
    borderRadius: 12,
    boxShadow: active ? '0 4px 16px rgba(124,92,255,0.08)' : 'none',
    overflow: 'hidden'
  }
}, React.createElement("button", {
  onClick: onClick,
  style: {
    all: 'unset',
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '14px 16px',
    cursor: 'pointer',
    width: '100%',
    boxSizing: 'border-box'
  }
}, React.createElement("div", {
  style: {
    width: 26,
    height: 26,
    borderRadius: 999,
    background: done ? v4.okGreen : active ? v4.accent : '#f0eee9',
    color: done || active ? '#fff' : v4.textMute,
    display: 'grid',
    placeItems: 'center',
    fontSize: 12,
    fontWeight: 600,
    flexShrink: 0
  }
}, done ? React.createElement(Icons.check, {
  size: 14,
  sw: 2.5
}) : n), React.createElement("div", {
  style: {
    flex: 1,
    minWidth: 0,
    textAlign: 'left'
  }
}, React.createElement("div", {
  style: {
    fontSize: 13,
    fontWeight: 600,
    color: v4.text,
    marginBottom: 2
  }
}, title), summary && !active && React.createElement("div", {
  style: {
    fontSize: 11.5,
    color: v4.textMute,
    fontFamily: v4.mono,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap'
  }
}, summary)), React.createElement("div", {
  style: {
    color: v4.textDim,
    transform: active ? 'rotate(90deg)' : 'none',
    transition: 'transform .2s'
  }
}, React.createElement(Icons.chev_right, {
  size: 14
}))), active && children && React.createElement("div", {
  style: {
    padding: '4px 16px 18px',
    borderTop: `1px solid ${v4.borderSoft}`
  }
}, children));
const SimplePanel = ({
  active,
  setActive,
  onProMode
}) => React.createElement("div", {
  style: {
    width: 360,
    background: v4.bg,
    padding: '18px 16px',
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
    overflow: 'auto',
    borderRight: `1px solid ${v4.border}`,
    boxSizing: 'border-box'
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '0 4px 6px'
  }
}, React.createElement("div", {
  style: {
    flex: 1,
    height: 4,
    background: '#e6e3dc',
    borderRadius: 999,
    overflow: 'hidden'
  }
}, React.createElement("div", {
  style: {
    width: `${active / 5 * 100}%`,
    height: '100%',
    background: v4.accent,
    transition: 'width .25s'
  }
})), React.createElement("span", {
  style: {
    fontSize: 10.5,
    color: v4.textMute,
    fontFamily: v4.mono
  }
}, active, "/5")), React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '9px 12px',
    background: '#fff',
    borderRadius: 9,
    border: `1px solid ${v4.border}`,
    color: v4.textMute,
    fontSize: 12.5,
    cursor: 'pointer'
  }
}, React.createElement(Icons.sparkle, {
  size: 14,
  style: {
    color: v4.accent
  }
}), React.createElement("span", null, "Ask AI or jump to anything\u2026"), React.createElement("span", {
  style: {
    marginLeft: 'auto',
    fontSize: 10,
    fontFamily: v4.mono,
    padding: '2px 5px',
    background: '#f0eee9',
    borderRadius: 3
  }
}, "\u2318K")), React.createElement(V4StepCard, {
  n: 1,
  title: "Choose a template",
  summary: "Editorial Grid \xB7 2 per row",
  active: active === 1,
  done: active > 1,
  onClick: () => setActive(active === 1 ? 0 : 1)
}, React.createElement("div", {
  style: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 8,
    marginTop: 10
  }
}, React.createElement(TemplateThumb, {
  kind: "editorial",
  label: "Editorial",
  selected: true
}), React.createElement(TemplateThumb, {
  kind: "grid",
  label: "Showcase"
}), React.createElement(TemplateThumb, {
  kind: "list",
  label: "Catalogue"
}), React.createElement(TemplateThumb, {
  kind: "hero",
  label: "Lookbook"
})), React.createElement("button", {
  style: {
    all: 'unset',
    marginTop: 12,
    padding: '9px 12px',
    width: '100%',
    boxSizing: 'border-box',
    background: v4.text,
    color: '#fff',
    borderRadius: 7,
    fontSize: 12,
    fontWeight: 500,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6
  }
}, "Browse all 6 templates ", React.createElement(Icons.arrow_right, {
  size: 12
}))), React.createElement(V4StepCard, {
  n: 2,
  title: "Pick products & data",
  summary: "47 of 312 products \xB7 6 columns",
  active: active === 2,
  onClick: () => setActive(active === 2 ? 0 : 2)
}), React.createElement(V4StepCard, {
  n: 3,
  title: "Layout",
  summary: "Visual grid \xB7 2 per row \xB7 normal density",
  active: active === 3,
  onClick: () => setActive(active === 3 ? 0 : 3)
}), React.createElement(V4StepCard, {
  n: 4,
  title: "Brand",
  summary: "S\xF6hne \xB7 3 colors \xB7 COJA logo",
  active: active === 4,
  onClick: () => setActive(active === 4 ? 0 : 4)
}), React.createElement(V4StepCard, {
  n: 5,
  title: "Pages & polish",
  summary: "A4 portrait \xB7 20 pages",
  active: active === 5,
  onClick: () => setActive(active === 5 ? 0 : 5)
}), React.createElement("div", {
  style: {
    flex: 1
  }
}), React.createElement("button", {
  onClick: onProMode,
  style: {
    all: 'unset',
    padding: '11px',
    textAlign: 'center',
    cursor: 'pointer',
    color: v4.textMute,
    fontSize: 11.5,
    border: `1px dashed ${v4.border}`,
    borderRadius: 7,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6
  }
}, React.createElement(Icons.settings, {
  size: 12
}), " Switch to Pro mode \xB7 all controls"));
const ProGroup = ({
  label,
  children,
  divider = true
}) => React.createElement("div", {
  style: {
    padding: '12px 14px',
    borderBottom: divider ? `1px solid ${v4.borderSoft}` : 'none'
  }
}, label && React.createElement("div", {
  style: {
    fontSize: 10,
    fontFamily: v4.mono,
    color: v4.textMute,
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
    marginBottom: 9
  }
}, label), children);
const ProField = ({
  label,
  children,
  half
}) => React.createElement("div", {
  style: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    flex: half ? 1 : 'unset'
  }
}, React.createElement("div", {
  style: {
    fontSize: 10.5,
    color: v4.textMute,
    fontFamily: v4.mono
  }
}, label), children);
const ProInput = ({
  value,
  suffix,
  mono = true
}) => React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    padding: '5px 8px',
    background: v4.panelMute,
    border: `1px solid ${v4.borderSoft}`,
    borderRadius: 5,
    fontSize: 12,
    fontFamily: mono ? v4.mono : v4.font
  }
}, React.createElement("span", {
  style: {
    flex: 1,
    color: v4.text
  }
}, value), suffix && React.createElement("span", {
  style: {
    color: v4.textDim,
    fontSize: 11
  }
}, suffix));
const ProSeg = ({
  options,
  active,
  onChange
}) => React.createElement("div", {
  style: {
    display: 'flex',
    background: v4.panelMute,
    padding: 2,
    borderRadius: 6,
    border: `1px solid ${v4.borderSoft}`
  }
}, options.map(o => React.createElement("button", {
  key: o.id,
  onClick: () => onChange && onChange(o.id),
  style: {
    all: 'unset',
    cursor: 'pointer',
    flex: 1,
    padding: '5px 8px',
    background: active === o.id ? '#fff' : 'transparent',
    boxShadow: active === o.id ? '0 1px 2px rgba(0,0,0,.08)' : 'none',
    borderRadius: 4,
    textAlign: 'center',
    fontSize: 11.5,
    color: active === o.id ? v4.text : v4.textMute,
    fontWeight: active === o.id ? 600 : 400,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5
  }
}, o.icon, o.label)));
const ProOutlineRow = ({
  icon,
  label,
  active,
  onClick,
  sub
}) => React.createElement("button", {
  onClick: onClick,
  style: {
    all: 'unset',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 4,
    padding: '10px 0',
    color: active ? v4.blue : v4.textMute,
    background: active ? '#eef2ff' : 'transparent',
    borderLeft: active ? `2px solid ${v4.blue}` : '2px solid transparent',
    width: '100%',
    boxSizing: 'border-box'
  }
}, icon, React.createElement("span", {
  style: {
    fontSize: 9.5,
    fontFamily: v4.mono,
    textTransform: 'uppercase',
    letterSpacing: '0.04em'
  }
}, label), sub && React.createElement("span", {
  style: {
    fontSize: 9,
    color: v4.textDim,
    fontFamily: v4.mono
  }
}, sub));
const ProPanel = ({
  onSimpleMode
}) => {
  const [section, setSection] = React.useState('layout');
  const [layoutMode, setLayoutMode] = React.useState('grid');
  return React.createElement(React.Fragment, null, React.createElement("div", {
    style: {
      width: 64,
      background: v4.panel,
      borderRight: `1px solid ${v4.border}`,
      display: 'flex',
      flexDirection: 'column',
      paddingTop: 6
    }
  }, React.createElement(ProOutlineRow, {
    icon: React.createElement(Icons.template, {
      size: 18
    }),
    label: "Tmpl",
    active: section === 'template',
    onClick: () => setSection('template')
  }), React.createElement(ProOutlineRow, {
    icon: React.createElement(Icons.database, {
      size: 18
    }),
    label: "Data",
    sub: "47",
    active: section === 'data',
    onClick: () => setSection('data')
  }), React.createElement(ProOutlineRow, {
    icon: React.createElement(Icons.layout, {
      size: 18
    }),
    label: "Layout",
    active: section === 'layout',
    onClick: () => setSection('layout')
  }), React.createElement(ProOutlineRow, {
    icon: React.createElement(Icons.type, {
      size: 18
    }),
    label: "Type",
    active: section === 'type',
    onClick: () => setSection('type')
  }), React.createElement(ProOutlineRow, {
    icon: React.createElement(Icons.palette, {
      size: 18
    }),
    label: "Color",
    active: section === 'color',
    onClick: () => setSection('color')
  }), React.createElement(ProOutlineRow, {
    icon: React.createElement(Icons.pages, {
      size: 18
    }),
    label: "Pages",
    active: section === 'pages',
    onClick: () => setSection('pages')
  }), React.createElement(ProOutlineRow, {
    icon: React.createElement(Icons.layers, {
      size: 18
    }),
    label: "Elem",
    active: section === 'elem',
    onClick: () => setSection('elem')
  }), React.createElement("div", {
    style: {
      flex: 1
    }
  }), React.createElement(ProOutlineRow, {
    icon: React.createElement(Icons.brand, {
      size: 18
    }),
    label: "Brand"
  }), React.createElement("button", {
    onClick: onSimpleMode,
    title: "Switch to Simple mode",
    style: {
      all: 'unset',
      cursor: 'pointer',
      padding: '12px 0',
      textAlign: 'center',
      color: v4.textMute,
      borderTop: `1px solid ${v4.border}`
    }
  }, React.createElement(Icons.back, {
    size: 16
  }), React.createElement("div", {
    style: {
      fontSize: 8.5,
      fontFamily: v4.mono,
      marginTop: 3,
      letterSpacing: '0.04em'
    }
  }, "SIMPLE"))), React.createElement("div", {
    style: {
      width: 280,
      background: '#fff',
      borderRight: `1px solid ${v4.border}`,
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      padding: '12px 14px 10px',
      borderBottom: `1px solid ${v4.border}`,
      display: 'flex',
      alignItems: 'center',
      gap: 8
    }
  }, React.createElement(Icons.layout, {
    size: 15,
    style: {
      color: v4.textMute
    }
  }), React.createElement("span", {
    style: {
      fontSize: 13,
      fontWeight: 600
    }
  }, "Layout"), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      color: v4.textDim
    }
  }, React.createElement(Icons.more, {
    size: 14
  }))), React.createElement("div", {
    style: {
      flex: 1,
      overflow: 'auto'
    }
  }, React.createElement(ProGroup, {
    label: "Display"
  }, React.createElement(ProSeg, {
    active: layoutMode,
    onChange: setLayoutMode,
    options: [{
      id: 'table',
      label: 'Table',
      icon: React.createElement(Icons.list, {
        size: 11
      })
    }, {
      id: 'grid',
      label: 'Grid',
      icon: React.createElement(Icons.grid, {
        size: 11
      })
    }]
  })), React.createElement(ProGroup, {
    label: "Grid"
  }, React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8
    }
  }, React.createElement(ProField, {
    label: "Per row",
    half: true
  }, React.createElement(ProInput, {
    value: "2",
    suffix: "cards"
  })), React.createElement(ProField, {
    label: "Gap",
    half: true
  }, React.createElement(ProInput, {
    value: "24",
    suffix: "px"
  }))), React.createElement("div", {
    style: {
      marginTop: 10
    }
  }, React.createElement(ProField, {
    label: "Density"
  }, React.createElement(ProSeg, {
    active: "normal",
    options: [{
      id: 'compact',
      label: 'Compact'
    }, {
      id: 'normal',
      label: 'Normal'
    }, {
      id: 'airy',
      label: 'Airy'
    }]
  })))), React.createElement(ProGroup, {
    label: "Card composition"
  }, React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 4
    }
  }, [{
    name: 'Image',
    on: true
  }, {
    name: 'Name',
    on: true,
    bold: true
  }, {
    name: 'Size',
    on: true,
    mono: true
  }, {
    name: 'Scent',
    on: true,
    mono: true
  }, {
    name: 'Category',
    on: true,
    mono: true
  }, {
    name: 'SKU',
    on: true,
    mono: true
  }, {
    name: 'Price',
    on: false,
    mono: true
  }].map((r, i) => React.createElement("div", {
    key: i,
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '5px 8px',
      background: r.on ? v4.panelMute : 'transparent',
      borderRadius: 4,
      fontSize: 11.5,
      fontFamily: r.mono ? v4.mono : v4.font,
      color: r.on ? v4.text : v4.textDim
    }
  }, React.createElement("div", {
    style: {
      width: 9,
      height: 9,
      borderRadius: 2,
      border: `1.5px solid ${r.on ? v4.blue : v4.textDim}`,
      background: r.on ? v4.blue : 'transparent',
      display: 'grid',
      placeItems: 'center',
      color: '#fff'
    }
  }, r.on && React.createElement(Icons.check, {
    size: 7,
    sw: 3
  })), React.createElement("span", {
    style: {
      flex: 1,
      fontWeight: r.bold ? 600 : 400
    }
  }, r.name), React.createElement("span", {
    style: {
      fontSize: 9.5,
      color: v4.textDim
    }
  }, "\u2261"))))), React.createElement(ProGroup, {
    label: "Featured"
  }, React.createElement(ProField, {
    label: "Highlight"
  }, React.createElement(ProInput, {
    value: "1st in category",
    mono: false
  })), React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8,
      marginTop: 8
    }
  }, React.createElement(ProField, {
    label: "Size mult.",
    half: true
  }, React.createElement(ProInput, {
    value: "1.5\xD7"
  })), React.createElement(ProField, {
    label: "Position",
    half: true
  }, React.createElement(ProInput, {
    value: "Top-left",
    mono: false
  })))), React.createElement(ProGroup, {
    label: "Labels",
    divider: false
  }, React.createElement(ProSeg, {
    active: "caps",
    options: [{
      id: 'lower',
      label: 'name'
    }, {
      id: 'title',
      label: 'Name'
    }, {
      id: 'caps',
      label: 'NAME'
    }]
  })))));
};
const V4Adaptive = ({
  initialMode = 'simple'
}) => {
  const [mode, setMode] = React.useState(initialMode);
  const [active, setActive] = React.useState(1);
  return React.createElement("div", {
    style: {
      width: '100%',
      height: '100%',
      background: v4.bg,
      color: v4.text,
      fontFamily: v4.font,
      display: 'flex',
      flexDirection: 'column',
      fontSize: 13
    }
  }, React.createElement("div", {
    style: {
      height: 56,
      display: 'flex',
      alignItems: 'center',
      padding: '0 18px',
      gap: 14,
      background: '#fff',
      borderBottom: `1px solid ${v4.border}`
    }
  }, React.createElement(Logo, {
    size: 28
  }), React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      fontSize: 12
    }
  }, React.createElement("span", {
    style: {
      color: v4.textMute,
      fontFamily: v4.mono,
      textTransform: 'uppercase',
      fontSize: 10,
      letterSpacing: '0.05em'
    }
  }, "Swedign /"), React.createElement("span", {
    style: {
      fontWeight: 600,
      color: v4.text
    }
  }, "COJA Hand Wash \u2014 Spring '26")), React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      justifyContent: 'center'
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      background: v4.panelMute,
      padding: 3,
      borderRadius: 8,
      border: `1px solid ${v4.borderSoft}`
    }
  }, React.createElement("button", {
    onClick: () => setMode('simple'),
    style: {
      all: 'unset',
      cursor: 'pointer',
      padding: '5px 14px',
      borderRadius: 6,
      background: mode === 'simple' ? '#fff' : 'transparent',
      boxShadow: mode === 'simple' ? '0 1px 2px rgba(0,0,0,.06)' : 'none',
      fontSize: 12,
      fontWeight: mode === 'simple' ? 600 : 500,
      color: mode === 'simple' ? v4.accent : v4.textMute,
      display: 'flex',
      alignItems: 'center',
      gap: 6
    }
  }, React.createElement(Icons.sparkle, {
    size: 12
  }), " Simple"), React.createElement("button", {
    onClick: () => setMode('pro'),
    style: {
      all: 'unset',
      cursor: 'pointer',
      padding: '5px 14px',
      borderRadius: 6,
      background: mode === 'pro' ? '#fff' : 'transparent',
      boxShadow: mode === 'pro' ? '0 1px 2px rgba(0,0,0,.06)' : 'none',
      fontSize: 12,
      fontWeight: mode === 'pro' ? 600 : 500,
      color: mode === 'pro' ? v4.blue : v4.textMute,
      display: 'flex',
      alignItems: 'center',
      gap: 6
    }
  }, React.createElement(Icons.settings, {
    size: 12
  }), " Pro"))), React.createElement("div", {
    style: {
      fontSize: 11,
      color: v4.textMute,
      fontFamily: v4.mono,
      padding: '6px 10px',
      background: '#f5f3ee',
      borderRadius: 6
    }
  }, "A4 \xB7 20 PAGES"), React.createElement("button", {
    style: {
      all: 'unset',
      padding: '7px 12px',
      borderRadius: 7,
      background: '#f0eee9',
      fontSize: 12,
      fontWeight: 500,
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      gap: 6
    }
  }, React.createElement(Icons.share, {
    size: 13
  }), " Share"), React.createElement("button", {
    style: {
      all: 'unset',
      padding: '7px 14px',
      borderRadius: 7,
      background: v4.text,
      color: '#fff',
      fontSize: 12,
      fontWeight: 500,
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      gap: 6
    }
  }, React.createElement(Icons.download, {
    size: 13
  }), " Export")), React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      overflow: 'hidden'
    }
  }, mode === 'simple' ? React.createElement(SimplePanel, {
    active: active,
    setActive: setActive,
    onProMode: () => setMode('pro')
  }) : React.createElement(ProPanel, {
    onSimpleMode: () => setMode('simple')
  }), React.createElement("div", {
    style: {
      flex: 1,
      position: 'relative',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '10px 18px',
      borderBottom: `1px solid ${v4.border}`,
      background: '#fff',
      fontSize: 11,
      color: v4.textMute,
      fontFamily: v4.mono
    }
  }, React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      padding: '4px 8px',
      background: '#f5f3ee',
      borderRadius: 5
    }
  }, "\u2212 100% +"), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      padding: '4px 8px'
    }
  }, "FIT"), React.createElement("span", {
    style: {
      flex: 1
    }
  }), mode === 'pro' && React.createElement("span", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      padding: '3px 9px',
      background: '#eef2ff',
      color: v4.blue,
      borderRadius: 999,
      fontSize: 10.5,
      fontWeight: 500
    }
  }, React.createElement("span", {
    style: {
      width: 5,
      height: 5,
      background: v4.blue,
      borderRadius: 999
    }
  }), "Pro \xB7 click any element to inspect"), React.createElement("span", null, "Pages 4\u20135 of 20")), React.createElement(FauxPreview, {
    columns: 2
  })), mode === 'pro' && React.createElement("div", {
    style: {
      width: 240,
      background: '#fff',
      borderLeft: `1px solid ${v4.border}`,
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      padding: '12px 14px 10px',
      borderBottom: `1px solid ${v4.border}`,
      display: 'flex',
      alignItems: 'center',
      gap: 8
    }
  }, React.createElement("div", {
    style: {
      width: 6,
      height: 6,
      background: v4.blue,
      borderRadius: 1
    }
  }), React.createElement("span", {
    style: {
      fontSize: 12.5,
      fontWeight: 600
    }
  }, "Selected \xB7 Name"), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      color: v4.textDim
    }
  }, React.createElement(Icons.close, {
    size: 13
  }))), React.createElement("div", {
    style: {
      flex: 1,
      overflow: 'auto'
    }
  }, React.createElement(ProGroup, {
    label: "Type"
  }, React.createElement(ProField, {
    label: "Font"
  }, React.createElement(ProInput, {
    value: "S\xF6hne",
    mono: false
  })), React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6,
      marginTop: 8
    }
  }, React.createElement(ProField, {
    label: "Weight",
    half: true
  }, React.createElement(ProInput, {
    value: "Semibold",
    mono: false
  })), React.createElement(ProField, {
    label: "Size",
    half: true
  }, React.createElement(ProInput, {
    value: "9",
    suffix: "pt"
  }))), React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6,
      marginTop: 8
    }
  }, React.createElement(ProField, {
    label: "Tracking",
    half: true
  }, React.createElement(ProInput, {
    value: "0.04",
    suffix: "em"
  })), React.createElement(ProField, {
    label: "Leading",
    half: true
  }, React.createElement(ProInput, {
    value: "1.2"
  })))), React.createElement(ProGroup, {
    label: "Color"
  }, React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6,
      alignItems: 'center'
    }
  }, React.createElement("div", {
    style: {
      width: 28,
      height: 28,
      background: '#1a1a18',
      borderRadius: 5,
      border: `1px solid ${v4.border}`
    }
  }), React.createElement(ProInput, {
    value: "#1A1A18"
  }))), React.createElement(ProGroup, {
    label: "Apply to",
    divider: false
  }, React.createElement(ProSeg, {
    active: "all",
    options: [{
      id: 'this',
      label: 'This'
    }, {
      id: 'all',
      label: 'All names'
    }]
  }), React.createElement("div", {
    style: {
      fontSize: 10.5,
      color: v4.textMute,
      marginTop: 8,
      lineHeight: 1.45
    }
  }, "Changes apply to all 47 product names in the catalog."))))));
};
window.V4Adaptive = V4Adaptive;
window.V4AdaptivePro = () => React.createElement(V4Adaptive, {
  initialMode: "pro"
});
})();

/* === variants/scr-inline-edit.jsx === */
(function(){
const sc = {
  bg: '#f7f5f0',
  panel: '#ffffff',
  panelMute: '#f4f2ec',
  border: '#e6e3dc',
  borderSoft: '#efece5',
  text: '#1a1a18',
  textMute: '#6b6960',
  textDim: '#9a9890',
  accent: '#7c5cff',
  accentSoft: '#efebff',
  blue: '#2563eb',
  okGreen: '#3a8a4a',
  warn: '#c8941f',
  scrim: 'rgba(20, 18, 14, 0.45)',
  font: '"Geist", -apple-system, system-ui, sans-serif',
  mono: '"Geist Mono", ui-monospace, monospace'
};
const Backdrop = ({
  dim = true
}) => React.createElement(React.Fragment, null, React.createElement("div", {
  style: {
    position: 'absolute',
    inset: 0,
    pointerEvents: 'none'
  }
}, React.createElement(V4Adaptive, {
  initialMode: "simple"
})), dim && React.createElement("div", {
  style: {
    position: 'absolute',
    inset: 0,
    background: sc.scrim,
    backdropFilter: 'blur(2px)'
  }
}));
const Btn = ({
  kind = 'ghost',
  children,
  onClick,
  style
}) => {
  const base = {
    all: 'unset',
    cursor: 'pointer',
    padding: '8px 14px',
    borderRadius: 7,
    fontSize: 12.5,
    fontWeight: 500,
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    justifyContent: 'center',
    boxSizing: 'border-box'
  };
  const kinds = {
    primary: {
      background: sc.text,
      color: '#fff'
    },
    accent: {
      background: sc.accent,
      color: '#fff'
    },
    ghost: {
      color: sc.text,
      border: `1px solid ${sc.border}`,
      background: '#fff'
    },
    quiet: {
      color: sc.textMute,
      background: 'transparent'
    }
  };
  return React.createElement("button", {
    onClick: onClick,
    style: {
      ...base,
      ...kinds[kind],
      ...style
    }
  }, children);
};
const PanelHead = ({
  title,
  subtitle,
  onClose,
  badge
}) => React.createElement("div", {
  style: {
    padding: '20px 24px 18px',
    borderBottom: `1px solid ${sc.borderSoft}`,
    display: 'flex',
    alignItems: 'flex-start',
    gap: 14
  }
}, React.createElement("div", {
  style: {
    flex: 1
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 10
  }
}, React.createElement("div", {
  style: {
    fontSize: 18,
    fontWeight: 600,
    letterSpacing: '-0.01em'
  }
}, title), badge && React.createElement("span", {
  style: {
    fontSize: 10,
    fontFamily: sc.mono,
    padding: '2px 7px',
    background: sc.accentSoft,
    color: sc.accent,
    borderRadius: 4,
    fontWeight: 500
  }
}, badge)), subtitle && React.createElement("div", {
  style: {
    fontSize: 12.5,
    color: sc.textMute,
    marginTop: 4,
    lineHeight: 1.45
  }
}, subtitle)), onClose && React.createElement("button", {
  onClick: onClose,
  style: {
    all: 'unset',
    cursor: 'pointer',
    width: 30,
    height: 30,
    borderRadius: 8,
    display: 'grid',
    placeItems: 'center',
    color: sc.textMute,
    background: sc.panelMute
  }
}, React.createElement(Icons.close, {
  size: 14
})));
const ScrInlineEdit = () => React.createElement("div", {
  style: {
    width: '100%',
    height: '100%',
    position: 'relative',
    fontFamily: sc.font,
    overflow: 'hidden'
  }
}, React.createElement(Backdrop, {
  dim: false
}), React.createElement("div", {
  style: {
    position: 'absolute',
    top: 354,
    left: 510,
    width: 230,
    height: 18,
    border: `1.5px solid ${sc.accent}`,
    borderRadius: 2,
    background: 'rgba(124,92,255,0.06)',
    pointerEvents: 'none'
  }
}, [{
  top: -3,
  left: -3
}, {
  top: -3,
  right: -3
}, {
  bottom: -3,
  left: -3
}, {
  bottom: -3,
  right: -3
}].map((p, i) => React.createElement("div", {
  key: i,
  style: {
    position: 'absolute',
    width: 6,
    height: 6,
    background: '#fff',
    border: `1.5px solid ${sc.accent}`,
    borderRadius: 1,
    ...p
  }
}))), React.createElement("div", {
  style: {
    position: 'absolute',
    top: 386,
    left: 480,
    width: 320,
    background: '#fff',
    borderRadius: 12,
    boxShadow: '0 4px 6px rgba(0,0,0,0.04), 0 12px 32px rgba(0,0,0,0.16), 0 0 0 1px rgba(0,0,0,0.05)',
    padding: '14px 16px',
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    color: sc.text,
    fontSize: 12.5
  }
}, React.createElement("div", {
  style: {
    position: 'absolute',
    top: -7,
    left: 30,
    width: 12,
    height: 12,
    background: '#fff',
    transform: 'rotate(45deg)',
    boxShadow: '-1px -1px 0 rgba(0,0,0,0.05)'
  }
}), React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 8
  }
}, React.createElement("div", {
  style: {
    fontSize: 11,
    fontFamily: sc.mono,
    color: sc.textMute,
    textTransform: 'uppercase',
    letterSpacing: '0.05em'
  }
}, "Editing \xB7 Name"), React.createElement("span", {
  style: {
    flex: 1
  }
}), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    color: sc.textDim,
    padding: 2
  }
}, React.createElement(Icons.settings, {
  size: 13
})), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    color: sc.textDim,
    padding: 2
  }
}, React.createElement(Icons.close, {
  size: 13
}))), React.createElement("div", {
  style: {
    padding: '7px 10px',
    background: sc.panelMute,
    borderRadius: 6,
    fontSize: 11.5,
    color: sc.textMute,
    fontFamily: sc.mono,
    display: 'flex',
    alignItems: 'center',
    gap: 6
  }
}, React.createElement("span", null, "S\xF6hne"), React.createElement("span", {
  style: {
    flex: 1
  }
}), React.createElement(Icons.chev_down, {
  size: 11
})), React.createElement("div", {
  style: {
    display: 'flex',
    gap: 6
  }
}, [{
  l: 'Reg',
  w: 400
}, {
  l: 'Med',
  w: 500
}, {
  l: 'Semi',
  w: 600,
  active: true
}, {
  l: 'Bold',
  w: 700
}].map(b => React.createElement("button", {
  key: b.l,
  style: {
    all: 'unset',
    cursor: 'pointer',
    flex: 1,
    padding: '6px 0',
    textAlign: 'center',
    fontSize: 11.5,
    fontWeight: b.w,
    border: `1px solid ${b.active ? sc.accent : sc.border}`,
    background: b.active ? sc.accentSoft : '#fff',
    color: b.active ? sc.accent : sc.text,
    borderRadius: 5
  }
}, b.l))), React.createElement("div", {
  style: {
    display: 'flex',
    gap: 8
  }
}, React.createElement("div", {
  style: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    gap: 4
  }
}, React.createElement("div", {
  style: {
    fontSize: 10.5,
    color: sc.textMute,
    fontFamily: sc.mono
  }
}, "Size"), React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    padding: '5px 8px',
    background: sc.panelMute,
    borderRadius: 5,
    border: `1px solid ${sc.borderSoft}`
  }
}, React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    color: sc.textMute,
    padding: '0 2px'
  }
}, "\u2212"), React.createElement("span", {
  style: {
    flex: 1,
    textAlign: 'center',
    fontFamily: sc.mono,
    fontSize: 12
  }
}, "9"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    color: sc.textMute,
    padding: '0 2px'
  }
}, "+"), React.createElement("span", {
  style: {
    color: sc.textDim,
    fontSize: 11
  }
}, "pt"))), React.createElement("div", {
  style: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    gap: 4
  }
}, React.createElement("div", {
  style: {
    fontSize: 10.5,
    color: sc.textMute,
    fontFamily: sc.mono
  }
}, "Color"), React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '5px 8px',
    background: sc.panelMute,
    borderRadius: 5,
    border: `1px solid ${sc.borderSoft}`
  }
}, React.createElement("div", {
  style: {
    width: 16,
    height: 16,
    background: '#1a1a18',
    borderRadius: 3,
    border: `1px solid ${sc.border}`
  }
}), React.createElement("span", {
  style: {
    flex: 1,
    fontFamily: sc.mono,
    fontSize: 11.5
  }
}, "#1A1A18")))), React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '4px 0'
  }
}, ['left', 'center', 'right'].map((a, i) => React.createElement("button", {
  key: a,
  style: {
    all: 'unset',
    cursor: 'pointer',
    width: 28,
    height: 26,
    display: 'grid',
    placeItems: 'center',
    borderRadius: 5,
    background: i === 0 ? sc.panelMute : 'transparent',
    color: i === 0 ? sc.text : sc.textMute
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
    alignItems: a === 'center' ? 'center' : a === 'right' ? 'flex-end' : 'flex-start'
  }
}, React.createElement("div", {
  style: {
    width: 12,
    height: 1.5,
    background: 'currentColor'
  }
}), React.createElement("div", {
  style: {
    width: 8,
    height: 1.5,
    background: 'currentColor'
  }
}), React.createElement("div", {
  style: {
    width: 12,
    height: 1.5,
    background: 'currentColor'
  }
})))), React.createElement("span", {
  style: {
    flex: 1
  }
}), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11.5,
    color: sc.accent,
    fontFamily: sc.mono
  }
}, "More \u2192")), React.createElement("div", {
  style: {
    background: '#fafaf7',
    border: `1px solid ${sc.borderSoft}`,
    borderRadius: 8,
    padding: 10,
    display: 'flex',
    flexDirection: 'column',
    gap: 8
  }
}, React.createElement("div", {
  style: {
    fontSize: 10.5,
    color: sc.textMute,
    fontFamily: sc.mono,
    textTransform: 'uppercase',
    letterSpacing: '0.05em'
  }
}, "Apply to"), React.createElement("div", {
  style: {
    display: 'flex',
    gap: 6
  }
}, React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    flex: 1,
    padding: '7px 10px',
    background: sc.accent,
    color: '#fff',
    borderRadius: 5,
    fontSize: 11.5,
    textAlign: 'center',
    fontWeight: 500,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6
  }
}, React.createElement(Icons.check, {
  size: 11,
  sw: 2.5
}), " All 47 names"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    flex: 1,
    padding: '7px 10px',
    background: '#fff',
    border: `1px solid ${sc.border}`,
    color: sc.text,
    borderRadius: 5,
    fontSize: 11.5,
    textAlign: 'center'
  }
}, "Just this")), React.createElement("div", {
  style: {
    fontSize: 10.5,
    color: sc.textMute,
    lineHeight: 1.45
  }
}, "Default applies your change to every product name in the catalog. Switch to \"Just this\" for one-off edits."))), React.createElement("div", {
  style: {
    position: 'absolute',
    bottom: 16,
    right: 16,
    padding: '8px 12px',
    background: '#fff',
    borderRadius: 7,
    boxShadow: '0 2px 8px rgba(0,0,0,0.08), 0 0 0 1px rgba(0,0,0,0.05)',
    fontSize: 11.5,
    color: sc.textMute,
    fontFamily: sc.mono,
    maxWidth: 280
  }
}, "Triggered by clicking any text in the preview. Lighter than Pro mode's inspector \u2014 only the most-used props, plus the \"apply to all\" scope toggle."));
window.ScrInlineEdit = ScrInlineEdit;
Object.assign(window, {
  sc,
  Backdrop,
  Btn,
  PanelHead
});
})();

/* === variants/scr-templates.jsx === */
(function(){
const TemplatePreview = ({
  kind,
  accent = '#1a1a18',
  bg = '#fff',
  title,
  dark
}) => {
  const blockColor = dark ? '#2a2a26' : '#f0eee9';
  const lineColor = dark ? '#3a3a35' : '#d4d2cc';
  return React.createElement("div", {
    style: {
      width: '100%',
      height: '100%',
      background: bg,
      padding: '14px 12px',
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      gap: 8,
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      fontSize: 5,
      fontFamily: 'Geist Mono, monospace',
      color: dark ? '#888' : '#999',
      textTransform: 'uppercase',
      letterSpacing: '0.08em'
    }
  }, React.createElement("span", null, "COJA \xB7 Hands"), React.createElement("span", null, "\u2014 4 \u2014")), kind === 'editorial' && React.createElement(React.Fragment, null, React.createElement("div", {
    style: {
      fontSize: 9,
      fontWeight: 600,
      color: dark ? '#e8e6df' : '#1a1a18',
      marginBottom: 2
    }
  }, "Bergamot & Sage"), React.createElement("div", {
    style: {
      height: '50%',
      background: blockColor,
      position: 'relative',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      position: 'absolute',
      inset: '20% 30%',
      background: dark ? '#3a3a35' : '#d4d2cc'
    }
  })), React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: 6,
      flex: 1
    }
  }, [1, 2].map(i => React.createElement("div", {
    key: i,
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 2
    }
  }, React.createElement("div", {
    style: {
      flex: 1,
      background: blockColor
    }
  }), React.createElement("div", {
    style: {
      width: '60%',
      height: 1.5,
      background: lineColor
    }
  }), React.createElement("div", {
    style: {
      width: '40%',
      height: 1.5,
      background: lineColor
    }
  }))))), kind === 'grid' && React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(3, 1fr)',
      gap: 4,
      flex: 1
    }
  }, [0, 1, 2, 3, 4, 5].map(i => React.createElement("div", {
    key: i,
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 2
    }
  }, React.createElement("div", {
    style: {
      flex: 1,
      background: blockColor
    }
  }), React.createElement("div", {
    style: {
      width: '70%',
      height: 1.5,
      background: lineColor
    }
  }), React.createElement("div", {
    style: {
      width: '40%',
      height: 1,
      background: lineColor
    }
  })))), kind === 'list' && React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 4,
      flex: 1,
      paddingTop: 4
    }
  }, [0, 1, 2, 3, 4].map(i => React.createElement("div", {
    key: i,
    style: {
      display: 'flex',
      gap: 6,
      alignItems: 'center',
      paddingBottom: 3,
      borderBottom: `1px solid ${lineColor}`
    }
  }, React.createElement("div", {
    style: {
      width: 14,
      height: 14,
      background: blockColor,
      flexShrink: 0
    }
  }), React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      gap: 1.5
    }
  }, React.createElement("div", {
    style: {
      width: '70%',
      height: 1.5,
      background: lineColor
    }
  }), React.createElement("div", {
    style: {
      width: '40%',
      height: 1,
      background: lineColor
    }
  })), React.createElement("div", {
    style: {
      width: 14,
      height: 1.5,
      background: lineColor
    }
  })))), kind === 'hero' && React.createElement(React.Fragment, null, React.createElement("div", {
    style: {
      height: '45%',
      background: accent,
      position: 'relative',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      position: 'absolute',
      inset: '25% 35%',
      background: 'rgba(255,255,255,0.2)'
    }
  })), React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 2,
      marginTop: 4
    }
  }, React.createElement("div", {
    style: {
      width: '50%',
      height: 2.5,
      background: dark ? '#e8e6df' : '#1a1a18'
    }
  }), React.createElement("div", {
    style: {
      width: '30%',
      height: 1.5,
      background: lineColor
    }
  })), React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr 1fr',
      gap: 4,
      flex: 1
    }
  }, [0, 1, 2].map(i => React.createElement("div", {
    key: i,
    style: {
      background: blockColor
    }
  })))), kind === 'spec' && React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6,
      flex: 1
    }
  }, React.createElement("div", {
    style: {
      width: '38%',
      background: blockColor
    }
  }), React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      gap: 3,
      paddingTop: 2
    }
  }, React.createElement("div", {
    style: {
      width: '80%',
      height: 2,
      background: dark ? '#e8e6df' : '#1a1a18'
    }
  }), [0, 1, 2, 3, 4, 5].map(i => React.createElement("div", {
    key: i,
    style: {
      display: 'flex',
      gap: 4,
      marginTop: 1
    }
  }, React.createElement("div", {
    style: {
      width: 14,
      height: 1,
      background: lineColor
    }
  }), React.createElement("div", {
    style: {
      flex: 1,
      height: 1,
      background: lineColor
    }
  }))))), kind === 'lookbook' && React.createElement(React.Fragment, null, React.createElement("div", {
    style: {
      flex: 1,
      background: blockColor,
      position: 'relative',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      position: 'absolute',
      inset: '12% 22%',
      background: dark ? '#3a3a35' : '#d4d2cc'
    }
  })), React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'flex-end'
    }
  }, React.createElement("div", null, React.createElement("div", {
    style: {
      width: 40,
      height: 2,
      background: dark ? '#e8e6df' : '#1a1a18',
      marginBottom: 2
    }
  }), React.createElement("div", {
    style: {
      width: 24,
      height: 1,
      background: lineColor
    }
  })), React.createElement("div", {
    style: {
      fontSize: 5,
      fontFamily: 'Geist Mono, monospace',
      color: dark ? '#888' : '#999'
    }
  }, "SS26"))));
};
const TEMPLATES = [{
  id: 'editorial',
  name: 'Editorial Grid',
  tag: 'Most popular',
  desc: '2-up spreads, hero on the left, captions inline. Best for storytelling.',
  pages: '12–24 pages',
  good: 'Premium · narrative'
}, {
  id: 'grid',
  name: 'Showcase Grid',
  tag: null,
  desc: '6-up grid pages, equal weight per product. Best for full assortments.',
  pages: '8–40 pages',
  good: 'Wholesale · big SKU count'
}, {
  id: 'list',
  name: 'Catalogue List',
  desc: 'Row per product with image + specs. Best for technical/B2B catalogs.',
  pages: '4–60 pages',
  good: 'B2B · spec-heavy'
}, {
  id: 'hero',
  name: 'Hero Lookbook',
  desc: 'One feature image per spread + tiny support grid. Best for new launches.',
  pages: '6–16 pages',
  good: 'Seasonal · launches'
}, {
  id: 'spec',
  name: 'Spec Sheet',
  desc: 'Image + tabular data. Designed for engineering or compliance.',
  pages: '1 per product',
  good: 'Spec · technical'
}, {
  id: 'lookbook',
  name: 'Editorial Lookbook',
  tag: 'New',
  desc: 'Full-bleed photography with minimal text. Best for fashion or beauty.',
  pages: '20–80 pages',
  good: 'Fashion · beauty'
}];
const ScrTemplates = () => {
  const [selected, setSelected] = React.useState('editorial');
  return React.createElement("div", {
    style: {
      width: '100%',
      height: '100%',
      position: 'relative',
      fontFamily: sc.font,
      overflow: 'hidden'
    }
  }, React.createElement(Backdrop, null), React.createElement("div", {
    style: {
      position: 'absolute',
      inset: '40px 60px',
      background: '#fff',
      borderRadius: 16,
      boxShadow: '0 12px 48px rgba(0,0,0,0.25), 0 0 0 1px rgba(0,0,0,0.05)',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden'
    }
  }, React.createElement(PanelHead, {
    title: "Choose a template",
    subtitle: "All 6 templates work with your 47 selected products. Previews show your real data.",
    onClose: () => {},
    badge: "6 templates"
  }), React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '14px 24px',
      borderBottom: `1px solid ${sc.borderSoft}`
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '7px 12px',
      background: sc.panelMute,
      borderRadius: 7,
      flex: 1,
      maxWidth: 320
    }
  }, React.createElement(Icons.search, {
    size: 13,
    style: {
      color: sc.textMute
    }
  }), React.createElement("span", {
    style: {
      fontSize: 12.5,
      color: sc.textDim,
      flex: 1
    }
  }, "Search templates\u2026")), ['All 6', 'Editorial', 'Grid', 'List', 'Hero'].map((t, i) => React.createElement("button", {
    key: t,
    style: {
      all: 'unset',
      cursor: 'pointer',
      padding: '5px 11px',
      borderRadius: 999,
      fontSize: 11.5,
      background: i === 0 ? sc.text : 'transparent',
      color: i === 0 ? '#fff' : sc.textMute,
      border: i === 0 ? 'none' : `1px solid ${sc.border}`
    }
  }, t)), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("span", {
    style: {
      fontSize: 11,
      color: sc.textMute,
      fontFamily: sc.mono
    }
  }, "Sorted \xB7 Most used")), React.createElement("div", {
    style: {
      flex: 1,
      overflow: 'auto',
      padding: '20px 24px'
    }
  }, React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(3, 1fr)',
      gap: 20
    }
  }, TEMPLATES.map(t => {
    const isSel = selected === t.id;
    return React.createElement("button", {
      key: t.id,
      onClick: () => setSelected(t.id),
      style: {
        all: 'unset',
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'column',
        background: '#fff',
        borderRadius: 10,
        outline: `${isSel ? 2 : 1}px solid ${isSel ? sc.accent : sc.border}`,
        outlineOffset: isSel ? -2 : -1,
        overflow: 'hidden',
        transition: 'outline-color .12s',
        boxShadow: isSel ? '0 4px 16px rgba(124,92,255,0.12)' : 'none'
      }
    }, React.createElement("div", {
      style: {
        aspectRatio: '420 / 297',
        width: '100%',
        background: sc.panelMute,
        padding: 14,
        boxSizing: 'border-box',
        display: 'flex',
        gap: 8,
        position: 'relative'
      }
    }, React.createElement("div", {
      style: {
        flex: 1,
        background: '#fff',
        boxShadow: '0 1px 3px rgba(0,0,0,0.06)'
      }
    }, React.createElement(TemplatePreview, {
      kind: t.id
    })), React.createElement("div", {
      style: {
        flex: 1,
        background: '#fff',
        boxShadow: '0 1px 3px rgba(0,0,0,0.06)'
      }
    }, React.createElement(TemplatePreview, {
      kind: t.id
    })), t.tag && React.createElement("span", {
      style: {
        position: 'absolute',
        top: 10,
        left: 10,
        fontSize: 9.5,
        fontFamily: sc.mono,
        padding: '2px 6px',
        background: t.tag === 'New' ? '#1a1a18' : sc.accent,
        color: '#fff',
        borderRadius: 3,
        letterSpacing: '0.05em',
        textTransform: 'uppercase'
      }
    }, t.tag), isSel && React.createElement("div", {
      style: {
        position: 'absolute',
        top: 10,
        right: 10,
        width: 22,
        height: 22,
        background: sc.accent,
        borderRadius: 999,
        display: 'grid',
        placeItems: 'center',
        color: '#fff'
      }
    }, React.createElement(Icons.check, {
      size: 12,
      sw: 2.8
    }))), React.createElement("div", {
      style: {
        padding: '14px 16px',
        display: 'flex',
        flexDirection: 'column',
        gap: 6
      }
    }, React.createElement("div", {
      style: {
        fontSize: 13,
        fontWeight: 600
      }
    }, t.name), React.createElement("div", {
      style: {
        fontSize: 11.5,
        color: sc.textMute,
        lineHeight: 1.45,
        minHeight: 32
      }
    }, t.desc), React.createElement("div", {
      style: {
        display: 'flex',
        gap: 6,
        marginTop: 4
      }
    }, React.createElement("span", {
      style: {
        fontSize: 10,
        fontFamily: sc.mono,
        padding: '2px 7px',
        background: sc.panelMute,
        borderRadius: 3,
        color: sc.textMute
      }
    }, t.pages), React.createElement("span", {
      style: {
        fontSize: 10,
        fontFamily: sc.mono,
        padding: '2px 7px',
        background: sc.panelMute,
        borderRadius: 3,
        color: sc.textMute
      }
    }, t.good))));
  }))), React.createElement("div", {
    style: {
      padding: '14px 24px',
      borderTop: `1px solid ${sc.borderSoft}`,
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      background: '#fafaf8'
    }
  }, React.createElement("div", {
    style: {
      fontSize: 12,
      color: sc.textMute
    }
  }, React.createElement("span", {
    style: {
      color: sc.text,
      fontWeight: 500
    }
  }, "Editorial Grid"), " selected \xB7 keeps your products, columns, and brand kit."), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement(Btn, {
    kind: "quiet"
  }, "Preview full size"), React.createElement(Btn, {
    kind: "ghost"
  }, "Cancel"), React.createElement(Btn, {
    kind: "primary"
  }, "Use this template ", React.createElement(Icons.arrow_right, {
    size: 12
  })))));
};
window.ScrTemplates = ScrTemplates;
})();

/* === variants/scr-data-picker.jsx === */
(function(){
const PRODUCTS = [{
  id: 1,
  name: 'Bergamot & Sage Hand Wash',
  cat: 'Hands',
  scent: 'Bergamot & Sage',
  size: '250ml',
  sku: '166070',
  price: '€18',
  sel: true,
  hue: 110
}, {
  id: 2,
  name: 'Wild Juniper Hand Wash',
  cat: 'Hands',
  scent: 'Juniper',
  size: '250ml',
  sku: '166080',
  price: '€18',
  sel: true,
  hue: 130
}, {
  id: 3,
  name: 'Cedar Mist Hand Wash',
  cat: 'Hands',
  scent: 'Cedar',
  size: '250ml',
  sku: '166090',
  price: '€18',
  sel: true,
  hue: 90
}, {
  id: 4,
  name: 'Oyster Fresh Hand Wash',
  cat: 'Hands',
  scent: 'Oyster',
  size: '250ml',
  sku: '166059',
  price: '€18',
  sel: true,
  hue: 200
}, {
  id: 5,
  name: 'Green Pepper Hand Wash',
  cat: 'Hands',
  scent: 'Green Pepper',
  size: '250ml',
  sku: '166058',
  price: '€18',
  sel: true,
  hue: 140
}, {
  id: 6,
  name: 'Salt Bloom Hand Wash',
  cat: 'Hands',
  scent: 'Salt',
  size: '250ml',
  sku: '166101',
  price: '€18',
  sel: true,
  hue: 220
}, {
  id: 7,
  name: 'Restorative Hair Mask',
  cat: 'Hair',
  scent: 'Unscented',
  size: '150ml',
  sku: '210045',
  price: '€42',
  sel: false,
  hue: 30
}, {
  id: 8,
  name: 'Scalp Detox Shampoo',
  cat: 'Hair',
  scent: 'Eucalyptus',
  size: '300ml',
  sku: '210046',
  price: '€32',
  sel: false,
  hue: 160
}, {
  id: 9,
  name: 'Daily Body Lotion',
  cat: 'Body',
  scent: 'Vanilla & Oat',
  size: '500ml',
  sku: '180012',
  price: '€28',
  sel: false,
  hue: 60
}];
const COLUMNS = [{
  id: 'image',
  label: 'Image',
  sample: '○',
  selected: true,
  locked: true,
  type: 'media'
}, {
  id: 'name',
  label: 'Name',
  sample: 'Bergamot & Sage',
  selected: true,
  type: 'text'
}, {
  id: 'size',
  label: 'Size',
  sample: '250ml',
  selected: true,
  type: 'text'
}, {
  id: 'scent',
  label: 'Scent',
  sample: 'Bergamot & Sage',
  selected: true,
  type: 'text'
}, {
  id: 'cat',
  label: 'Category',
  sample: 'Hands',
  selected: true,
  type: 'text'
}, {
  id: 'sku',
  label: 'SKU',
  sample: '166070',
  selected: true,
  type: 'text'
}, {
  id: 'price',
  label: 'Price (EUR)',
  sample: '€18.00',
  selected: false,
  type: 'number'
}, {
  id: 'price_usd',
  label: 'Price (USD)',
  sample: '$19.50',
  selected: false,
  type: 'number'
}, {
  id: 'descr',
  label: 'Description',
  sample: 'A foaming, plant-based…',
  selected: false,
  type: 'text'
}, {
  id: 'ingredients',
  label: 'Ingredients',
  sample: 'Aqua, Glycerin…',
  selected: false,
  type: 'text'
}, {
  id: 'origin',
  label: 'Origin',
  sample: 'Made in Sweden',
  selected: false,
  type: 'text'
}, {
  id: 'rating',
  label: 'Rating',
  sample: '4.8 ★',
  selected: false,
  type: 'number'
}];
const Swatch = ({
  hue
}) => React.createElement("div", {
  style: {
    width: 32,
    height: 32,
    borderRadius: 4,
    flexShrink: 0,
    background: `oklch(0.92 0.014 ${hue})`,
    backgroundImage: 'repeating-linear-gradient(135deg, rgba(0,0,0,.04) 0 1px, transparent 1px 8px)',
    position: 'relative',
    overflow: 'hidden'
  }
}, React.createElement("div", {
  style: {
    position: 'absolute',
    inset: '28% 28%',
    background: `oklch(0.78 0.022 ${hue})`
  }
}));
const ScrDataPicker = () => {
  return React.createElement("div", {
    style: {
      width: '100%',
      height: '100%',
      position: 'relative',
      fontFamily: sc.font,
      overflow: 'hidden'
    }
  }, React.createElement(Backdrop, null), React.createElement("div", {
    style: {
      position: 'absolute',
      inset: '30px 50px',
      background: '#fff',
      borderRadius: 16,
      boxShadow: '0 12px 48px rgba(0,0,0,0.25), 0 0 0 1px rgba(0,0,0,0.05)',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden'
    }
  }, React.createElement(PanelHead, {
    title: "Pick products & data",
    subtitle: "What rows (products) and columns (fields) should appear in your catalog. Choose freely \u2014 changes apply when you click Apply.",
    onClose: () => {}
  }), React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      flex: 1.4,
      display: 'flex',
      flexDirection: 'column',
      borderRight: `1px solid ${sc.borderSoft}`,
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      padding: '14px 20px',
      borderBottom: `1px solid ${sc.borderSoft}`,
      display: 'flex',
      flexDirection: 'column',
      gap: 10
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8,
      alignItems: 'center'
    }
  }, React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '8px 12px',
      background: sc.panelMute,
      borderRadius: 7
    }
  }, React.createElement(Icons.search, {
    size: 13,
    style: {
      color: sc.textMute
    }
  }), React.createElement("span", {
    style: {
      fontSize: 12.5,
      color: sc.text,
      flex: 1
    }
  }, "hand"), React.createElement("span", {
    style: {
      fontSize: 11,
      color: sc.textMute,
      fontFamily: sc.mono
    }
  }, "6 matches")), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      padding: '8px 12px',
      borderRadius: 7,
      background: sc.panelMute,
      fontSize: 12,
      color: sc.text,
      display: 'flex',
      alignItems: 'center',
      gap: 6
    }
  }, React.createElement(Icons.filter, {
    size: 13
  }), " Filters ", React.createElement("span", {
    style: {
      fontSize: 9.5,
      padding: '1px 5px',
      background: sc.accent,
      color: '#fff',
      borderRadius: 999
    }
  }, "2"))), React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6,
      flexWrap: 'wrap'
    }
  }, [{
    l: 'Category: Hands',
    active: true
  }, {
    l: 'Size: 250ml',
    active: true
  }, {
    l: 'In stock',
    active: false
  }, {
    l: 'New in 2026',
    active: false
  }].map(c => React.createElement("span", {
    key: c.l,
    style: {
      fontSize: 11,
      padding: '4px 9px',
      borderRadius: 999,
      background: c.active ? sc.accentSoft : '#fff',
      color: c.active ? sc.accent : sc.textMute,
      border: `1px solid ${c.active ? sc.accentSoft : sc.border}`,
      fontFamily: sc.mono,
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4
    }
  }, c.active && React.createElement(Icons.check, {
    size: 9,
    sw: 2.5
  }), c.l)))), React.createElement("div", {
    style: {
      padding: '10px 20px',
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      borderBottom: `1px solid ${sc.borderSoft}`,
      background: '#fafaf8'
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8
    }
  }, React.createElement("div", {
    style: {
      width: 16,
      height: 16,
      borderRadius: 3,
      background: sc.accent,
      display: 'grid',
      placeItems: 'center',
      color: '#fff'
    }
  }, React.createElement(Icons.check, {
    size: 10,
    sw: 2.8
  })), React.createElement("span", {
    style: {
      fontSize: 12.5,
      fontWeight: 500
    }
  }, "6 of 6 selected"), React.createElement("span", {
    style: {
      fontSize: 11,
      color: sc.textMute
    }
  }, "\xB7 47 in catalog \xB7 312 in database")), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      fontSize: 11.5,
      color: sc.textMute
    }
  }, "Clear"), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      fontSize: 11.5,
      color: sc.accent,
      fontFamily: sc.mono
    }
  }, "Select all in view")), React.createElement("div", {
    style: {
      flex: 1,
      overflow: 'auto'
    }
  }, React.createElement("div", {
    style: {
      padding: '8px 20px',
      background: '#fafaf8',
      fontSize: 10.5,
      fontFamily: sc.mono,
      color: sc.textMute,
      textTransform: 'uppercase',
      letterSpacing: '0.08em',
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      position: 'sticky',
      top: 0
    }
  }, React.createElement(Icons.chev_down, {
    size: 11
  }), " Hands \xB7 6 products"), PRODUCTS.filter(p => p.cat === 'Hands').map(p => React.createElement("div", {
    key: p.id,
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      padding: '10px 20px',
      borderBottom: `1px solid ${sc.borderSoft}`,
      background: p.sel ? sc.accentSoft + '40' : '#fff',
      cursor: 'pointer'
    }
  }, React.createElement("div", {
    style: {
      width: 16,
      height: 16,
      borderRadius: 3,
      border: `1.5px solid ${p.sel ? sc.accent : sc.borderSoft}`,
      background: p.sel ? sc.accent : '#fff',
      display: 'grid',
      placeItems: 'center',
      color: '#fff',
      flexShrink: 0
    }
  }, p.sel && React.createElement(Icons.check, {
    size: 10,
    sw: 2.8
  })), React.createElement(Swatch, {
    hue: p.hue
  }), React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, React.createElement("div", {
    style: {
      fontSize: 12.5,
      fontWeight: 500,
      marginBottom: 2
    }
  }, p.name), React.createElement("div", {
    style: {
      fontSize: 11,
      color: sc.textMute,
      fontFamily: sc.mono,
      display: 'flex',
      gap: 8
    }
  }, React.createElement("span", null, p.size), React.createElement("span", {
    style: {
      color: sc.textDim
    }
  }, "\xB7"), React.createElement("span", null, p.scent), React.createElement("span", {
    style: {
      color: sc.textDim
    }
  }, "\xB7"), React.createElement("span", null, p.sku))), React.createElement("div", {
    style: {
      fontSize: 12,
      fontFamily: sc.mono,
      color: sc.text
    }
  }, p.price))), React.createElement("div", {
    style: {
      padding: '8px 20px',
      background: '#fafaf8',
      fontSize: 10.5,
      fontFamily: sc.mono,
      color: sc.textMute,
      textTransform: 'uppercase',
      letterSpacing: '0.08em',
      display: 'flex',
      alignItems: 'center',
      gap: 8
    }
  }, React.createElement(Icons.chev_right, {
    size: 11
  }), " Hair \xB7 2 products (hidden by filter)"), React.createElement("div", {
    style: {
      padding: '8px 20px',
      background: '#fafaf8',
      fontSize: 10.5,
      fontFamily: sc.mono,
      color: sc.textMute,
      textTransform: 'uppercase',
      letterSpacing: '0.08em',
      display: 'flex',
      alignItems: 'center',
      gap: 8
    }
  }, React.createElement(Icons.chev_right, {
    size: 11
  }), " Body \xB7 1 product (hidden by filter)"))), React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden',
      background: '#fafaf8'
    }
  }, React.createElement("div", {
    style: {
      padding: '14px 20px',
      borderBottom: `1px solid ${sc.borderSoft}`
    }
  }, React.createElement("div", {
    style: {
      fontSize: 12.5,
      fontWeight: 600,
      marginBottom: 2
    }
  }, "Columns shown \xB7 6 of 12"), React.createElement("div", {
    style: {
      fontSize: 11.5,
      color: sc.textMute
    }
  }, "Drag to reorder. The order here matches the card layout.")), React.createElement("div", {
    style: {
      flex: 1,
      overflow: 'auto',
      padding: '14px 14px'
    }
  }, React.createElement("div", {
    style: {
      fontSize: 10.5,
      fontFamily: sc.mono,
      color: sc.textMute,
      textTransform: 'uppercase',
      letterSpacing: '0.08em',
      marginBottom: 8,
      padding: '0 6px'
    }
  }, "In catalog"), React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 3,
      marginBottom: 16
    }
  }, COLUMNS.filter(c => c.selected).map((c, i) => React.createElement("div", {
    key: c.id,
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      padding: '8px 10px',
      background: '#fff',
      borderRadius: 7,
      border: `1px solid ${sc.border}`
    }
  }, React.createElement("span", {
    style: {
      color: sc.textDim,
      fontFamily: sc.mono,
      fontSize: 11,
      width: 14
    }
  }, "\u2261"), React.createElement("span", {
    style: {
      fontSize: 11.5,
      color: sc.textDim,
      width: 14,
      fontFamily: sc.mono
    }
  }, i + 1), React.createElement("span", {
    style: {
      fontSize: 12.5,
      fontWeight: 500,
      flex: 1
    }
  }, c.label), React.createElement("span", {
    style: {
      fontSize: 11,
      fontFamily: sc.mono,
      color: sc.textMute,
      maxWidth: 110,
      textOverflow: 'ellipsis',
      overflow: 'hidden',
      whiteSpace: 'nowrap'
    }
  }, c.sample), c.locked ? React.createElement("span", {
    style: {
      color: sc.textDim,
      fontSize: 11
    },
    title: "Required"
  }, React.createElement(Icons.check, {
    size: 10
  })) : React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      color: sc.textDim,
      padding: 2
    }
  }, React.createElement(Icons.close, {
    size: 11
  }))))), React.createElement("div", {
    style: {
      fontSize: 10.5,
      fontFamily: sc.mono,
      color: sc.textMute,
      textTransform: 'uppercase',
      letterSpacing: '0.08em',
      marginBottom: 8,
      padding: '0 6px',
      display: 'flex',
      alignItems: 'center',
      gap: 6
    }
  }, React.createElement("span", null, "Available"), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("span", {
    style: {
      textTransform: 'none',
      letterSpacing: 0,
      color: sc.textDim
    }
  }, "from your database")), React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 3
    }
  }, COLUMNS.filter(c => !c.selected).map(c => React.createElement("button", {
    key: c.id,
    style: {
      all: 'unset',
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      padding: '8px 10px',
      borderRadius: 7,
      border: `1px dashed ${sc.border}`,
      color: sc.textMute
    }
  }, React.createElement(Icons.plus, {
    size: 12,
    style: {
      color: sc.textDim
    }
  }), React.createElement("span", {
    style: {
      fontSize: 12.5,
      fontWeight: 500,
      color: sc.text,
      flex: 1
    }
  }, c.label), React.createElement("span", {
    style: {
      fontSize: 11,
      fontFamily: sc.mono,
      color: sc.textMute,
      maxWidth: 110,
      textOverflow: 'ellipsis',
      overflow: 'hidden',
      whiteSpace: 'nowrap'
    }
  }, c.sample), React.createElement("span", {
    style: {
      fontSize: 10,
      fontFamily: sc.mono,
      padding: '1px 5px',
      background: sc.panelMute,
      borderRadius: 3,
      color: sc.textDim
    }
  }, c.type)))), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      marginTop: 12,
      padding: '8px 12px',
      borderRadius: 7,
      border: `1px dashed ${sc.border}`,
      width: '100%',
      boxSizing: 'border-box',
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      color: sc.accent,
      fontSize: 12
    }
  }, React.createElement(Icons.sparkle, {
    size: 12
  }), React.createElement("span", null, "Add computed column \xB7 localized price, conversion, etc."))))), React.createElement("div", {
    style: {
      padding: '14px 24px',
      borderTop: `1px solid ${sc.borderSoft}`,
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      background: '#fafaf8'
    }
  }, React.createElement("div", {
    style: {
      fontSize: 12,
      color: sc.textMute,
      display: 'flex',
      alignItems: 'center',
      gap: 8
    }
  }, React.createElement("span", {
    style: {
      width: 8,
      height: 8,
      background: sc.okGreen,
      borderRadius: 999
    }
  }), React.createElement("span", null, React.createElement("span", {
    style: {
      color: sc.text,
      fontWeight: 500
    }
  }, "6 products \xD7 6 columns"), " will appear in your catalog")), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement(Btn, {
    kind: "quiet"
  }, "Save as preset"), React.createElement(Btn, {
    kind: "ghost"
  }, "Cancel"), React.createElement(Btn, {
    kind: "primary"
  }, "Apply selection"))));
};
window.ScrDataPicker = ScrDataPicker;
})();

/* === variants/scr-brand-kit.jsx === */
(function(){
const ScrBrandKit = () => {
  return React.createElement("div", {
    style: {
      width: '100%',
      height: '100%',
      position: 'relative',
      fontFamily: sc.font,
      overflow: 'hidden'
    }
  }, React.createElement(Backdrop, null), React.createElement("div", {
    style: {
      position: 'absolute',
      inset: '30px 50px',
      background: '#fff',
      borderRadius: 16,
      boxShadow: '0 12px 48px rgba(0,0,0,0.25), 0 0 0 1px rgba(0,0,0,0.05)',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden'
    }
  }, React.createElement(PanelHead, {
    title: "Brand Kit \xB7 COJA",
    subtitle: "The source of truth for typography, color, and logo. Changes here cascade to every catalog and template you create.",
    badge: "Workspace level",
    onClose: () => {}
  }), React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      flex: 1.3,
      display: 'flex',
      flexDirection: 'column',
      borderRight: `1px solid ${sc.borderSoft}`,
      overflow: 'auto'
    }
  }, React.createElement("div", {
    style: {
      padding: '20px 24px',
      borderBottom: `1px solid ${sc.borderSoft}`
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      marginBottom: 14
    }
  }, React.createElement("div", {
    style: {
      width: 22,
      height: 22,
      borderRadius: 5,
      background: '#1a1a18',
      color: '#fff',
      display: 'grid',
      placeItems: 'center',
      fontWeight: 700,
      fontSize: 11
    }
  }, "1"), React.createElement("div", {
    style: {
      fontSize: 14,
      fontWeight: 600
    }
  }, "Logo"), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("span", {
    style: {
      fontSize: 10.5,
      fontFamily: sc.mono,
      color: sc.textMute
    }
  }, "3 versions")), React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr 1fr',
      gap: 10
    }
  }, [{
    name: 'Full',
    el: React.createElement("div", {
      style: {
        fontSize: 18,
        fontWeight: 700,
        letterSpacing: '-0.03em'
      }
    }, "COJA"),
    bg: '#fff'
  }, {
    name: 'Mark',
    el: React.createElement("div", {
      style: {
        width: 32,
        height: 32,
        background: '#1a1a18',
        color: '#fff',
        borderRadius: 5,
        display: 'grid',
        placeItems: 'center',
        fontWeight: 700,
        fontSize: 16
      }
    }, "C"),
    bg: '#fff'
  }, {
    name: 'Reverse',
    el: React.createElement("div", {
      style: {
        fontSize: 18,
        fontWeight: 700,
        letterSpacing: '-0.03em',
        color: '#fff'
      }
    }, "COJA"),
    bg: '#1a1a18'
  }].map((v, i) => React.createElement("div", {
    key: i,
    style: {
      background: v.bg,
      height: 80,
      borderRadius: 8,
      border: `1px solid ${sc.border}`,
      display: 'grid',
      placeItems: 'center',
      position: 'relative'
    }
  }, v.el, React.createElement("span", {
    style: {
      position: 'absolute',
      top: 6,
      left: 8,
      fontSize: 9.5,
      fontFamily: sc.mono,
      color: v.bg === '#1a1a18' ? '#888' : sc.textMute,
      textTransform: 'uppercase',
      letterSpacing: '0.08em'
    }
  }, v.name))))), React.createElement("div", {
    style: {
      padding: '20px 24px',
      borderBottom: `1px solid ${sc.borderSoft}`
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      marginBottom: 14
    }
  }, React.createElement("div", {
    style: {
      width: 22,
      height: 22,
      borderRadius: 5,
      background: '#1a1a18',
      color: '#fff',
      display: 'grid',
      placeItems: 'center',
      fontWeight: 700,
      fontSize: 11
    }
  }, "2"), React.createElement("div", {
    style: {
      fontSize: 14,
      fontWeight: 600
    }
  }, "Palette"), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      fontSize: 11.5,
      color: sc.accent,
      fontFamily: sc.mono,
      display: 'flex',
      alignItems: 'center',
      gap: 4
    }
  }, React.createElement(Icons.plus, {
    size: 11
  }), " Add")), React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(4, 1fr)',
      gap: 10
    }
  }, [{
    name: 'Ink',
    hex: '#1A1A18',
    role: 'Primary text · headers'
  }, {
    name: 'Paper',
    hex: '#F4F2EC',
    role: 'Background · cards'
  }, {
    name: 'Stone',
    hex: '#A8946B',
    role: 'Accent · category'
  }, {
    name: 'Pine',
    hex: '#3A5A3A',
    role: 'Highlight · sale'
  }].map(c => React.createElement("div", {
    key: c.name,
    style: {
      border: `1px solid ${sc.border}`,
      borderRadius: 9,
      background: '#fff',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      background: c.hex,
      height: 60
    }
  }), React.createElement("div", {
    style: {
      padding: '8px 10px'
    }
  }, React.createElement("div", {
    style: {
      fontSize: 12,
      fontWeight: 500
    }
  }, c.name), React.createElement("div", {
    style: {
      fontSize: 10.5,
      fontFamily: sc.mono,
      color: sc.textMute,
      marginTop: 1
    }
  }, c.hex), React.createElement("div", {
    style: {
      fontSize: 10.5,
      color: sc.textMute,
      marginTop: 4,
      lineHeight: 1.35
    }
  }, c.role)))))), React.createElement("div", {
    style: {
      padding: '20px 24px',
      borderBottom: `1px solid ${sc.borderSoft}`
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      marginBottom: 14
    }
  }, React.createElement("div", {
    style: {
      width: 22,
      height: 22,
      borderRadius: 5,
      background: '#1a1a18',
      color: '#fff',
      display: 'grid',
      placeItems: 'center',
      fontWeight: 700,
      fontSize: 11
    }
  }, "3"), React.createElement("div", {
    style: {
      fontSize: 14,
      fontWeight: 600
    }
  }, "Typography"), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      fontSize: 11.5,
      color: sc.textMute,
      fontFamily: sc.mono
    }
  }, "Pairings \u2192")), React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 10
    }
  }, [{
    role: 'Display · headlines',
    font: 'Söhne',
    sample: 'COJA Hand Wash',
    size: 22,
    weight: 600,
    mono: false
  }, {
    role: 'Body · running text',
    font: 'Söhne',
    sample: 'A foaming, plant-based hand wash with bergamot and sage.',
    size: 13,
    weight: 400,
    mono: false
  }, {
    role: 'Mono · metadata',
    font: 'Söhne Mono',
    sample: 'SKU 166070 · 250ml · €18.00',
    size: 11,
    weight: 400,
    mono: true
  }].map(t => React.createElement("div", {
    key: t.role,
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 14,
      padding: '10px 14px',
      background: '#fafaf8',
      borderRadius: 8,
      border: `1px solid ${sc.borderSoft}`
    }
  }, React.createElement("div", {
    style: {
      width: 130,
      flexShrink: 0
    }
  }, React.createElement("div", {
    style: {
      fontSize: 12,
      fontWeight: 500
    }
  }, t.font), React.createElement("div", {
    style: {
      fontSize: 10.5,
      color: sc.textMute,
      fontFamily: sc.mono
    }
  }, t.role)), React.createElement("div", {
    style: {
      flex: 1,
      fontSize: t.size,
      fontWeight: t.weight,
      color: sc.text,
      fontFamily: t.mono ? sc.mono : sc.font,
      lineHeight: 1.3,
      minWidth: 0,
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }
  }, t.sample), React.createElement("span", {
    style: {
      fontSize: 10,
      fontFamily: sc.mono,
      color: sc.textDim,
      flexShrink: 0
    }
  }, t.size, "pt \xB7 ", t.weight))))), React.createElement("div", {
    style: {
      padding: '20px 24px'
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      marginBottom: 14
    }
  }, React.createElement("div", {
    style: {
      width: 22,
      height: 22,
      borderRadius: 5,
      background: '#1a1a18',
      color: '#fff',
      display: 'grid',
      placeItems: 'center',
      fontWeight: 700,
      fontSize: 11
    }
  }, "4"), React.createElement("div", {
    style: {
      fontSize: 14,
      fontWeight: 600
    }
  }, "Catalog defaults"), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("span", {
    style: {
      fontSize: 10.5,
      fontFamily: sc.mono,
      color: sc.textDim
    }
  }, "Applied to every new catalog")), React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr 1fr',
      gap: 10
    }
  }, [{
    label: 'Page size',
    value: 'A4 · 210×297'
  }, {
    label: 'Orientation',
    value: 'Portrait'
  }, {
    label: 'Footer',
    value: 'cojacurtains.com'
  }, {
    label: 'Page numbers',
    value: '— N —'
  }, {
    label: 'Margins',
    value: '20 / 24 mm'
  }, {
    label: 'Image radius',
    value: '0 px'
  }].map(d => React.createElement("div", {
    key: d.label,
    style: {
      padding: '8px 10px',
      background: '#fafaf8',
      border: `1px solid ${sc.borderSoft}`,
      borderRadius: 6
    }
  }, React.createElement("div", {
    style: {
      fontSize: 10.5,
      fontFamily: sc.mono,
      color: sc.textMute,
      marginBottom: 2
    }
  }, d.label), React.createElement("div", {
    style: {
      fontSize: 12,
      color: sc.text
    }
  }, d.value)))))), React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      background: '#fafaf8'
    }
  }, React.createElement("div", {
    style: {
      padding: '14px 20px',
      borderBottom: `1px solid ${sc.borderSoft}`
    }
  }, React.createElement("div", {
    style: {
      fontSize: 12.5,
      fontWeight: 600,
      marginBottom: 2
    }
  }, "Where applied"), React.createElement("div", {
    style: {
      fontSize: 11.5,
      color: sc.textMute,
      lineHeight: 1.45
    }
  }, "Hover any element in this preview to see which brand token drives it.")), React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      padding: '20px',
      position: 'relative'
    }
  }, React.createElement("div", {
    style: {
      background: '#fff',
      width: 280,
      aspectRatio: '210/297',
      boxShadow: '0 8px 24px rgba(0,0,0,0.08), 0 1px 0 rgba(0,0,0,0.05)',
      padding: '20px 22px',
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      gap: 8,
      position: 'relative'
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      position: 'relative'
    }
  }, React.createElement("div", {
    style: {
      fontSize: 9,
      fontWeight: 700,
      letterSpacing: '-0.03em'
    }
  }, "COJA"), React.createElement("div", {
    style: {
      fontSize: 6,
      fontFamily: sc.mono,
      color: '#888',
      letterSpacing: '0.08em'
    }
  }, "COJA \xB7 HANDS")), React.createElement("div", {
    style: {
      fontSize: 14,
      fontWeight: 600,
      marginTop: 6,
      color: '#1a1a18'
    }
  }, "Bergamot & Sage"), React.createElement("div", {
    style: {
      height: 90,
      background: '#f4f2ec',
      position: 'relative',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      position: 'absolute',
      inset: '20% 28%',
      background: '#d4d2cc'
    }
  })), React.createElement("div", {
    style: {
      fontSize: 8,
      color: '#1a1a18',
      lineHeight: 1.4,
      marginTop: 4
    }
  }, "A foaming, plant-based hand wash made in small batches with bergamot and sage."), React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 2,
      marginTop: 4
    }
  }, React.createElement("div", {
    style: {
      fontSize: 7,
      fontFamily: sc.mono,
      color: '#666'
    }
  }, React.createElement("span", {
    style: {
      color: '#a8946b'
    }
  }, "SCENT"), "  Bergamot & Sage"), React.createElement("div", {
    style: {
      fontSize: 7,
      fontFamily: sc.mono,
      color: '#666'
    }
  }, React.createElement("span", {
    style: {
      color: '#a8946b'
    }
  }, "SIZE"), "  250ml"), React.createElement("div", {
    style: {
      fontSize: 7,
      fontFamily: sc.mono,
      color: '#666'
    }
  }, React.createElement("span", {
    style: {
      color: '#a8946b'
    }
  }, "SKU"), "  166070")), React.createElement("div", {
    style: {
      flex: 1
    }
  }), React.createElement("div", {
    style: {
      textAlign: 'center',
      fontSize: 6,
      fontFamily: sc.mono,
      color: '#888'
    }
  }, "cojacurtains.com \xB7 \u2014 4 \u2014"), React.createElement("svg", {
    style: {
      position: 'absolute',
      top: 0,
      left: '100%',
      width: 140,
      height: '100%',
      overflow: 'visible'
    }
  }, React.createElement("g", {
    stroke: "#9a9890",
    strokeWidth: "1",
    fill: "none"
  }, React.createElement("path", {
    d: "M0 20 L 30 20 L 130 20"
  }), React.createElement("path", {
    d: "M0 60 L 30 60 L 130 60"
  }), React.createElement("path", {
    d: "M0 200 L 30 200 L 130 200"
  }), React.createElement("path", {
    d: "M0 285 L 30 285 L 130 285"
  }), React.createElement("path", {
    d: "M0 370 L 30 370 L 130 370"
  })), [20, 60, 200, 285, 370].map(y => React.createElement("circle", {
    key: y,
    cx: "0",
    cy: y,
    r: "2.5",
    fill: "#7c5cff"
  })))), React.createElement("div", {
    style: {
      position: 'absolute',
      left: 'calc(50% + 154px)',
      top: 28,
      display: 'flex',
      flexDirection: 'column',
      gap: 25,
      fontSize: 10.5,
      fontFamily: sc.mono
    }
  }, [{
    y: 0,
    badge: 'LOGO',
    l: 'Mark',
    detail: 'Brand · Logo'
  }, {
    y: 12,
    badge: 'TYPE',
    l: 'Display',
    detail: 'Söhne · 14pt · 600'
  }, {
    y: 140,
    badge: 'COLOR',
    l: 'Paper',
    detail: '#F4F2EC'
  }, {
    y: 220,
    badge: 'COLOR',
    l: 'Stone',
    detail: '#A8946B'
  }, {
    y: 300,
    badge: 'TYPE',
    l: 'Mono',
    detail: 'Söhne Mono · 7pt'
  }].map((a, i) => React.createElement("div", {
    key: i,
    style: {
      position: 'absolute',
      top: a.y,
      left: 0,
      display: 'flex',
      alignItems: 'center',
      gap: 8
    }
  }, React.createElement("span", {
    style: {
      fontSize: 9,
      padding: '2px 5px',
      background: sc.accent,
      color: '#fff',
      borderRadius: 3,
      letterSpacing: '0.04em',
      fontFamily: sc.mono
    }
  }, a.badge), React.createElement("div", null, React.createElement("div", {
    style: {
      fontSize: 11,
      fontWeight: 500,
      color: sc.text,
      fontFamily: sc.font
    }
  }, a.l), React.createElement("div", {
    style: {
      fontSize: 10,
      color: sc.textMute
    }
  }, a.detail)))))), React.createElement("div", {
    style: {
      padding: '12px 20px',
      borderTop: `1px solid ${sc.borderSoft}`,
      fontSize: 11.5,
      color: sc.textMute,
      lineHeight: 1.5
    }
  }, React.createElement("span", {
    style: {
      color: sc.text,
      fontWeight: 500
    }
  }, "3 catalogs"), " currently use this Brand Kit. Edits apply when you click Save."))), React.createElement("div", {
    style: {
      padding: '14px 24px',
      borderTop: `1px solid ${sc.borderSoft}`,
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      background: '#fafaf8'
    }
  }, React.createElement(Btn, {
    kind: "quiet"
  }, "Duplicate kit"), React.createElement(Btn, {
    kind: "quiet"
  }, "Export as JSON"), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement(Btn, {
    kind: "ghost"
  }, "Cancel"), React.createElement(Btn, {
    kind: "primary"
  }, "Save Brand Kit"))));
};
window.ScrBrandKit = ScrBrandKit;
})();

/* === variants/templates-data.jsx === */
(function(){
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const TEMPLATES_V2 = [{
  id: 'editorial',
  name: 'Editorial Grid',
  tagline: 'Spacious narrative · two-up spreads',
  tag: 'Most popular',
  personality: ['Editorial', 'Spacious', 'Calm'],
  layout: {
    kind: 'grid-2',
    perRow: 2,
    density: 'Normal',
    featured: '1st × 1.5',
    pageRange: '12–24 pages',
    best: 'Premium · brand catalogs'
  },
  palette: [{
    name: 'Paper',
    hex: '#F4F2EC',
    role: 'Background'
  }, {
    name: 'Ink',
    hex: '#1A1A18',
    role: 'Primary text'
  }, {
    name: 'Stone',
    hex: '#A8946B',
    role: 'Labels · meta'
  }],
  type: {
    display: {
      font: 'Geist',
      weight: 600,
      label: 'Geist Semibold',
      sample: 'Bergamot & Sage',
      size: 22
    },
    body: {
      font: 'Geist',
      weight: 400,
      label: 'Geist Regular',
      sample: 'A foaming, plant-based hand wash with bergamot and sage.',
      size: 13
    },
    meta: {
      font: 'Geist Mono',
      weight: 400,
      label: 'Geist Mono Regular',
      sample: 'SCENT · BERGAMOT · 250ML',
      size: 11
    }
  },
  bg: '#F4F2EC',
  card: '#FFFFFF',
  ink: '#1A1A18',
  muted: '#A8946B'
}, {
  id: 'atelier',
  name: 'Atelier',
  tagline: 'Italian fashion · warm, tactile',
  personality: ['Fashion', 'Warm', 'Tactile'],
  layout: {
    kind: 'grid-2-airy',
    perRow: 2,
    density: 'Airy',
    featured: 'None',
    pageRange: '16–32 pages',
    best: 'Fashion · beauty'
  },
  palette: [{
    name: 'Cream',
    hex: '#EDE2D2',
    role: 'Background'
  }, {
    name: 'Ink',
    hex: '#2A1F18',
    role: 'Body text'
  }, {
    name: 'Terracotta',
    hex: '#B66D4A',
    role: 'Display · accents'
  }, {
    name: 'Sand',
    hex: '#D4B594',
    role: 'Cards · panels'
  }],
  type: {
    display: {
      font: 'PT Serif',
      weight: 700,
      italic: true,
      label: 'PT Serif Bold Italic',
      sample: 'Bergamot & Sage',
      size: 26
    },
    body: {
      font: 'Geist',
      weight: 400,
      label: 'Geist Regular',
      sample: 'A foaming, plant-based hand wash with bergamot and sage.',
      size: 12.5
    },
    meta: {
      font: 'Geist',
      weight: 500,
      label: 'Geist Medium (small caps)',
      sample: '250ML · BERGAMOT · 166070',
      size: 10.5,
      upper: true,
      tracking: 0.1
    }
  },
  bg: '#EDE2D2',
  card: '#FFFFFF',
  ink: '#2A1F18',
  muted: '#B66D4A'
}, {
  id: 'mono',
  name: 'Mono Spec',
  tagline: 'Catalog as data · brutalist · table-first',
  personality: ['Technical', 'Dense', 'Brutalist'],
  layout: {
    kind: 'table',
    perRow: 1,
    density: 'Compact',
    featured: 'None',
    pageRange: '4–16 pages',
    best: 'B2B · technical · wholesale'
  },
  palette: [{
    name: 'Paper',
    hex: '#FFFFFF',
    role: 'Background'
  }, {
    name: 'Ink',
    hex: '#000000',
    role: 'Text · rules · borders'
  }, {
    name: 'Highlight',
    hex: '#E6FF3D',
    role: 'Featured rows'
  }],
  type: {
    display: {
      font: 'IBM Plex Mono',
      weight: 700,
      label: 'Plex Mono Bold',
      sample: 'BERGAMOT & SAGE',
      size: 15,
      upper: true,
      tracking: 0.02
    },
    body: {
      font: 'IBM Plex Mono',
      weight: 400,
      label: 'Plex Mono Regular',
      sample: 'A foaming, plant-based hand wash.',
      size: 11
    },
    meta: {
      font: 'IBM Plex Mono',
      weight: 400,
      label: 'Plex Mono Regular (upper)',
      sample: '250ML / BERGAMOT / 166070',
      size: 10,
      upper: true,
      tracking: 0.04
    }
  },
  bg: '#FFFFFF',
  card: '#FFFFFF',
  ink: '#000000',
  muted: '#000000',
  borderCol: '#000000'
}, {
  id: 'heritage',
  name: 'Heritage Press',
  tagline: 'Old-world catalogue · printed feel · rules',
  personality: ['Classic', 'Printed', 'Warm'],
  layout: {
    kind: 'grid-3',
    perRow: 3,
    density: 'Normal',
    featured: 'None',
    pageRange: '24–60 pages',
    best: 'Wine · heritage brands'
  },
  palette: [{
    name: 'Cream',
    hex: '#F2EAD8',
    role: 'Background'
  }, {
    name: 'Espresso',
    hex: '#3A2A18',
    role: 'Text · ornaments'
  }, {
    name: 'Burgundy',
    hex: '#7A2A2A',
    role: 'Display · headings'
  }],
  type: {
    display: {
      font: 'Playfair Display',
      weight: 700,
      label: 'Playfair Display Bold',
      sample: 'Bergamot & Sage',
      size: 20
    },
    body: {
      font: 'Playfair Display',
      weight: 400,
      label: 'Playfair Display Regular',
      sample: 'A foaming, plant-based hand wash with bergamot and sage.',
      size: 12
    },
    meta: {
      font: 'Geist Mono',
      weight: 400,
      label: 'Geist Mono Regular',
      sample: 'Nº 16 · BERGAMOT · 250ML',
      size: 10,
      upper: true,
      tracking: 0.08
    }
  },
  bg: '#F2EAD8',
  card: '#F2EAD8',
  ink: '#3A2A18',
  muted: '#7A2A2A'
}, {
  id: 'bauhaus',
  name: 'Bauhaus Block',
  tagline: 'Bold geometric · primary colors',
  tag: 'New',
  personality: ['Modernist', 'Bold', 'Geometric'],
  layout: {
    kind: 'grid-block',
    perRow: 3,
    density: 'Normal',
    featured: '1st × 2',
    pageRange: '8–20 pages',
    best: 'Streetwear · launches'
  },
  palette: [{
    name: 'Sun',
    hex: '#FFD43B',
    role: 'Featured blocks'
  }, {
    name: 'Ink',
    hex: '#0D0D0D',
    role: 'Text · forms'
  }, {
    name: 'Sky',
    hex: '#3760E8',
    role: 'Categories · accents'
  }, {
    name: 'Coral',
    hex: '#E03B3B',
    role: 'Highlights · sale'
  }, {
    name: 'Paper',
    hex: '#F5F5F0',
    role: 'Background'
  }],
  type: {
    display: {
      font: 'Geist',
      weight: 800,
      label: 'Geist Black',
      sample: 'BERGAMOT & SAGE',
      size: 22,
      upper: true,
      tracking: -0.02
    },
    body: {
      font: 'Geist',
      weight: 500,
      label: 'Geist Medium',
      sample: 'A foaming, plant-based hand wash with bergamot and sage.',
      size: 12
    },
    meta: {
      font: 'Geist Mono',
      weight: 600,
      label: 'Geist Mono Semibold',
      sample: '01 / 06 · 250ML',
      size: 10.5,
      upper: true
    }
  },
  bg: '#F5F5F0',
  card: '#FFFFFF',
  ink: '#0D0D0D',
  muted: '#3760E8'
}, {
  id: 'apothecary',
  name: 'Apothecary',
  tagline: 'Single-product showcase · pharmacy-clean',
  personality: ['Clean', 'Botanical', 'Serif'],
  layout: {
    kind: 'hero',
    perRow: 1,
    density: 'Airy',
    featured: 'Every product',
    pageRange: '1 page per product',
    best: 'Apothecary · skincare'
  },
  palette: [{
    name: 'Bone',
    hex: '#F0E9DC',
    role: 'Background'
  }, {
    name: 'Forest',
    hex: '#1F3A2C',
    role: 'Display · text'
  }, {
    name: 'Sage',
    hex: '#8DA084',
    role: 'Meta · rules · numerals'
  }],
  type: {
    display: {
      font: 'Cormorant Garamond',
      weight: 600,
      italic: true,
      label: 'Cormorant Garamond Italic',
      sample: 'Bergamot & Sage',
      size: 30
    },
    body: {
      font: 'Geist',
      weight: 300,
      label: 'Geist Light',
      sample: 'A foaming, plant-based hand wash with bergamot and sage.',
      size: 12
    },
    meta: {
      font: 'Geist Mono',
      weight: 400,
      label: 'Geist Mono Regular',
      sample: 'Nº 01 · HANDS · 250ML',
      size: 10,
      upper: true,
      tracking: 0.06
    }
  },
  bg: '#F0E9DC',
  card: '#F0E9DC',
  ink: '#1F3A2C',
  muted: '#8DA084'
}];
const TypeRender = ({
  token,
  scale = 1
}) => {
  if (!token) return null;
  return React.createElement("span", {
    style: {
      fontFamily: `"${token.font}", system-ui`,
      fontWeight: token.weight,
      fontStyle: token.italic ? 'italic' : 'normal',
      fontSize: token.size * scale,
      textTransform: token.upper ? 'uppercase' : 'none',
      letterSpacing: token.tracking != null ? `${token.tracking}em` : 'normal',
      lineHeight: 1.2
    }
  }, token.sample);
};
const ProductMini = ({
  template,
  scale = 1,
  name = 'Bergamot & Sage',
  sku = '166070',
  size = '250ml',
  meta = 'BERGAMOT',
  hue = 110,
  featured
}) => {
  const t = template;
  const imgBox = React.createElement("div", {
    style: {
      flex: 1,
      background: '#e6dfd4',
      backgroundImage: 'repeating-linear-gradient(135deg, rgba(0,0,0,.06) 0 1px, transparent 1px 8px)',
      position: 'relative',
      overflow: 'hidden',
      borderRadius: t.id === 'mono' || t.id === 'heritage' || t.id === 'bauhaus' ? 0 : 1
    }
  }, React.createElement("div", {
    style: {
      position: 'absolute',
      inset: '20% 28%',
      background: `oklch(0.65 0.06 ${hue})`,
      borderRadius: 0
    }
  }));
  if (t.id === 'editorial') {
    return React.createElement("div", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 5 * scale,
        height: '100%'
      }
    }, imgBox, React.createElement("div", {
      style: {
        fontFamily: `"${t.type.display.font}", system-ui`,
        fontWeight: t.type.display.weight,
        fontSize: 9 * scale,
        color: t.ink,
        textTransform: 'uppercase',
        letterSpacing: '0.03em'
      }
    }, name), React.createElement("div", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 1 * scale
      }
    }, ['SCENT  ' + meta, 'SIZE  ' + size, 'SKU  ' + sku].map(l => React.createElement("div", {
      key: l,
      style: {
        fontFamily: `"Geist Mono", monospace`,
        fontSize: 6 * scale,
        color: t.muted,
        letterSpacing: '0.04em'
      }
    }, l))));
  }
  if (t.id === 'atelier') {
    return React.createElement("div", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 6 * scale,
        height: '100%'
      }
    }, imgBox, React.createElement("div", {
      style: {
        fontFamily: `"PT Serif", serif`,
        fontWeight: 700,
        fontStyle: 'italic',
        fontSize: 12 * scale,
        color: t.muted,
        letterSpacing: '-0.01em',
        marginTop: 2
      }
    }, name), React.createElement("div", {
      style: {
        fontFamily: `"Geist", system-ui`,
        fontSize: 5.5 * scale,
        color: t.ink,
        textTransform: 'uppercase',
        letterSpacing: '0.1em',
        fontWeight: 500
      }
    }, size, " \xB7 ", meta));
  }
  if (t.id === 'mono') {
    return React.createElement("div", {
      style: {
        display: 'grid',
        gridTemplateColumns: '20px 1fr 80px 60px 50px',
        gap: 4 * scale,
        alignItems: 'center',
        padding: `${4 * scale}px 0`,
        borderBottom: `1px solid #000`,
        fontFamily: `"IBM Plex Mono", monospace`,
        fontSize: 6.5 * scale,
        color: '#000',
        background: featured ? '#E6FF3D' : 'transparent'
      }
    }, React.createElement("div", {
      style: {
        width: 14 * scale,
        height: 14 * scale,
        background: '#e6dfd4',
        position: 'relative'
      }
    }, React.createElement("div", {
      style: {
        position: 'absolute',
        inset: '20% 25%',
        background: `oklch(0.65 0.06 ${hue})`
      }
    })), React.createElement("div", {
      style: {
        fontWeight: 700,
        textTransform: 'uppercase'
      }
    }, name), React.createElement("div", null, meta), React.createElement("div", null, size), React.createElement("div", null, sku));
  }
  if (t.id === 'heritage') {
    return React.createElement("div", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 3 * scale,
        height: '100%',
        textAlign: 'center',
        alignItems: 'center'
      }
    }, imgBox, React.createElement("div", {
      style: {
        fontFamily: `"Playfair Display", serif`,
        fontWeight: 700,
        fontSize: 9 * scale,
        color: t.muted,
        marginTop: 2
      }
    }, name), React.createElement("div", {
      style: {
        width: '40%',
        height: 1,
        background: t.ink,
        opacity: 0.4
      }
    }), React.createElement("div", {
      style: {
        fontFamily: `"Geist Mono", monospace`,
        fontSize: 5.5 * scale,
        color: t.ink,
        letterSpacing: '0.08em'
      }
    }, "N\xBA ", sku.slice(-2)));
  }
  if (t.id === 'bauhaus') {
    return React.createElement("div", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        background: featured ? '#FFD43B' : '#FFFFFF',
        padding: 4 * scale,
        gap: 3 * scale,
        border: `1px solid ${t.ink}`
      }
    }, React.createElement("div", {
      style: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
      }
    }, React.createElement("span", {
      style: {
        fontFamily: `"Geist Mono", monospace`,
        fontSize: 5.5 * scale,
        fontWeight: 600
      }
    }, "01/06"), React.createElement("span", {
      style: {
        width: 6 * scale,
        height: 6 * scale,
        background: featured ? '#E03B3B' : '#3760E8',
        borderRadius: 999
      }
    })), React.createElement("div", {
      style: {
        flex: 1,
        background: '#e6dfd4',
        position: 'relative',
        overflow: 'hidden'
      }
    }, React.createElement("div", {
      style: {
        position: 'absolute',
        inset: '20% 25%',
        background: `oklch(0.55 0.07 ${hue})`
      }
    })), React.createElement("div", {
      style: {
        fontFamily: `"Geist", system-ui`,
        fontWeight: 800,
        fontSize: 7.5 * scale,
        color: t.ink,
        textTransform: 'uppercase',
        letterSpacing: '-0.02em'
      }
    }, name), React.createElement("div", {
      style: {
        fontFamily: `"Geist Mono", monospace`,
        fontSize: 5.5 * scale,
        fontWeight: 600
      }
    }, size));
  }
  if (t.id === 'apothecary') {
    return React.createElement("div", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 5 * scale,
        height: '100%',
        alignItems: 'center',
        textAlign: 'center',
        padding: `${8 * scale}px 0`
      }
    }, React.createElement("div", {
      style: {
        fontFamily: `"Geist Mono", monospace`,
        fontSize: 5.5 * scale,
        color: t.muted,
        letterSpacing: '0.1em'
      }
    }, "N\xBA 01"), React.createElement("div", {
      style: {
        flex: 1,
        width: '70%',
        background: '#e6dfd4',
        position: 'relative',
        overflow: 'hidden'
      }
    }, React.createElement("div", {
      style: {
        position: 'absolute',
        inset: '15% 25%',
        background: `oklch(0.55 0.05 ${hue})`
      }
    })), React.createElement("div", {
      style: {
        fontFamily: `"Cormorant Garamond", serif`,
        fontWeight: 600,
        fontStyle: 'italic',
        fontSize: 14 * scale,
        color: t.ink,
        letterSpacing: '-0.01em'
      }
    }, name), React.createElement("div", {
      style: {
        width: 16,
        height: 0.5,
        background: t.muted
      }
    }), React.createElement("div", {
      style: {
        fontFamily: `"Geist Mono", monospace`,
        fontSize: 5 * scale,
        color: t.muted,
        letterSpacing: '0.08em'
      }
    }, "HANDS \xB7 ", size.toUpperCase()));
  }
  return null;
};
const SpreadPreview = ({
  template,
  scale = 1
}) => {
  const t = template;
  const products = [{
    name: 'Bergamot & Sage',
    meta: 'BERGAMOT',
    sku: '166070',
    hue: 110
  }, {
    name: 'Wild Juniper',
    meta: 'JUNIPER',
    sku: '166080',
    hue: 130
  }, {
    name: 'Cedar Mist',
    meta: 'CEDAR',
    sku: '166090',
    hue: 90
  }, {
    name: 'Oyster Fresh',
    meta: 'OYSTER',
    sku: '166059',
    hue: 200
  }, {
    name: 'Green Pepper',
    meta: 'PEPPER',
    sku: '166058',
    hue: 140
  }, {
    name: 'Salt Bloom',
    meta: 'SALT',
    sku: '166101',
    hue: 220
  }];
  const renderPage = offset => {
    let count = 2;
    if (t.layout.kind === 'grid-3' || t.layout.kind === 'grid-block') count = 6;
    if (t.layout.kind === 'table') count = 7;
    if (t.layout.kind === 'hero') count = 1;
    const shown = products.slice(offset, offset + count);
    if (t.layout.kind === 'table') {
      return React.createElement("div", {
        style: {
          padding: `${16 * scale}px ${14 * scale}px`,
          display: 'flex',
          flexDirection: 'column',
          gap: 4 * scale,
          height: '100%',
          background: t.bg
        }
      }, React.createElement("div", {
        style: {
          fontFamily: `"IBM Plex Mono", monospace`,
          fontSize: 7 * scale,
          fontWeight: 700,
          textTransform: 'uppercase',
          letterSpacing: '0.04em',
          marginBottom: 6 * scale,
          borderBottom: `2px solid ${t.ink}`,
          paddingBottom: 3 * scale,
          display: 'grid',
          gridTemplateColumns: '20px 1fr 80px 60px 50px',
          gap: 4 * scale,
          color: t.ink
        }
      }, React.createElement("span", null), React.createElement("span", null, "NAME"), React.createElement("span", null, "SCENT"), React.createElement("span", null, "SIZE"), React.createElement("span", null, "SKU")), shown.map((p, i) => React.createElement(ProductMini, _extends({
        key: i,
        template: t,
        scale: scale
      }, p, {
        featured: i === 0
      }))), React.createElement("div", {
        style: {
          flex: 1
        }
      }), React.createElement("div", {
        style: {
          display: 'flex',
          justifyContent: 'space-between',
          fontFamily: `"IBM Plex Mono", monospace`,
          fontSize: 6 * scale,
          color: t.ink,
          textTransform: 'uppercase',
          marginTop: 4 * scale
        }
      }, React.createElement("span", null, "COJA / HANDS"), React.createElement("span", null, "\u2014 ", offset === 0 ? '04' : '05', " \u2014")));
    }
    if (t.layout.kind === 'hero') {
      const p = shown[0] || products[0];
      return React.createElement("div", {
        style: {
          padding: `${20 * scale}px ${18 * scale}px`,
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
          background: t.bg,
          gap: 5 * scale
        }
      }, React.createElement("div", {
        style: {
          display: 'flex',
          justifyContent: 'space-between',
          fontFamily: `"Geist Mono", monospace`,
          fontSize: 5.5 * scale,
          color: t.muted,
          letterSpacing: '0.1em'
        }
      }, React.createElement("span", null, "COJA"), React.createElement("span", null, "N\xBA ", (offset + 1).toString().padStart(2, '0'))), React.createElement(ProductMini, _extends({
        template: t,
        scale: scale * 1.1
      }, p)), React.createElement("div", {
        style: {
          fontFamily: `"Geist", system-ui`,
          fontWeight: 300,
          fontSize: 7.5 * scale,
          color: t.ink,
          textAlign: 'center',
          lineHeight: 1.5,
          padding: `0 ${12 * scale}px`
        }
      }, "A foaming, plant-based hand wash made with bergamot and sage in small batches."));
    }
    const cols = t.layout.perRow;
    const rows = Math.ceil(count / cols);
    return React.createElement("div", {
      style: {
        padding: `${16 * scale}px ${14 * scale}px`,
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        background: t.bg,
        gap: 6 * scale
      }
    }, React.createElement("div", {
      style: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        fontFamily: `"Geist Mono", monospace`,
        fontSize: 5.5 * scale,
        color: t.muted,
        letterSpacing: '0.08em',
        textTransform: 'uppercase'
      }
    }, React.createElement("span", null, t.name === 'Heritage Press' ? 'COJA · MMXXVI' : 'COJA · HANDS'), React.createElement("span", null, "\u2014 ", (offset === 0 ? 4 : 5).toString().padStart(2, '0'), " \u2014")), t.id === 'heritage' && React.createElement("div", {
      style: {
        textAlign: 'center',
        fontFamily: `"Playfair Display", serif`,
        fontStyle: 'italic',
        fontWeight: 400,
        fontSize: 9 * scale,
        color: t.muted,
        paddingTop: 2 * scale,
        marginBottom: 2 * scale
      }
    }, "Hand Wash Collection"), React.createElement("div", {
      style: {
        display: 'grid',
        gridTemplateColumns: `repeat(${cols}, 1fr)`,
        gap: t.layout.density === 'Airy' ? 14 * scale : t.layout.density === 'Compact' ? 6 * scale : 10 * scale,
        flex: 1
      }
    }, shown.map((p, i) => React.createElement(ProductMini, _extends({
      key: i,
      template: t,
      scale: scale
    }, p, {
      featured: t.id === 'bauhaus' && i === 0
    })))));
  };
  return React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8 * scale,
      background: '#eae5d8',
      padding: 10 * scale,
      borderRadius: 2,
      height: '100%',
      boxSizing: 'border-box'
    }
  }, React.createElement("div", {
    style: {
      flex: 1,
      background: t.card,
      boxShadow: '0 1px 2px rgba(0,0,0,0.06)'
    }
  }, renderPage(0)), React.createElement("div", {
    style: {
      flex: 1,
      background: t.card,
      boxShadow: '0 1px 2px rgba(0,0,0,0.06)'
    }
  }, renderPage(2)));
};
window.TEMPLATES_V2 = TEMPLATES_V2;
window.SpreadPreview = SpreadPreview;
window.TypeRender = TypeRender;
})();

/* === variants/scr-templates-v2.jsx === */
(function(){
const GalleryCard = ({
  template: t,
  selected,
  onClick
}) => React.createElement("button", {
  onClick: onClick,
  style: {
    all: 'unset',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    background: '#fff',
    borderRadius: 12,
    outline: `${selected ? 2 : 1}px solid ${selected ? sc.accent : sc.border}`,
    outlineOffset: selected ? -2 : -1,
    overflow: 'hidden',
    transition: 'outline-color .12s, transform .12s',
    boxShadow: selected ? '0 6px 20px rgba(124,92,255,0.14)' : '0 1px 0 rgba(0,0,0,0.04)'
  }
}, React.createElement("div", {
  style: {
    aspectRatio: '420 / 297',
    background: sc.panelMute,
    position: 'relative'
  }
}, React.createElement(SpreadPreview, {
  template: t,
  scale: 0.62
}), t.tag && React.createElement("span", {
  style: {
    position: 'absolute',
    top: 10,
    left: 10,
    fontSize: 9.5,
    fontFamily: sc.mono,
    padding: '2px 7px',
    background: t.tag === 'New' ? '#1a1a18' : sc.accent,
    color: '#fff',
    borderRadius: 3,
    letterSpacing: '0.05em',
    textTransform: 'uppercase',
    boxShadow: '0 1px 2px rgba(0,0,0,0.1)'
  }
}, t.tag), selected && React.createElement("div", {
  style: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 22,
    height: 22,
    background: sc.accent,
    borderRadius: 999,
    display: 'grid',
    placeItems: 'center',
    color: '#fff',
    boxShadow: '0 1px 4px rgba(0,0,0,0.15)'
  }
}, React.createElement(Icons.check, {
  size: 12,
  sw: 2.8
}))), React.createElement("div", {
  style: {
    padding: '14px 16px 16px',
    display: 'flex',
    flexDirection: 'column',
    gap: 10
  }
}, React.createElement("div", null, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 8,
    marginBottom: 3
  }
}, React.createElement("div", {
  style: {
    fontSize: 14,
    fontWeight: 600,
    color: sc.text
  }
}, t.name), React.createElement("div", {
  style: {
    fontSize: 10.5,
    color: sc.textDim,
    fontFamily: sc.mono
  }
}, t.layout.perRow, "-up")), React.createElement("div", {
  style: {
    fontSize: 11.5,
    color: sc.textMute,
    lineHeight: 1.4
  }
}, t.tagline)), React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 12
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    gap: 3
  }
}, t.palette.slice(0, 5).map(c => React.createElement("div", {
  key: c.hex,
  title: `${c.name} · ${c.hex}`,
  style: {
    width: 14,
    height: 14,
    background: c.hex,
    border: c.hex === '#FFFFFF' ? `1px solid ${sc.border}` : 'none',
    borderRadius: 3
  }
}))), React.createElement("div", {
  style: {
    width: 1,
    height: 14,
    background: sc.borderSoft
  }
}), React.createElement("div", {
  style: {
    fontFamily: `"${t.type.display.font}", system-ui`,
    fontWeight: t.type.display.weight,
    fontStyle: t.type.display.italic ? 'italic' : 'normal',
    fontSize: 12,
    color: sc.text,
    flex: 1,
    minWidth: 0,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis'
  }
}, t.type.display.font)), React.createElement("div", {
  style: {
    display: 'flex',
    gap: 5,
    flexWrap: 'wrap'
  }
}, t.personality.map(p => React.createElement("span", {
  key: p,
  style: {
    fontSize: 10,
    padding: '2px 7px',
    background: sc.panelMute,
    borderRadius: 3,
    color: sc.textMute,
    fontFamily: sc.mono,
    textTransform: 'uppercase',
    letterSpacing: '0.04em'
  }
}, p)))));
const TemplateGalleryV2 = ({
  onPick
}) => {
  const [sel, setSel] = React.useState('editorial');
  return React.createElement("div", {
    style: {
      width: '100%',
      height: '100%',
      position: 'relative',
      fontFamily: sc.font,
      overflow: 'hidden'
    }
  }, React.createElement(Backdrop, null), React.createElement("div", {
    style: {
      position: 'absolute',
      inset: '30px 50px',
      background: '#fff',
      borderRadius: 16,
      boxShadow: '0 12px 48px rgba(0,0,0,0.25), 0 0 0 1px rgba(0,0,0,0.05)',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden'
    }
  }, React.createElement(PanelHead, {
    title: "Choose a template",
    subtitle: "Each template comes with a full design system \u2014 palette, typography, and layout. Click any to see the complete spec.",
    badge: "6 templates",
    onClose: () => {}
  }), React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '14px 24px',
      borderBottom: `1px solid ${sc.borderSoft}`
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '7px 12px',
      background: sc.panelMute,
      borderRadius: 7,
      flex: 1,
      maxWidth: 300
    }
  }, React.createElement(Icons.search, {
    size: 13,
    style: {
      color: sc.textMute
    }
  }), React.createElement("span", {
    style: {
      fontSize: 12.5,
      color: sc.textDim,
      flex: 1
    }
  }, "Search templates or style\u2026")), [{
    l: 'All',
    n: 6,
    active: true
  }, {
    l: 'Editorial',
    n: 2
  }, {
    l: 'Technical',
    n: 1
  }, {
    l: 'Heritage',
    n: 1
  }, {
    l: 'Bold',
    n: 1
  }, {
    l: 'Minimal',
    n: 1
  }].map(t => React.createElement("button", {
    key: t.l,
    style: {
      all: 'unset',
      cursor: 'pointer',
      padding: '5px 11px',
      borderRadius: 999,
      fontSize: 11.5,
      background: t.active ? sc.text : 'transparent',
      color: t.active ? '#fff' : sc.textMute,
      border: t.active ? 'none' : `1px solid ${sc.border}`,
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4
    }
  }, t.l, React.createElement("span", {
    style: {
      color: t.active ? 'rgba(255,255,255,0.5)' : sc.textDim,
      fontFamily: sc.mono,
      fontSize: 10
    }
  }, t.n))), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("span", {
    style: {
      fontSize: 11,
      color: sc.textMute,
      fontFamily: sc.mono
    }
  }, "Preview with your 47 products")), React.createElement("div", {
    style: {
      flex: 1,
      overflow: 'auto',
      padding: '20px 24px'
    }
  }, React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(3, 1fr)',
      gap: 20
    }
  }, TEMPLATES_V2.map(t => React.createElement(GalleryCard, {
    key: t.id,
    template: t,
    selected: sel === t.id,
    onClick: () => setSel(t.id)
  })))), React.createElement("div", {
    style: {
      padding: '14px 24px',
      borderTop: `1px solid ${sc.borderSoft}`,
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      background: '#fafaf8'
    }
  }, React.createElement("div", {
    style: {
      fontSize: 12,
      color: sc.textMute
    }
  }, React.createElement("span", {
    style: {
      color: sc.text,
      fontWeight: 500
    }
  }, TEMPLATES_V2.find(t => t.id === sel)?.name), " selected \xB7 click below to see all design details."), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement(Btn, {
    kind: "ghost"
  }, "Cancel"), React.createElement(Btn, {
    kind: "primary",
    onClick: onPick
  }, "View design details ", React.createElement(Icons.arrow_right, {
    size: 12
  })))));
};
const TemplateDetail = ({
  templateId = 'atelier',
  onBack
}) => {
  const t = TEMPLATES_V2.find(x => x.id === templateId) || TEMPLATES_V2[0];
  return React.createElement("div", {
    style: {
      width: '100%',
      height: '100%',
      position: 'relative',
      fontFamily: sc.font,
      overflow: 'hidden'
    }
  }, React.createElement(Backdrop, null), React.createElement("div", {
    style: {
      position: 'absolute',
      inset: '30px 50px',
      background: '#fff',
      borderRadius: 16,
      boxShadow: '0 12px 48px rgba(0,0,0,0.25), 0 0 0 1px rgba(0,0,0,0.05)',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      padding: '16px 24px',
      borderBottom: `1px solid ${sc.borderSoft}`,
      display: 'flex',
      alignItems: 'center',
      gap: 14
    }
  }, React.createElement("button", {
    onClick: onBack,
    style: {
      all: 'unset',
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      padding: '6px 10px',
      borderRadius: 6,
      background: sc.panelMute,
      fontSize: 11.5,
      color: sc.text
    }
  }, React.createElement(Icons.back, {
    size: 13
  }), " All templates"), React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      alignItems: 'baseline',
      gap: 10
    }
  }, React.createElement("div", {
    style: {
      fontSize: 18,
      fontWeight: 600,
      letterSpacing: '-0.01em'
    }
  }, t.name), React.createElement("div", {
    style: {
      fontSize: 12.5,
      color: sc.textMute
    }
  }, t.tagline)), t.tag && React.createElement("span", {
    style: {
      fontSize: 10,
      fontFamily: sc.mono,
      padding: '2px 7px',
      background: t.tag === 'New' ? '#1a1a18' : sc.accent,
      color: '#fff',
      borderRadius: 3,
      letterSpacing: '0.05em',
      textTransform: 'uppercase'
    }
  }, t.tag), React.createElement(Btn, {
    kind: "ghost"
  }, "Preview fullscreen ", React.createElement(Icons.arrow_right, {
    size: 11
  })), React.createElement(Btn, {
    kind: "primary"
  }, "Use this template ", React.createElement(Icons.arrow_right, {
    size: 11
  }))), React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      flex: 1.4,
      background: sc.panelMute,
      padding: '24px 28px',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      marginBottom: 16
    }
  }, React.createElement("span", {
    style: {
      fontSize: 10.5,
      fontFamily: sc.mono,
      color: sc.textMute,
      textTransform: 'uppercase',
      letterSpacing: '0.08em'
    }
  }, "Preview with your data"), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("div", {
    style: {
      display: 'flex',
      gap: 3,
      alignItems: 'center',
      fontSize: 11,
      color: sc.textMute,
      fontFamily: sc.mono
    }
  }, ['Cover', 'p.4–5', 'p.6–7', 'Index'].map((p, i) => React.createElement("button", {
    key: p,
    style: {
      all: 'unset',
      cursor: 'pointer',
      padding: '4px 10px',
      borderRadius: 5,
      background: i === 1 ? '#fff' : 'transparent',
      boxShadow: i === 1 ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
      color: i === 1 ? sc.text : sc.textMute,
      fontWeight: i === 1 ? 500 : 400
    }
  }, p)))), React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center'
    }
  }, React.createElement("div", {
    style: {
      width: '100%',
      maxWidth: 720,
      aspectRatio: '420/297',
      boxShadow: '0 12px 32px rgba(0,0,0,0.12)'
    }
  }, React.createElement(SpreadPreview, {
    template: t,
    scale: 1.4
  }))), React.createElement("div", {
    style: {
      marginTop: 18,
      padding: '10px 14px',
      background: '#fff',
      borderRadius: 8,
      border: `1px solid ${sc.border}`,
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      fontSize: 11.5,
      color: sc.textMute
    }
  }, React.createElement(Icons.database, {
    size: 13,
    style: {
      color: sc.accent,
      flexShrink: 0
    }
  }), React.createElement("span", null, "This preview uses your 47 selected products and 6 columns. Switch templates anytime \u2014 your data stays."))), React.createElement("div", {
    style: {
      flex: 1,
      borderLeft: `1px solid ${sc.borderSoft}`,
      overflow: 'auto',
      background: '#fff'
    }
  }, React.createElement("div", {
    style: {
      padding: '18px 22px',
      borderBottom: `1px solid ${sc.borderSoft}`
    }
  }, React.createElement("div", {
    style: {
      fontSize: 10.5,
      fontFamily: sc.mono,
      color: sc.textMute,
      textTransform: 'uppercase',
      letterSpacing: '0.08em',
      marginBottom: 10
    }
  }, "Personality"), React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6,
      flexWrap: 'wrap'
    }
  }, t.personality.map(p => React.createElement("span", {
    key: p,
    style: {
      fontSize: 11,
      padding: '4px 10px',
      background: sc.panelMute,
      borderRadius: 999,
      color: sc.text,
      fontWeight: 500
    }
  }, p))), React.createElement("div", {
    style: {
      fontSize: 11.5,
      color: sc.textMute,
      marginTop: 10,
      lineHeight: 1.5
    }
  }, "Best for ", React.createElement("span", {
    style: {
      color: sc.text,
      fontWeight: 500
    }
  }, t.layout.best), ".")), React.createElement("div", {
    style: {
      padding: '18px 22px',
      borderBottom: `1px solid ${sc.borderSoft}`
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'baseline',
      marginBottom: 10
    }
  }, React.createElement("div", {
    style: {
      fontSize: 10.5,
      fontFamily: sc.mono,
      color: sc.textMute,
      textTransform: 'uppercase',
      letterSpacing: '0.08em'
    }
  }, "Palette"), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("span", {
    style: {
      fontSize: 10.5,
      color: sc.textDim,
      fontFamily: sc.mono
    }
  }, t.palette.length, " colors")), React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 6
    }
  }, t.palette.map(c => React.createElement("div", {
    key: c.hex,
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 11,
      padding: '7px 9px',
      background: '#fafaf8',
      borderRadius: 6,
      border: `1px solid ${sc.borderSoft}`
    }
  }, React.createElement("div", {
    style: {
      width: 32,
      height: 32,
      background: c.hex,
      borderRadius: 4,
      border: c.hex === '#FFFFFF' ? `1px solid ${sc.border}` : 'none',
      flexShrink: 0
    }
  }), React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, React.createElement("div", {
    style: {
      fontSize: 12,
      fontWeight: 500,
      color: sc.text
    }
  }, c.name), React.createElement("div", {
    style: {
      fontSize: 10.5,
      color: sc.textMute,
      lineHeight: 1.35
    }
  }, c.role)), React.createElement("span", {
    style: {
      fontSize: 10.5,
      color: sc.textMute,
      fontFamily: sc.mono
    }
  }, c.hex))))), React.createElement("div", {
    style: {
      padding: '18px 22px',
      borderBottom: `1px solid ${sc.borderSoft}`
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'baseline',
      marginBottom: 12
    }
  }, React.createElement("div", {
    style: {
      fontSize: 10.5,
      fontFamily: sc.mono,
      color: sc.textMute,
      textTransform: 'uppercase',
      letterSpacing: '0.08em'
    }
  }, "Typography"), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("span", {
    style: {
      fontSize: 10.5,
      color: sc.textDim,
      fontFamily: sc.mono
    }
  }, "3 roles")), React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 8
    }
  }, [{
    role: 'Display',
    token: t.type.display
  }, {
    role: 'Body',
    token: t.type.body
  }, {
    role: 'Meta',
    token: t.type.meta
  }].map(r => React.createElement("div", {
    key: r.role,
    style: {
      padding: '10px 12px',
      background: '#fafaf8',
      borderRadius: 6,
      border: `1px solid ${sc.borderSoft}`
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'baseline',
      gap: 8,
      marginBottom: 6
    }
  }, React.createElement("div", {
    style: {
      fontSize: 10.5,
      fontFamily: sc.mono,
      color: sc.textMute,
      textTransform: 'uppercase',
      letterSpacing: '0.05em',
      width: 50
    }
  }, r.role), React.createElement("div", {
    style: {
      flex: 1,
      fontSize: 11.5,
      color: sc.text,
      fontWeight: 500
    }
  }, r.token.label), React.createElement("div", {
    style: {
      fontSize: 10.5,
      color: sc.textDim,
      fontFamily: sc.mono
    }
  }, r.token.size, "pt")), React.createElement("div", {
    style: {
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      color: sc.text
    }
  }, React.createElement(TypeRender, {
    token: {
      ...r.token,
      size: Math.min(r.token.size, 18)
    }
  })))))), React.createElement("div", {
    style: {
      padding: '18px 22px'
    }
  }, React.createElement("div", {
    style: {
      fontSize: 10.5,
      fontFamily: sc.mono,
      color: sc.textMute,
      textTransform: 'uppercase',
      letterSpacing: '0.08em',
      marginBottom: 10
    }
  }, "Layout \xB7 rhythm"), React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: 8
    }
  }, [{
    k: 'Per row',
    v: t.layout.perRow
  }, {
    k: 'Density',
    v: t.layout.density
  }, {
    k: 'Featured',
    v: t.layout.featured
  }, {
    k: 'Pages',
    v: t.layout.pageRange
  }].map(d => React.createElement("div", {
    key: d.k,
    style: {
      padding: '8px 10px',
      background: '#fafaf8',
      border: `1px solid ${sc.borderSoft}`,
      borderRadius: 6
    }
  }, React.createElement("div", {
    style: {
      fontSize: 10.5,
      fontFamily: sc.mono,
      color: sc.textMute,
      marginBottom: 2
    }
  }, d.k), React.createElement("div", {
    style: {
      fontSize: 12,
      color: sc.text,
      fontWeight: 500
    }
  }, d.v)))))))));
};
window.ScrTemplateGalleryV2 = () => React.createElement(TemplateGalleryV2, null);
window.ScrTemplateDetail = () => React.createElement(TemplateDetail, {
  templateId: "atelier"
});
window.ScrTemplateDetailBauhaus = () => React.createElement(TemplateDetail, {
  templateId: "bauhaus"
});
})();

/* === variants/composition-shared.jsx === */
(function(){
const LIB = {
  brand: [{
    id: 'bs-1',
    kind: 'Brand story',
    title: 'Our story · since 2021',
    blurb: 'Three paragraphs · 1 hero image',
    used: 3,
    hue: 110
  }, {
    id: 'bs-2',
    kind: 'Brand story',
    title: 'How we make it',
    blurb: 'Process · 4 images · short copy',
    used: 1,
    hue: 130
  }, {
    id: 'bs-3',
    kind: 'Manifesto',
    title: 'Plant-based, always',
    blurb: 'One-page statement · large type',
    used: 2,
    hue: 90
  }],
  campaigns: [{
    id: 'cmp-1',
    kind: 'Campaign',
    title: 'Spring \u201926 · Coastal',
    blurb: 'Hero · 6 lifestyle shots',
    used: 2,
    season: 'SS26',
    hue: 200
  }, {
    id: 'cmp-2',
    kind: 'Campaign',
    title: 'Autumn \u201925 · Field',
    blurb: 'Hero · 4 lifestyle shots',
    used: 4,
    season: 'AW25',
    hue: 30
  }, {
    id: 'cmp-3',
    kind: 'Campaign',
    title: 'Holiday \u201925 · Warm',
    blurb: 'Hero · 5 lifestyle shots',
    used: 1,
    season: 'AW25',
    hue: 350
  }],
  editorial: [{
    id: 'ed-1',
    kind: 'Category intro',
    title: 'Hands collection',
    blurb: 'Color block · short copy',
    used: 3,
    hue: 110
  }, {
    id: 'ed-2',
    kind: 'Category intro',
    title: 'Hair collection',
    blurb: 'Color block · short copy',
    used: 2,
    hue: 160
  }, {
    id: 'ed-3',
    kind: 'Category intro',
    title: 'Body collection',
    blurb: 'Color block · short copy',
    used: 2,
    hue: 60
  }, {
    id: 'ed-4',
    kind: 'Letter',
    title: 'From the founder',
    blurb: 'Two-column letter · signature',
    used: 2,
    hue: 30
  }, {
    id: 'ed-5',
    kind: 'TOC preset',
    title: 'Index by category',
    blurb: 'Auto from products',
    used: 5,
    hue: 200
  }]
};
const COMP = {
  pages: [{
    id: 'p-cover',
    type: 'Cover',
    source: 'Brand · COJA',
    locked: true
  }, {
    id: 'p-letter',
    type: 'Letter',
    source: 'Editorial · From the founder'
  }, {
    id: 'p-hero',
    type: 'Campaign hero',
    source: 'Campaigns · Spring \u201926 · Coastal'
  }, {
    id: 'p-cat-h',
    type: 'Category intro',
    source: 'Editorial · Hands collection'
  }, {
    id: 'p-prods-h',
    type: 'Product spread',
    source: 'Content · 6 Hands products',
    count: 6
  }, {
    id: 'p-cat-b',
    type: 'Category intro',
    source: 'Editorial · Body collection'
  }, {
    id: 'p-prods-b',
    type: 'Product spread',
    source: 'Content · 3 Body products',
    count: 3
  }, {
    id: 'p-story',
    type: 'Brand story',
    source: 'Brand · Our story · since 2021'
  }, {
    id: 'p-index',
    type: 'Index',
    source: 'Editorial · Index by category'
  }]
};
const PageTypeChip = ({
  type,
  source,
  count,
  locked,
  color
}) => React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '8px 10px',
    borderRadius: 7,
    border: `1px solid ${sc.borderSoft}`,
    background: '#fff'
  }
}, React.createElement("div", {
  style: {
    width: 28,
    height: 36,
    background: color || sc.panelMute,
    borderRadius: 2,
    flexShrink: 0,
    backgroundImage: 'repeating-linear-gradient(135deg, rgba(0,0,0,.06) 0 1px, transparent 1px 6px)'
  }
}), React.createElement("div", {
  style: {
    flex: 1,
    minWidth: 0
  }
}, React.createElement("div", {
  style: {
    fontSize: 12,
    fontWeight: 500,
    color: sc.text,
    display: 'flex',
    alignItems: 'center',
    gap: 6
  }
}, type, count != null && React.createElement("span", {
  style: {
    fontSize: 10,
    fontFamily: sc.mono,
    color: sc.textMute
  }
}, "\xD7 ", count), locked && React.createElement("span", {
  style: {
    fontSize: 9,
    fontFamily: sc.mono,
    color: sc.textDim
  }
}, "req")), React.createElement("div", {
  style: {
    fontSize: 10.5,
    color: sc.textMute,
    fontFamily: sc.mono,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis'
  }
}, source)));
const Node = ({
  tone = 'paper',
  title,
  sub,
  children,
  w,
  style
}) => {
  const tones = {
    paper: {
      bg: '#fff',
      fg: sc.text,
      border: sc.border
    },
    cream: {
      bg: '#f7f3e8',
      fg: sc.text,
      border: '#e8dfc4'
    },
    ink: {
      bg: '#1a1a18',
      fg: '#f0eee9',
      border: '#1a1a18'
    },
    accent: {
      bg: sc.accentSoft,
      fg: sc.accent,
      border: sc.accentSoft
    },
    soft: {
      bg: sc.panelMute,
      fg: sc.text,
      border: sc.borderSoft
    }
  };
  const t = tones[tone];
  return React.createElement("div", {
    style: {
      background: t.bg,
      color: t.fg,
      border: `1px solid ${t.border}`,
      borderRadius: 10,
      padding: '14px 16px',
      width: w,
      display: 'flex',
      flexDirection: 'column',
      gap: 8,
      ...style
    }
  }, title && React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'baseline',
      gap: 8
    }
  }, React.createElement("div", {
    style: {
      fontSize: 13.5,
      fontWeight: 600,
      letterSpacing: '-0.01em'
    }
  }, title), sub && React.createElement("div", {
    style: {
      fontSize: 10.5,
      fontFamily: sc.mono,
      color: t.fg === '#f0eee9' ? '#aaa3a0' : sc.textMute,
      textTransform: 'uppercase',
      letterSpacing: '0.05em'
    }
  }, sub)), children);
};
const LibCard = ({
  item,
  selected,
  onClick,
  compact
}) => React.createElement("button", {
  onClick: onClick,
  style: {
    all: 'unset',
    cursor: 'pointer',
    display: 'flex',
    gap: 10,
    padding: 10,
    borderRadius: 8,
    background: selected ? sc.accentSoft : '#fff',
    border: `1px solid ${selected ? sc.accent : sc.border}`,
    width: '100%',
    boxSizing: 'border-box',
    textAlign: 'left'
  }
}, React.createElement("div", {
  style: {
    width: compact ? 32 : 48,
    height: compact ? 40 : 60,
    background: `oklch(0.86 0.04 ${item.hue})`,
    backgroundImage: 'repeating-linear-gradient(135deg, rgba(0,0,0,.06) 0 1px, transparent 1px 6px)',
    borderRadius: 3,
    flexShrink: 0,
    position: 'relative',
    overflow: 'hidden'
  }
}, React.createElement("div", {
  style: {
    position: 'absolute',
    inset: '18% 22%',
    background: `oklch(0.68 0.06 ${item.hue})`
  }
})), React.createElement("div", {
  style: {
    flex: 1,
    minWidth: 0
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2
  }
}, React.createElement("div", {
  style: {
    fontSize: 10,
    fontFamily: sc.mono,
    color: sc.textMute,
    textTransform: 'uppercase',
    letterSpacing: '0.06em'
  }
}, item.kind), item.season && React.createElement("span", {
  style: {
    fontSize: 9,
    fontFamily: sc.mono,
    padding: '1px 4px',
    background: sc.panelMute,
    color: sc.textMute,
    borderRadius: 3
  }
}, item.season)), React.createElement("div", {
  style: {
    fontSize: 12.5,
    fontWeight: 500,
    color: sc.text,
    lineHeight: 1.25
  }
}, item.title), !compact && React.createElement("div", {
  style: {
    fontSize: 11,
    color: sc.textMute,
    marginTop: 3,
    lineHeight: 1.35
  }
}, item.blurb), React.createElement("div", {
  style: {
    fontSize: 10,
    color: sc.textDim,
    marginTop: 4,
    fontFamily: sc.mono,
    display: 'flex',
    alignItems: 'center',
    gap: 4
  }
}, React.createElement("span", {
  style: {
    width: 4,
    height: 4,
    borderRadius: 999,
    background: sc.textDim
  }
}), "Used in ", item.used, " catalog", item.used === 1 ? '' : 's')));
const Arrow = ({
  dir = 'down',
  length = 24,
  label,
  style
}) => {
  const isV = dir === 'down' || dir === 'up';
  return React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: isV ? 'column' : 'row',
      alignItems: 'center',
      gap: 4,
      ...style
    }
  }, label && React.createElement("div", {
    style: {
      fontSize: 9.5,
      fontFamily: sc.mono,
      color: sc.textMute,
      textTransform: 'uppercase',
      letterSpacing: '0.06em'
    }
  }, label), React.createElement("svg", {
    width: isV ? 14 : length,
    height: isV ? length : 14,
    viewBox: isV ? `0 0 14 ${length}` : `0 0 ${length} 14`
  }, isV ? React.createElement("path", {
    d: `M7 0 V${length - 4} M3 ${length - 8} L7 ${length - 2} L11 ${length - 8}`,
    stroke: sc.textMute,
    strokeWidth: "1.2",
    fill: "none",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }) : React.createElement("path", {
    d: `M0 7 H${length - 4} M${length - 8} 3 L${length - 2} 7 L${length - 8} 11`,
    stroke: sc.textMute,
    strokeWidth: "1.2",
    fill: "none",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  })));
};
Object.assign(window, {
  LIB,
  COMP,
  PageTypeChip,
  Node,
  LibCard,
  Arrow
});
})();

/* === variants/scr-composition-a.jsx === */
(function(){
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const ScrCompMentalModel = () => {
  const dbCols = [{
    label: 'Products',
    sub: '312 items',
    items: ['Hands · 6', 'Hair · 12', 'Body · 14', 'Fragrance · 9', '+ 12 more categories'],
    icon: React.createElement(Icons.grid, {
      size: 14
    }),
    tone: 'paper'
  }, {
    label: 'Brand assets',
    sub: 'Workspace-level',
    items: ['Logo · 2 variants', 'Palette · 7 colors', 'Typography · 3 roles', 'Brand stories · 3', 'Manifestos · 1'],
    icon: React.createElement(Icons.brand, {
      size: 14
    }),
    tone: 'paper'
  }, {
    label: 'Editorial library',
    sub: 'New',
    items: ['Campaigns · 3', 'Category intros · 4', 'Letters · 1', 'Lookbooks · 2', 'TOC presets · 1'],
    icon: React.createElement(Icons.layers, {
      size: 14
    }),
    tone: 'paper'
  }];
  return React.createElement("div", {
    style: {
      width: '100%',
      height: '100%',
      background: '#f7f3e8',
      fontFamily: sc.font,
      padding: '36px 56px',
      boxSizing: 'border-box',
      overflow: 'auto',
      position: 'relative'
    }
  }, React.createElement("div", {
    style: {
      marginBottom: 28,
      display: 'flex',
      alignItems: 'baseline',
      gap: 14
    }
  }, React.createElement("div", {
    style: {
      fontSize: 11,
      fontFamily: sc.mono,
      color: sc.textMute,
      textTransform: 'uppercase',
      letterSpacing: '0.1em',
      padding: '3px 8px',
      background: '#fff',
      border: `1px solid ${sc.border}`,
      borderRadius: 4
    }
  }, "Mental model"), React.createElement("div", {
    style: {
      fontSize: 24,
      fontWeight: 600,
      letterSpacing: '-0.015em'
    }
  }, "A catalog is composed, not authored"), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("div", {
    style: {
      fontSize: 12,
      color: sc.textMute,
      maxWidth: 380,
      lineHeight: 1.45
    }
  }, "Everything lives outside the catalog and is referenced into it. Make a new catalog next month \u2014 reuse almost everything.")), React.createElement("div", {
    style: {
      position: 'relative',
      marginBottom: 14
    }
  }, React.createElement("div", {
    style: {
      position: 'absolute',
      left: 0,
      top: 16,
      fontSize: 10,
      fontFamily: sc.mono,
      color: sc.textDim,
      textTransform: 'uppercase',
      letterSpacing: '0.1em',
      writingMode: 'vertical-rl',
      transform: 'rotate(180deg)'
    }
  }, "Workspace \xB7 1"), React.createElement("div", {
    style: {
      marginLeft: 32,
      background: '#fff',
      border: `1px solid ${sc.border}`,
      borderRadius: 14,
      padding: 18
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      marginBottom: 14
    }
  }, React.createElement(Icons.database, {
    size: 16,
    style: {
      color: sc.text
    }
  }), React.createElement("div", {
    style: {
      fontSize: 15,
      fontWeight: 600
    }
  }, "Database"), React.createElement("div", {
    style: {
      fontSize: 11,
      color: sc.textMute
    }
  }, "\xB7 lives in your workspace, shared by every catalog"), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("span", {
    style: {
      fontSize: 10,
      fontFamily: sc.mono,
      padding: '2px 7px',
      background: sc.panelMute,
      color: sc.textMute,
      borderRadius: 3,
      letterSpacing: '0.04em'
    }
  }, "EDIT IN SETTINGS")), React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(3, 1fr)',
      gap: 12
    }
  }, dbCols.map(c => React.createElement("div", {
    key: c.label,
    style: {
      background: '#fafaf6',
      border: `1px solid ${sc.borderSoft}`,
      borderRadius: 9,
      padding: 14
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      marginBottom: 10
    }
  }, React.createElement("span", {
    style: {
      color: sc.textMute
    }
  }, c.icon), React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 600
    }
  }, c.label), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("span", {
    style: {
      fontSize: 10,
      fontFamily: sc.mono,
      color: sc.textDim
    }
  }, c.sub)), React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 4
    }
  }, c.items.map((it, i) => React.createElement("div", {
    key: i,
    style: {
      fontSize: 11,
      color: sc.textMute,
      fontFamily: sc.mono,
      display: 'flex',
      alignItems: 'center',
      gap: 6
    }
  }, React.createElement("span", {
    style: {
      width: 3,
      height: 3,
      borderRadius: 999,
      background: sc.textDim
    }
  }), it)))))))), React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'center',
      gap: 200,
      margin: '6px 0'
    }
  }, React.createElement(Arrow, {
    dir: "down",
    length: 28,
    label: "filter"
  }), React.createElement(Arrow, {
    dir: "down",
    length: 28,
    label: "reference"
  }), React.createElement(Arrow, {
    dir: "down",
    length: 28,
    label: "reference"
  })), React.createElement("div", {
    style: {
      position: 'relative',
      marginBottom: 14
    }
  }, React.createElement("div", {
    style: {
      position: 'absolute',
      left: 0,
      top: 16,
      fontSize: 10,
      fontFamily: sc.mono,
      color: sc.textDim,
      textTransform: 'uppercase',
      letterSpacing: '0.1em',
      writingMode: 'vertical-rl',
      transform: 'rotate(180deg)'
    }
  }, "Catalog \xB7 N"), React.createElement("div", {
    style: {
      marginLeft: 32,
      background: '#1a1a18',
      color: '#f0eee9',
      borderRadius: 14,
      padding: 18
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      marginBottom: 14
    }
  }, React.createElement(Icons.pages, {
    size: 16
  }), React.createElement("div", {
    style: {
      fontSize: 15,
      fontWeight: 600
    }
  }, "Catalog: COJA Spring \u201926"), React.createElement("div", {
    style: {
      fontSize: 11,
      color: '#a8a59c'
    }
  }, "\xB7 a composition that points back to the database"), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("span", {
    style: {
      fontSize: 10,
      fontFamily: sc.mono,
      padding: '2px 7px',
      background: 'rgba(255,255,255,0.07)',
      color: '#d8d4c8',
      borderRadius: 3,
      letterSpacing: '0.04em'
    }
  }, "YOU ARE HERE")), React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: '1.6fr 1fr 1fr',
      gap: 12
    }
  }, React.createElement("div", {
    style: {
      background: '#222220',
      border: '1px solid #2e2e2a',
      borderRadius: 9,
      padding: 14
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      marginBottom: 10
    }
  }, React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 600
    }
  }, "Content"), React.createElement("span", {
    style: {
      fontSize: 10,
      fontFamily: sc.mono,
      color: '#a8a59c'
    }
  }, "what\u2019s in this catalog")), [{
    kind: 'Products',
    detail: '47 from filter · Hands + Body',
    mono: true
  }, {
    kind: 'Editorial',
    detail: 'Brand story, Spring \u201926 hero, 2 category intros',
    mono: true
  }, {
    kind: 'Free elements',
    detail: '1 letter page, 1 custom intro block',
    mono: true
  }].map((r, i) => React.createElement("div", {
    key: i,
    style: {
      display: 'flex',
      flexDirection: 'column',
      padding: '8px 0',
      borderTop: i === 0 ? 'none' : '1px solid #2a2a26'
    }
  }, React.createElement("div", {
    style: {
      fontSize: 11.5,
      fontWeight: 500,
      color: '#f0eee9'
    }
  }, r.kind), React.createElement("div", {
    style: {
      fontSize: 10.5,
      color: '#a8a59c',
      fontFamily: sc.mono,
      marginTop: 2
    }
  }, r.detail)))), React.createElement("div", {
    style: {
      background: '#222220',
      border: '1px solid #2e2e2a',
      borderRadius: 9,
      padding: 14,
      position: 'relative'
    }
  }, React.createElement("div", {
    style: {
      position: 'absolute',
      left: -10,
      top: '50%',
      transform: 'translateY(-50%)',
      fontSize: 18,
      color: '#d8f24a',
      fontFamily: sc.mono
    }
  }, "\xD7"), React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      marginBottom: 10
    }
  }, React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 600
    }
  }, "Template"), React.createElement("span", {
    style: {
      fontSize: 10,
      fontFamily: sc.mono,
      color: '#a8a59c'
    }
  }, "design DNA")), React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '8px 10px',
      background: '#2a2a26',
      borderRadius: 6
    }
  }, React.createElement("div", {
    style: {
      width: 28,
      height: 36,
      background: '#EDE2D2',
      borderRadius: 2,
      position: 'relative'
    }
  }, React.createElement("div", {
    style: {
      position: 'absolute',
      inset: '20% 22%',
      background: '#B66D4A'
    }
  })), React.createElement("div", {
    style: {
      flex: 1
    }
  }, React.createElement("div", {
    style: {
      fontSize: 12,
      fontWeight: 500,
      fontFamily: '"PT Serif", serif',
      fontStyle: 'italic'
    }
  }, "Atelier"), React.createElement("div", {
    style: {
      fontSize: 10,
      color: '#a8a59c',
      fontFamily: sc.mono
    }
  }, "PT Serif \xB7 Terracotta"))), React.createElement("div", {
    style: {
      fontSize: 10.5,
      color: '#a8a59c',
      fontFamily: sc.mono,
      marginTop: 10,
      lineHeight: 1.4
    }
  }, "Swap template \u2192 everything re-renders. Content stays.")), React.createElement("div", {
    style: {
      background: '#222220',
      border: '1px solid #2e2e2a',
      borderRadius: 9,
      padding: 14,
      position: 'relative'
    }
  }, React.createElement("div", {
    style: {
      position: 'absolute',
      left: -10,
      top: '50%',
      transform: 'translateY(-50%)',
      fontSize: 18,
      color: '#d8f24a',
      fontFamily: sc.mono
    }
  }, "\xD7"), React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      marginBottom: 10
    }
  }, React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 600
    }
  }, "Page order"), React.createElement("span", {
    style: {
      fontSize: 10,
      fontFamily: sc.mono,
      color: '#a8a59c'
    }
  }, "9 pages")), React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 3
    }
  }, COMP.pages.slice(0, 6).map((p, i) => React.createElement("div", {
    key: p.id,
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      fontSize: 10.5,
      fontFamily: sc.mono,
      color: '#d8d4c8'
    }
  }, React.createElement("span", {
    style: {
      color: '#6e6c64',
      width: 16
    }
  }, (i + 1).toString().padStart(2, '0')), React.createElement("span", {
    style: {
      width: 6,
      height: 8,
      background: i === 0 ? '#d8f24a' : '#3a3a36',
      borderRadius: 1
    }
  }), React.createElement("span", null, p.type))), React.createElement("div", {
    style: {
      fontSize: 10.5,
      color: '#6e6c64',
      fontFamily: sc.mono,
      marginTop: 2
    }
  }, "+ 3 more")))))), React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'center',
      margin: '6px 0'
    }
  }, React.createElement(Arrow, {
    dir: "down",
    length: 28,
    label: "render"
  })), React.createElement("div", {
    style: {
      marginLeft: 32,
      display: 'flex',
      gap: 12,
      alignItems: 'stretch'
    }
  }, [{
    label: 'PDF',
    sub: 'Print-ready · 9 pages · 24 MB',
    icon: React.createElement(Icons.download, {
      size: 14
    })
  }, {
    label: 'Online',
    sub: 'Hosted spread viewer · shareable URL',
    icon: React.createElement(Icons.share, {
      size: 14
    })
  }, {
    label: 'Embed',
    sub: 'Iframe + CMS handoff',
    icon: React.createElement(Icons.zap, {
      size: 14
    })
  }, {
    label: 'Re-export',
    sub: 'Same content, different template &rarr; new look',
    icon: React.createElement(Icons.sparkle, {
      size: 14
    }),
    accent: true
  }].map((o, i) => React.createElement("div", {
    key: i,
    style: {
      flex: 1,
      background: o.accent ? sc.accentSoft : '#fff',
      borderRadius: 9,
      border: `1px solid ${o.accent ? sc.accent : sc.border}`,
      padding: '12px 14px',
      display: 'flex',
      alignItems: 'center',
      gap: 10
    }
  }, React.createElement("span", {
    style: {
      color: o.accent ? sc.accent : sc.text
    }
  }, o.icon), React.createElement("div", null, React.createElement("div", {
    style: {
      fontSize: 12.5,
      fontWeight: 600,
      color: o.accent ? sc.accent : sc.text
    }
  }, o.label), React.createElement("div", {
    style: {
      fontSize: 10.5,
      color: o.accent ? sc.accent : sc.textMute,
      marginTop: 1
    }
  }, o.sub))))), React.createElement("div", {
    style: {
      marginTop: 22,
      padding: '14px 16px',
      background: '#fff',
      borderRadius: 9,
      border: `1px dashed ${sc.border}`,
      display: 'flex',
      alignItems: 'flex-start',
      gap: 12,
      marginLeft: 32
    }
  }, React.createElement(Icons.sparkle, {
    size: 16,
    style: {
      color: sc.accent,
      marginTop: 2
    }
  }), React.createElement("div", {
    style: {
      fontSize: 12,
      color: sc.textMute,
      lineHeight: 1.5,
      flex: 1
    }
  }, React.createElement("span", {
    style: {
      color: sc.text,
      fontWeight: 500
    }
  }, "This is how Produlog differs from Canva."), " Canva documents are one-offs \u2014 every text, image and decision lives inside the file. Produlog catalogs are ", React.createElement("em", null, "views"), " over a workspace database. Next quarter\u2019s catalog reuses 90% of this one.")));
};
const ScrCompProductSelection = () => {
  const tree = [{
    id: 'h',
    label: 'Hands',
    count: 6,
    total: 6,
    on: 'all',
    children: [{
      id: 'h-s',
      label: 'Hand wash',
      count: 6,
      total: 6,
      on: 'all'
    }]
  }, {
    id: 'hr',
    label: 'Hair',
    count: 0,
    total: 12,
    on: 'none'
  }, {
    id: 'b',
    label: 'Body',
    count: 3,
    total: 14,
    on: 'some',
    children: [{
      id: 'b-l',
      label: 'Lotion',
      count: 2,
      total: 5,
      on: 'some'
    }, {
      id: 'b-w',
      label: 'Body wash',
      count: 1,
      total: 6,
      on: 'some'
    }, {
      id: 'b-o',
      label: 'Oil',
      count: 0,
      total: 3,
      on: 'none'
    }]
  }, {
    id: 'f',
    label: 'Fragrance',
    count: 0,
    total: 9,
    on: 'none'
  }, {
    id: 'g',
    label: 'Gift sets',
    count: 0,
    total: 4,
    on: 'none'
  }];
  return React.createElement("div", {
    style: {
      width: '100%',
      height: '100%',
      position: 'relative',
      fontFamily: sc.font,
      overflow: 'hidden'
    }
  }, React.createElement(Backdrop, null), React.createElement("div", {
    style: {
      position: 'absolute',
      inset: '24px 36px',
      background: '#fff',
      borderRadius: 16,
      boxShadow: '0 12px 48px rgba(0,0,0,0.25), 0 0 0 1px rgba(0,0,0,0.05)',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      padding: '16px 24px',
      borderBottom: `1px solid ${sc.borderSoft}`,
      display: 'flex',
      alignItems: 'center',
      gap: 12
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      fontSize: 12,
      color: sc.textMute,
      fontFamily: sc.mono,
      textTransform: 'uppercase',
      letterSpacing: '0.06em'
    }
  }, React.createElement(Icons.pages, {
    size: 12
  }), React.createElement("span", null, "COJA Spring \u201926"), React.createElement(Icons.chev_right, {
    size: 10
  }), React.createElement("span", null, "Content"), React.createElement(Icons.chev_right, {
    size: 10
  }), React.createElement("span", {
    style: {
      color: sc.text
    }
  }, "Products")), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6
    }
  }, ['Products', 'Editorial', 'Free elements'].map((t, i) => React.createElement("button", {
    key: t,
    style: {
      all: 'unset',
      cursor: 'pointer',
      padding: '6px 12px',
      borderRadius: 6,
      fontSize: 12,
      fontWeight: i === 0 ? 600 : 400,
      color: i === 0 ? sc.text : sc.textMute,
      background: i === 0 ? sc.panelMute : 'transparent',
      fontFamily: sc.font
    }
  }, t, i === 1 && React.createElement("span", {
    style: {
      marginLeft: 6,
      fontSize: 10,
      fontFamily: sc.mono,
      color: sc.textDim
    }
  }, "4"), i === 2 && React.createElement("span", {
    style: {
      marginLeft: 6,
      fontSize: 10,
      fontFamily: sc.mono,
      color: sc.textDim
    }
  }, "1"))))), React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      width: 280,
      borderRight: `1px solid ${sc.borderSoft}`,
      background: '#fafaf6',
      display: 'flex',
      flexDirection: 'column'
    }
  }, React.createElement("div", {
    style: {
      padding: '14px 18px 10px'
    }
  }, React.createElement("div", {
    style: {
      fontSize: 11,
      fontFamily: sc.mono,
      color: sc.textMute,
      textTransform: 'uppercase',
      letterSpacing: '0.08em',
      marginBottom: 8
    }
  }, "Categories"), React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      padding: '6px 8px',
      background: '#fff',
      borderRadius: 6,
      border: `1px solid ${sc.borderSoft}`
    }
  }, React.createElement(Icons.search, {
    size: 12,
    style: {
      color: sc.textDim
    }
  }), React.createElement("span", {
    style: {
      fontSize: 12,
      color: sc.textDim
    }
  }, "Search categories & products"))), React.createElement("div", {
    style: {
      flex: 1,
      overflow: 'auto',
      padding: '0 8px 12px'
    }
  }, tree.map(cat => React.createElement("div", {
    key: cat.id
  }, React.createElement(CatRow, _extends({}, cat, {
    indent: 0
  })), cat.children && cat.children.map(ch => React.createElement(CatRow, _extends({
    key: ch.id
  }, ch, {
    indent: 1
  })))))), React.createElement("div", {
    style: {
      padding: '12px 18px',
      borderTop: `1px solid ${sc.borderSoft}`,
      fontSize: 11,
      color: sc.textMute,
      fontFamily: sc.mono,
      lineHeight: 1.45
    }
  }, "Saved presets \xB7 3", React.createElement("br", null), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      color: sc.accent,
      marginTop: 4
    }
  }, "Save current as preset \u2192"))), React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      padding: '12px 20px',
      borderBottom: `1px solid ${sc.borderSoft}`,
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      flexWrap: 'wrap'
    }
  }, React.createElement("div", {
    style: {
      fontSize: 11,
      fontFamily: sc.mono,
      color: sc.textMute,
      textTransform: 'uppercase',
      letterSpacing: '0.08em',
      marginRight: 4
    }
  }, "Filters"), [{
    l: 'Category: Hands + Body',
    active: true
  }, {
    l: 'In stock',
    active: true
  }, {
    l: 'Launched ≥ 2024',
    active: false
  }, {
    l: 'Price ≤ €30',
    active: false
  }, {
    l: 'Has hero image',
    active: true
  }].map(c => React.createElement("span", {
    key: c.l,
    style: {
      fontSize: 11,
      padding: '4px 9px',
      borderRadius: 999,
      background: c.active ? sc.accentSoft : '#fff',
      color: c.active ? sc.accent : sc.textMute,
      border: `1px solid ${c.active ? sc.accent : sc.border}`,
      fontFamily: sc.mono,
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4
    }
  }, c.active && React.createElement(Icons.check, {
    size: 9,
    sw: 2.5
  }), c.l)), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      fontSize: 11,
      fontFamily: sc.mono,
      color: sc.accent,
      padding: '4px 8px'
    }
  }, React.createElement(Icons.plus, {
    size: 10,
    style: {
      marginRight: 3
    }
  }), " Add filter")), React.createElement("div", {
    style: {
      flex: 1,
      overflow: 'auto'
    }
  }, React.createElement(ProductGroup, {
    label: "Hands",
    status: "all",
    count: "6 of 6",
    hue: 110
  }), React.createElement(ProductGroup, {
    label: "Body",
    status: "some",
    count: "3 of 14",
    hue: 60
  }), React.createElement(ProductGroup, {
    label: "Hair",
    status: "none",
    count: "0 of 12 \xB7 filtered out",
    hue: 160,
    collapsed: true
  }))), React.createElement("div", {
    style: {
      width: 320,
      borderLeft: `1px solid ${sc.borderSoft}`,
      background: '#fafaf6',
      display: 'flex',
      flexDirection: 'column'
    }
  }, React.createElement("div", {
    style: {
      padding: '16px 20px 12px'
    }
  }, React.createElement("div", {
    style: {
      fontSize: 11,
      fontFamily: sc.mono,
      color: sc.textMute,
      textTransform: 'uppercase',
      letterSpacing: '0.08em'
    }
  }, "In this catalog"), React.createElement("div", {
    style: {
      fontSize: 28,
      fontWeight: 600,
      letterSpacing: '-0.02em',
      marginTop: 4
    }
  }, "9 products"), React.createElement("div", {
    style: {
      fontSize: 12,
      color: sc.textMute,
      marginTop: 2
    }
  }, "of 312 in your database"), React.createElement("div", {
    style: {
      marginTop: 12,
      height: 6,
      background: sc.panelMute,
      borderRadius: 999,
      overflow: 'hidden',
      position: 'relative'
    }
  }, React.createElement("div", {
    style: {
      position: 'absolute',
      left: 0,
      top: 0,
      bottom: 0,
      width: '3%',
      background: sc.accent
    }
  }))), React.createElement("div", {
    style: {
      padding: '0 20px 14px'
    }
  }, React.createElement("div", {
    style: {
      fontSize: 11,
      fontFamily: sc.mono,
      color: sc.textMute,
      textTransform: 'uppercase',
      letterSpacing: '0.08em',
      marginBottom: 8
    }
  }, "Breakdown"), [{
    l: 'Hands',
    n: 6,
    total: 6,
    hue: 110
  }, {
    l: 'Body',
    n: 3,
    total: 14,
    hue: 60
  }, {
    l: 'Hair',
    n: 0,
    total: 12,
    hue: 160
  }, {
    l: 'Fragrance',
    n: 0,
    total: 9,
    hue: 200
  }].map(r => React.createElement("div", {
    key: r.l,
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '5px 0'
    }
  }, React.createElement("span", {
    style: {
      width: 6,
      height: 6,
      borderRadius: 999,
      background: r.n > 0 ? `oklch(0.58 0.06 ${r.hue})` : sc.borderSoft
    }
  }), React.createElement("span", {
    style: {
      fontSize: 12,
      flex: 1,
      color: r.n > 0 ? sc.text : sc.textDim
    }
  }, r.l), React.createElement("span", {
    style: {
      fontSize: 11,
      fontFamily: sc.mono,
      color: r.n > 0 ? sc.text : sc.textDim
    }
  }, r.n, React.createElement("span", {
    style: {
      color: sc.textDim
    }
  }, "/", r.total))))), React.createElement("div", {
    style: {
      padding: '14px 20px',
      borderTop: `1px solid ${sc.borderSoft}`,
      background: '#fff'
    }
  }, React.createElement("div", {
    style: {
      fontSize: 11,
      fontFamily: sc.mono,
      color: sc.textMute,
      textTransform: 'uppercase',
      letterSpacing: '0.08em',
      marginBottom: 8
    }
  }, "Affects"), React.createElement("div", {
    style: {
      fontSize: 11.5,
      color: sc.textMute,
      lineHeight: 1.55
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6,
      marginBottom: 4
    }
  }, React.createElement(Icons.pages, {
    size: 11,
    style: {
      color: sc.textDim,
      marginTop: 2
    }
  }), React.createElement("span", null, "Product spreads \xB7 ", React.createElement("span", {
    style: {
      color: sc.text
    }
  }, "2 of 4 spreads will render"))), React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6,
      marginBottom: 4
    }
  }, React.createElement(Icons.layers, {
    size: 11,
    style: {
      color: sc.textDim,
      marginTop: 2
    }
  }), React.createElement("span", null, "Category intros \xB7 ", React.createElement("span", {
    style: {
      color: sc.text
    }
  }, "Hair + Fragrance hidden"))), React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6
    }
  }, React.createElement(Icons.list, {
    size: 11,
    style: {
      color: sc.textDim,
      marginTop: 2
    }
  }), React.createElement("span", null, "Index \xB7 ", React.createElement("span", {
    style: {
      color: sc.text
    }
  }, "auto-rebuilt"))))), React.createElement("div", {
    style: {
      flex: 1
    }
  }), React.createElement("div", {
    style: {
      padding: '14px 20px',
      borderTop: `1px solid ${sc.borderSoft}`,
      display: 'flex',
      gap: 8
    }
  }, React.createElement(Btn, {
    kind: "ghost",
    style: {
      flex: 1
    }
  }, "Cancel"), React.createElement(Btn, {
    kind: "primary",
    style: {
      flex: 1
    }
  }, "Apply"))))));
};
const CatRow = ({
  label,
  count,
  total,
  on,
  indent
}) => {
  const Box = () => {
    if (on === 'all') return React.createElement("div", {
      style: {
        width: 14,
        height: 14,
        background: sc.accent,
        borderRadius: 3,
        display: 'grid',
        placeItems: 'center',
        color: '#fff'
      }
    }, React.createElement(Icons.check, {
      size: 9,
      sw: 2.8
    }));
    if (on === 'some') return React.createElement("div", {
      style: {
        width: 14,
        height: 14,
        background: sc.accent,
        borderRadius: 3,
        display: 'grid',
        placeItems: 'center'
      }
    }, React.createElement("div", {
      style: {
        width: 6,
        height: 1.5,
        background: '#fff'
      }
    }));
    return React.createElement("div", {
      style: {
        width: 14,
        height: 14,
        border: `1.5px solid ${sc.border}`,
        borderRadius: 3,
        background: '#fff'
      }
    });
  };
  return React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '6px 8px',
      paddingLeft: 8 + indent * 18,
      cursor: 'pointer',
      borderRadius: 5,
      background: indent === 0 && on === 'all' ? '#fff' : 'transparent'
    }
  }, React.createElement(Box, null), React.createElement("span", {
    style: {
      fontSize: 12.5,
      fontWeight: indent === 0 ? 500 : 400,
      color: count > 0 ? sc.text : sc.textDim,
      flex: 1
    }
  }, label), React.createElement("span", {
    style: {
      fontSize: 10.5,
      fontFamily: sc.mono,
      color: count > 0 ? sc.text : sc.textDim
    }
  }, count, React.createElement("span", {
    style: {
      color: sc.textDim
    }
  }, "/", total)));
};
const ProductGroup = ({
  label,
  count,
  status,
  hue,
  collapsed
}) => {
  const items = [1, 2, 3, 4, 5, 6];
  return React.createElement("div", {
    style: {
      borderBottom: `1px solid ${sc.borderSoft}`
    }
  }, React.createElement("div", {
    style: {
      padding: '10px 20px',
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      background: '#fafaf6'
    }
  }, React.createElement(Icons.chev_down, {
    size: 11,
    style: {
      color: sc.textDim,
      transform: collapsed ? 'rotate(-90deg)' : 'none'
    }
  }), React.createElement("span", {
    style: {
      fontSize: 12,
      fontWeight: 500,
      color: collapsed ? sc.textDim : sc.text
    }
  }, label), React.createElement("span", {
    style: {
      fontSize: 11,
      fontFamily: sc.mono,
      color: sc.textMute
    }
  }, "\xB7 ", count), React.createElement("span", {
    style: {
      flex: 1
    }
  }), status === 'some' && React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      fontSize: 11,
      fontFamily: sc.mono,
      color: sc.accent
    }
  }, "Select all")), !collapsed && React.createElement("div", {
    style: {
      padding: '12px 20px 14px',
      display: 'grid',
      gridTemplateColumns: 'repeat(6, 1fr)',
      gap: 10
    }
  }, items.map(i => {
    const on = status === 'all' || status === 'some' && i <= 3;
    return React.createElement("div", {
      key: i,
      style: {
        position: 'relative'
      }
    }, React.createElement("div", {
      style: {
        width: '100%',
        aspectRatio: '1 / 1.1',
        background: `oklch(0.9 0.02 ${hue})`,
        backgroundImage: 'repeating-linear-gradient(135deg, rgba(0,0,0,.06) 0 1px, transparent 1px 6px)',
        borderRadius: 3,
        position: 'relative',
        overflow: 'hidden',
        border: `1.5px solid ${on ? sc.accent : 'transparent'}`,
        opacity: on ? 1 : 0.55
      }
    }, React.createElement("div", {
      style: {
        position: 'absolute',
        inset: '22% 25%',
        background: `oklch(0.65 0.05 ${hue})`
      }
    })), React.createElement("div", {
      style: {
        position: 'absolute',
        top: 5,
        left: 5,
        width: 16,
        height: 16,
        borderRadius: 3,
        background: on ? sc.accent : 'rgba(255,255,255,0.92)',
        border: on ? 'none' : `1px solid ${sc.border}`,
        display: 'grid',
        placeItems: 'center',
        color: '#fff'
      }
    }, on && React.createElement(Icons.check, {
      size: 10,
      sw: 2.8
    })), React.createElement("div", {
      style: {
        fontSize: 10.5,
        color: on ? sc.text : sc.textDim,
        fontFamily: sc.mono,
        marginTop: 5
      }
    }, "16607", i));
  })));
};
Object.assign(window, {
  ScrCompMentalModel,
  ScrCompProductSelection
});
})();

/* === variants/scr-composition-b.jsx === */
(function(){
const ScrCompFreeBinding = () => {
  return React.createElement("div", {
    style: {
      width: '100%',
      height: '100%',
      background: '#1a1a18',
      fontFamily: sc.font,
      position: 'relative',
      overflow: 'hidden',
      display: 'flex'
    }
  }, React.createElement("div", {
    style: {
      width: 52,
      background: '#0f0f0e',
      borderRight: '1px solid #25251f',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 6,
      padding: '14px 0'
    }
  }, React.createElement(Logo, {
    size: 24
  }), [React.createElement(Icons.pages, {
    size: 16
  }), React.createElement(Icons.grid, {
    size: 16
  }), React.createElement(Icons.layers, {
    size: 16
  }), React.createElement(Icons.image, {
    size: 16
  })].map((ic, i) => React.createElement("button", {
    key: i,
    style: {
      all: 'unset',
      width: 32,
      height: 32,
      borderRadius: 7,
      color: i === 2 ? '#d8f24a' : '#7a786e',
      display: 'grid',
      placeItems: 'center',
      background: i === 2 ? 'rgba(216,242,74,0.1)' : 'transparent'
    }
  }, ic))), React.createElement("div", {
    style: {
      width: 280,
      background: '#16161410',
      borderRight: '1px solid #25251f',
      display: 'flex',
      flexDirection: 'column'
    }
  }, React.createElement("div", {
    style: {
      padding: '14px 16px 10px',
      borderBottom: '1px solid #25251f'
    }
  }, React.createElement("div", {
    style: {
      fontSize: 10,
      fontFamily: sc.mono,
      color: '#7a786e',
      textTransform: 'uppercase',
      letterSpacing: '0.08em'
    }
  }, "Content \xB7 Free elements"), React.createElement("div", {
    style: {
      fontSize: 13,
      color: '#e8e6df',
      fontWeight: 500,
      marginTop: 4
    }
  }, "1 element on page 2")), React.createElement("div", {
    style: {
      padding: '10px 12px',
      display: 'flex',
      flexDirection: 'column',
      gap: 4
    }
  }, [{
    kind: 'Text block',
    label: 'Section intro',
    bound: true,
    source: 'campaign.spring26.heading'
  }].map((e, i) => React.createElement("div", {
    key: i,
    style: {
      padding: '10px 12px',
      borderRadius: 7,
      background: '#222220',
      border: '1px solid #d8f24a',
      display: 'flex',
      flexDirection: 'column',
      gap: 6
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6
    }
  }, React.createElement(Icons.type, {
    size: 12,
    style: {
      color: '#d8f24a'
    }
  }), React.createElement("span", {
    style: {
      fontSize: 12,
      color: '#f0eee9',
      fontWeight: 500
    }
  }, e.label), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("span", {
    style: {
      fontSize: 9.5,
      fontFamily: sc.mono,
      padding: '1px 5px',
      background: 'rgba(216,242,74,0.15)',
      color: '#d8f24a',
      borderRadius: 3
    }
  }, "BOUND")), React.createElement("div", {
    style: {
      fontSize: 10.5,
      fontFamily: sc.mono,
      color: '#a8a59c',
      display: 'flex',
      alignItems: 'center',
      gap: 5
    }
  }, React.createElement(Icons.zap, {
    size: 9
  }), React.createElement("span", {
    style: {
      color: '#d8f24a'
    }
  }, e.source)))), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      padding: '10px 12px',
      borderRadius: 7,
      border: '1px dashed #3a3a36',
      color: '#7a786e',
      fontSize: 12,
      display: 'flex',
      alignItems: 'center',
      gap: 6
    }
  }, React.createElement(Icons.plus, {
    size: 12
  }), " Add free element")), React.createElement("div", {
    style: {
      padding: '14px 16px 10px',
      borderTop: '1px solid #25251f',
      marginTop: 12
    }
  }, React.createElement("div", {
    style: {
      fontSize: 10,
      fontFamily: sc.mono,
      color: '#7a786e',
      textTransform: 'uppercase',
      letterSpacing: '0.08em'
    }
  }, "About bindings"), React.createElement("div", {
    style: {
      fontSize: 11.5,
      color: '#a8a59c',
      lineHeight: 1.5,
      marginTop: 6
    }
  }, "A free element can hold static text \u2014 or be ", React.createElement("span", {
    style: {
      color: '#d8f24a'
    }
  }, "bound to a database field"), ". Bound elements update everywhere when the source changes."))), React.createElement("div", {
    style: {
      flex: 1,
      background: '#1a1a18',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
      padding: 30
    }
  }, React.createElement("div", {
    style: {
      width: 400,
      aspectRatio: '210 / 297',
      background: '#EDE2D2',
      padding: '38px 36px',
      boxSizing: 'border-box',
      boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
      position: 'relative',
      display: 'flex',
      flexDirection: 'column',
      gap: 14
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      fontFamily: sc.mono,
      fontSize: 9,
      color: '#a8946b',
      letterSpacing: '0.1em'
    }
  }, React.createElement("span", null, "COJA \xB7 SS26"), React.createElement("span", null, "\u2014 02 \u2014")), React.createElement("div", {
    style: {
      position: 'relative',
      marginTop: 12
    }
  }, React.createElement("div", {
    style: {
      position: 'absolute',
      inset: -8,
      border: '1.5px solid #d8f24a',
      borderRadius: 2,
      pointerEvents: 'none'
    }
  }), [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([x, y], i) => React.createElement("div", {
    key: i,
    style: {
      position: 'absolute',
      width: 7,
      height: 7,
      background: '#d8f24a',
      border: '1.5px solid #1a1a18',
      left: x < 0 ? -12 : 'auto',
      right: x > 0 ? -12 : 'auto',
      top: y < 0 ? -12 : 'auto',
      bottom: y > 0 ? -12 : 'auto'
    }
  })), React.createElement("div", {
    style: {
      fontFamily: '"PT Serif", serif',
      fontStyle: 'italic',
      fontSize: 26,
      color: '#B66D4A',
      lineHeight: 1.1,
      letterSpacing: '-0.01em'
    }
  }, "Spring, all over again")), React.createElement("div", {
    style: {
      fontFamily: '"Geist", sans-serif',
      fontSize: 11,
      color: '#2A1F18',
      lineHeight: 1.6,
      marginTop: 8
    }
  }, "The coastal collection returns this season \u2014 six botanical blends made in small batches in our Stockholm workshop."), React.createElement("div", {
    style: {
      flex: 1,
      display: 'grid',
      gridTemplateColumns: '1fr 1fr 1fr',
      gap: 8,
      marginTop: 14,
      alignContent: 'start'
    }
  }, [110, 130, 90].map(h => React.createElement("div", {
    key: h,
    style: {
      aspectRatio: '1 / 1.2',
      background: `oklch(0.88 0.03 ${h})`,
      position: 'relative',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      position: 'absolute',
      inset: '22% 25%',
      background: `oklch(0.55 0.07 ${h})`
    }
  }))))), React.createElement("div", {
    style: {
      position: 'absolute',
      top: 78,
      right: 30,
      width: 340,
      background: '#222220',
      borderRadius: 10,
      border: '1px solid #3a3a36',
      boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      padding: '12px 14px',
      borderBottom: '1px solid #2e2e2a',
      display: 'flex',
      alignItems: 'center',
      gap: 8
    }
  }, React.createElement(Icons.zap, {
    size: 13,
    style: {
      color: '#d8f24a'
    }
  }), React.createElement("div", {
    style: {
      fontSize: 12.5,
      fontWeight: 600,
      color: '#f0eee9'
    }
  }, "Bind to data"), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("span", {
    style: {
      fontSize: 10,
      fontFamily: sc.mono,
      padding: '1px 6px',
      background: 'rgba(216,242,74,0.15)',
      color: '#d8f24a',
      borderRadius: 3
    }
  }, "1 BOUND")), React.createElement("div", {
    style: {
      padding: '10px 14px',
      borderBottom: '1px solid #2e2e2a'
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      padding: '6px 8px',
      background: '#1a1a18',
      borderRadius: 6
    }
  }, React.createElement(Icons.search, {
    size: 11,
    style: {
      color: '#7a786e'
    }
  }), React.createElement("span", {
    style: {
      fontSize: 11.5,
      color: '#f0eee9'
    }
  }, "spring"), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("span", {
    style: {
      fontSize: 9.5,
      fontFamily: sc.mono,
      color: '#7a786e'
    }
  }, "3 matches"))), React.createElement("div", {
    style: {
      maxHeight: 320,
      overflow: 'auto'
    }
  }, [{
    src: 'campaign.spring26',
    field: 'heading',
    val: 'Spring, all over again',
    bound: true
  }, {
    src: 'campaign.spring26',
    field: 'tagline',
    val: 'Coastal collection · SS26'
  }, {
    src: 'campaign.spring26',
    field: 'body',
    val: 'The coastal collection returns…'
  }].map((b, i) => React.createElement("div", {
    key: i,
    style: {
      padding: '10px 14px',
      borderBottom: '1px solid #2a2a26',
      background: b.bound ? 'rgba(216,242,74,0.05)' : 'transparent',
      display: 'flex',
      alignItems: 'flex-start',
      gap: 10,
      cursor: 'pointer'
    }
  }, React.createElement("div", {
    style: {
      width: 14,
      height: 14,
      borderRadius: 3,
      marginTop: 2,
      flexShrink: 0,
      background: b.bound ? '#d8f24a' : 'transparent',
      border: b.bound ? 'none' : '1.5px solid #3a3a36',
      display: 'grid',
      placeItems: 'center',
      color: '#1a1a18'
    }
  }, b.bound && React.createElement(Icons.check, {
    size: 9,
    sw: 3
  })), React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, React.createElement("div", {
    style: {
      fontSize: 11,
      fontFamily: sc.mono,
      color: b.bound ? '#d8f24a' : '#a8a59c'
    }
  }, b.src, React.createElement("span", {
    style: {
      color: '#7a786e'
    }
  }, "."), React.createElement("span", {
    style: {
      color: '#f0eee9'
    }
  }, b.field)), React.createElement("div", {
    style: {
      fontSize: 11.5,
      color: '#a8a59c',
      marginTop: 3,
      lineHeight: 1.35,
      fontStyle: 'italic'
    }
  }, "\"", b.val, "\"")))), React.createElement("div", {
    style: {
      padding: '10px 14px',
      fontSize: 10,
      fontFamily: sc.mono,
      color: '#7a786e',
      textTransform: 'uppercase',
      letterSpacing: '0.06em',
      background: '#1a1a18'
    }
  }, "Other sources"), [{
    lbl: 'brand.*',
    sub: '14 fields · logo, palette, copy'
  }, {
    lbl: 'products[*].field',
    sub: 'Per-product · 12 fields'
  }, {
    lbl: 'computed',
    sub: 'Sums, counts, conversions'
  }].map(s => React.createElement("div", {
    key: s.lbl,
    style: {
      padding: '8px 14px',
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      cursor: 'pointer'
    }
  }, React.createElement(Icons.chev_right, {
    size: 11,
    style: {
      color: '#5a5852'
    }
  }), React.createElement("div", {
    style: {
      fontSize: 11,
      fontFamily: sc.mono,
      color: '#a8a59c'
    }
  }, s.lbl), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("div", {
    style: {
      fontSize: 10,
      color: '#7a786e'
    }
  }, s.sub)))), React.createElement("div", {
    style: {
      padding: '10px 14px',
      borderTop: '1px solid #2e2e2a',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between'
    }
  }, React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      fontSize: 11,
      color: '#7a786e'
    }
  }, "Unbind \u2014 revert to static"), React.createElement("span", {
    style: {
      fontSize: 10,
      fontFamily: sc.mono,
      color: '#7a786e'
    }
  }, "\u21A9 to confirm"))), React.createElement("div", {
    style: {
      position: 'absolute',
      bottom: 30,
      left: 30,
      right: 30,
      padding: '12px 16px',
      background: 'rgba(255,255,255,0.04)',
      borderRadius: 8,
      border: '1px solid #25251f',
      display: 'flex',
      alignItems: 'center',
      gap: 14
    }
  }, React.createElement(Icons.sparkle, {
    size: 16,
    style: {
      color: '#d8f24a'
    }
  }), React.createElement("div", {
    style: {
      fontSize: 12,
      color: '#a8a59c',
      lineHeight: 1.5,
      flex: 1
    }
  }, React.createElement("span", {
    style: {
      color: '#f0eee9',
      fontWeight: 500
    }
  }, "This is the Canva escape hatch."), " Add a textbox anywhere \u2014 but if you bind it to ", React.createElement("span", {
    style: {
      fontFamily: sc.mono,
      color: '#d8f24a'
    }
  }, "campaign.spring26.heading"), ", editing the campaign in your library updates every catalog that uses it."))));
};
const ScrCompEditorialLibrary = () => {
  return React.createElement("div", {
    style: {
      width: '100%',
      height: '100%',
      position: 'relative',
      fontFamily: sc.font,
      overflow: 'hidden'
    }
  }, React.createElement(Backdrop, null), React.createElement("div", {
    style: {
      position: 'absolute',
      inset: '24px 36px',
      background: '#fff',
      borderRadius: 16,
      boxShadow: '0 12px 48px rgba(0,0,0,0.25), 0 0 0 1px rgba(0,0,0,0.05)',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden'
    }
  }, React.createElement(PanelHead, {
    title: "Editorial library \xB7 Workspace",
    subtitle: "Brand stories, campaigns and editorial elements. Lives outside any single catalog \u2014 pull them in when you compose a new one.",
    badge: "Workspace level",
    onClose: () => {}
  }), React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      flex: 1,
      padding: '18px 24px',
      display: 'flex',
      flexDirection: 'column',
      gap: 18,
      overflow: 'auto'
    }
  }, React.createElement(LibSection, {
    title: "Brand stories",
    hint: "Identity copy that goes in every catalog \u2014 the story, the manifesto, how it\u2019s made.",
    items: LIB.brand,
    accent: "Often used"
  }), React.createElement(LibSection, {
    title: "Campaigns",
    hint: "Seasonal hero pages. Each campaign bundles a heading, copy, hero shot and lifestyle imagery.",
    items: LIB.campaigns,
    accent: "Per season"
  }), React.createElement(LibSection, {
    title: "Editorial elements",
    hint: "Small reusable blocks \u2014 category intros, letters, TOC presets.",
    items: LIB.editorial
  })), React.createElement("div", {
    style: {
      width: 340,
      borderLeft: `1px solid ${sc.borderSoft}`,
      background: '#fafaf6',
      display: 'flex',
      flexDirection: 'column'
    }
  }, React.createElement("div", {
    style: {
      padding: '16px 20px',
      borderBottom: `1px solid ${sc.borderSoft}`
    }
  }, React.createElement("div", {
    style: {
      fontSize: 11,
      fontFamily: sc.mono,
      color: sc.textMute,
      textTransform: 'uppercase',
      letterSpacing: '0.08em'
    }
  }, "In COJA Spring \u201926"), React.createElement("div", {
    style: {
      fontSize: 14,
      fontWeight: 600,
      marginTop: 4
    }
  }, "5 editorial pieces added"), React.createElement("div", {
    style: {
      fontSize: 11.5,
      color: sc.textMute,
      marginTop: 4,
      lineHeight: 1.5
    }
  }, "Pulled from the library \u2014 edits there cascade here. Drag to reorder.")), React.createElement("div", {
    style: {
      flex: 1,
      overflow: 'auto',
      padding: '12px 16px',
      display: 'flex',
      flexDirection: 'column',
      gap: 6
    }
  }, [{
    idx: '01',
    kind: 'Letter',
    title: 'From the founder',
    hue: 30
  }, {
    idx: '03',
    kind: 'Campaign',
    title: 'Spring \u201926 · Coastal',
    hue: 200
  }, {
    idx: '04',
    kind: 'Category intro',
    title: 'Hands collection',
    hue: 110
  }, {
    idx: '06',
    kind: 'Category intro',
    title: 'Body collection',
    hue: 60
  }, {
    idx: '08',
    kind: 'Brand story',
    title: 'Our story · since 2021',
    hue: 110
  }].map(c => React.createElement("div", {
    key: c.idx,
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      padding: '8px 10px',
      background: '#fff',
      borderRadius: 7,
      border: `1px solid ${sc.border}`
    }
  }, React.createElement("span", {
    style: {
      fontSize: 10.5,
      fontFamily: sc.mono,
      color: sc.textDim,
      width: 18
    }
  }, c.idx), React.createElement("div", {
    style: {
      width: 24,
      height: 30,
      background: `oklch(0.86 0.04 ${c.hue})`,
      backgroundImage: 'repeating-linear-gradient(135deg, rgba(0,0,0,.06) 0 1px, transparent 1px 6px)',
      borderRadius: 2,
      position: 'relative',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      position: 'absolute',
      inset: '18% 22%',
      background: `oklch(0.62 0.06 ${c.hue})`
    }
  })), React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, React.createElement("div", {
    style: {
      fontSize: 10,
      fontFamily: sc.mono,
      color: sc.textMute,
      textTransform: 'uppercase',
      letterSpacing: '0.06em'
    }
  }, c.kind), React.createElement("div", {
    style: {
      fontSize: 12,
      fontWeight: 500,
      marginTop: 1,
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }
  }, c.title)), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      color: sc.textDim,
      padding: 2
    }
  }, React.createElement(Icons.close, {
    size: 11
  })))), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      padding: '10px 12px',
      borderRadius: 7,
      border: `1px dashed ${sc.border}`,
      color: sc.textMute,
      fontSize: 11.5,
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      marginTop: 4
    }
  }, React.createElement(Icons.plus, {
    size: 11
  }), " Add new editorial \u2014 save back to library")), React.createElement("div", {
    style: {
      padding: '12px 20px',
      borderTop: `1px solid ${sc.borderSoft}`,
      fontSize: 11,
      color: sc.textMute,
      lineHeight: 1.45
    }
  }, React.createElement(Icons.sparkle, {
    size: 11,
    style: {
      color: sc.accent,
      marginRight: 4,
      verticalAlign: 'middle'
    }
  }), React.createElement("span", {
    style: {
      color: sc.text
    }
  }, "Editorial is optional."), " A pure product list works too \u2014 some catalogs use only products + cover.")))));
};
const LibSection = ({
  title,
  hint,
  items,
  accent
}) => React.createElement("div", null, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 10,
    marginBottom: 6
  }
}, React.createElement("div", {
  style: {
    fontSize: 14,
    fontWeight: 600,
    letterSpacing: '-0.01em'
  }
}, title), accent && React.createElement("div", {
  style: {
    fontSize: 10,
    fontFamily: sc.mono,
    color: sc.textDim,
    textTransform: 'uppercase',
    letterSpacing: '0.06em'
  }
}, accent), React.createElement("span", {
  style: {
    flex: 1
  }
}), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11.5,
    color: sc.accent,
    fontFamily: sc.mono
  }
}, React.createElement(Icons.plus, {
  size: 10,
  style: {
    verticalAlign: 'middle',
    marginRight: 2
  }
}), " New")), React.createElement("div", {
  style: {
    fontSize: 11.5,
    color: sc.textMute,
    marginBottom: 10,
    lineHeight: 1.45,
    maxWidth: 540
  }
}, hint), React.createElement("div", {
  style: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: 10
  }
}, items.map(it => React.createElement(LibCard, {
  key: it.id,
  item: it
}))));
const ScrCompRhythm = () => {
  const grid = [];
  for (let i = 0; i < 18; i++) {
    const featured = i % 6 === 0;
    const spread = i === 11;
    grid.push({
      i,
      featured,
      spread
    });
  }
  return React.createElement("div", {
    style: {
      width: '100%',
      height: '100%',
      position: 'relative',
      fontFamily: sc.font,
      overflow: 'hidden'
    }
  }, React.createElement(Backdrop, null), React.createElement("div", {
    style: {
      position: 'absolute',
      inset: '24px 36px',
      background: '#fff',
      borderRadius: 16,
      boxShadow: '0 12px 48px rgba(0,0,0,0.25), 0 0 0 1px rgba(0,0,0,0.05)',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden'
    }
  }, React.createElement(PanelHead, {
    title: "Layout rhythm",
    subtitle: "How products flow across pages. The template proposes a rhythm \u2014 you can adjust it, and any product can break the pattern.",
    badge: "From template \xB7 Atelier",
    onClose: () => {}
  }), React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      width: 380,
      borderRight: `1px solid ${sc.borderSoft}`,
      background: '#fafaf6',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'auto'
    }
  }, React.createElement("div", {
    style: {
      padding: '14px 20px 8px'
    }
  }, React.createElement("div", {
    style: {
      fontSize: 11,
      fontFamily: sc.mono,
      color: sc.textMute,
      textTransform: 'uppercase',
      letterSpacing: '0.08em'
    }
  }, "Default size"), React.createElement("div", {
    style: {
      marginTop: 8,
      display: 'flex',
      gap: 6
    }
  }, ['S', 'M', 'L', 'XL'].map(s => React.createElement("button", {
    key: s,
    style: {
      all: 'unset',
      cursor: 'pointer',
      flex: 1,
      padding: '8px 0',
      textAlign: 'center',
      borderRadius: 6,
      fontSize: 12,
      fontFamily: sc.mono,
      background: s === 'M' ? sc.text : '#fff',
      color: s === 'M' ? '#fff' : sc.text,
      border: `1px solid ${s === 'M' ? sc.text : sc.border}`
    }
  }, s))), React.createElement("div", {
    style: {
      fontSize: 11,
      color: sc.textMute,
      marginTop: 6
    }
  }, "1 \xD7 1 in a 2-column grid \xB7 Atelier default")), React.createElement("div", {
    style: {
      padding: '14px 20px 8px',
      borderTop: `1px solid ${sc.borderSoft}`,
      marginTop: 14
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center'
    }
  }, React.createElement("div", {
    style: {
      fontSize: 11,
      fontFamily: sc.mono,
      color: sc.textMute,
      textTransform: 'uppercase',
      letterSpacing: '0.08em',
      flex: 1
    }
  }, "Rhythm rules"), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      fontSize: 11,
      color: sc.accent,
      fontFamily: sc.mono
    }
  }, "+ Rule")), React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 8,
      marginTop: 10
    }
  }, React.createElement(RhythmRule, {
    on: true,
    every: "6th",
    then: "Featured \xB7 2 \xD7 1",
    detail: "Larger image, longer copy"
  }), React.createElement(RhythmRule, {
    on: true,
    every: "category start",
    then: "Full-bleed intro spread",
    detail: "Pulls editorial \xB7 Category intro"
  }), React.createElement(RhythmRule, {
    on: true,
    every: "12th",
    then: "Full spread \xB7 2 \xD7 2",
    detail: "Hero treatment \xB7 1 page each side",
    off: true
  }), React.createElement(RhythmRule, {
    on: true,
    every: "last in category",
    then: "Quiet spacer + page break",
    off: true
  }))), React.createElement("div", {
    style: {
      padding: '14px 20px 8px',
      borderTop: `1px solid ${sc.borderSoft}`,
      marginTop: 14
    }
  }, React.createElement("div", {
    style: {
      fontSize: 11,
      fontFamily: sc.mono,
      color: sc.textMute,
      textTransform: 'uppercase',
      letterSpacing: '0.08em'
    }
  }, "Overrides"), React.createElement("div", {
    style: {
      fontSize: 11.5,
      color: sc.textMute,
      marginTop: 6,
      lineHeight: 1.45
    }
  }, "3 products break the rhythm by hand. Click a product in preview to override."), React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 5,
      marginTop: 10
    }
  }, [{
    id: '166070',
    name: 'Bergamot & Sage',
    diff: 'M → XL · standard → full spec'
  }, {
    id: '166080',
    name: 'Wild Juniper',
    diff: 'M → L'
  }, {
    id: '166090',
    name: 'Cedar Mist',
    diff: 'image-only → standard'
  }].map(o => React.createElement("div", {
    key: o.id,
    style: {
      display: 'flex',
      gap: 8,
      padding: '7px 10px',
      background: '#fff',
      borderRadius: 6,
      border: `1px solid ${sc.borderSoft}`
    }
  }, React.createElement("span", {
    style: {
      fontSize: 10.5,
      fontFamily: sc.mono,
      color: sc.textDim,
      width: 44
    }
  }, o.id), React.createElement("span", {
    style: {
      fontSize: 11.5,
      fontWeight: 500,
      color: sc.text,
      flex: 1,
      minWidth: 0,
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }
  }, o.name), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      color: sc.textDim
    }
  }, React.createElement(Icons.close, {
    size: 10
  })))))), React.createElement("div", {
    style: {
      flex: 1
    }
  }), React.createElement("div", {
    style: {
      padding: '14px 20px',
      borderTop: `1px solid ${sc.borderSoft}`,
      fontSize: 11,
      color: sc.textMute,
      lineHeight: 1.5
    }
  }, React.createElement(Icons.sparkle, {
    size: 11,
    style: {
      color: sc.accent,
      marginRight: 4,
      verticalAlign: 'middle'
    }
  }), "Atelier\u2019s rhythm is calm (every 6th). Bauhaus is aggressive (every 3rd). Mono Spec has no rhythm.")), React.createElement("div", {
    style: {
      flex: 1,
      background: '#ece6d8',
      padding: 28,
      display: 'flex',
      flexDirection: 'column',
      gap: 14,
      overflow: 'auto'
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 10
    }
  }, React.createElement("div", {
    style: {
      fontSize: 11,
      fontFamily: sc.mono,
      color: sc.textMute,
      textTransform: 'uppercase',
      letterSpacing: '0.08em'
    }
  }, "Rhythm preview \xB7 18 products \xB7 6 spreads"), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      fontSize: 11,
      fontFamily: sc.mono,
      color: sc.textMute,
      padding: '4px 10px',
      background: '#fff',
      borderRadius: 999,
      border: `1px solid ${sc.border}`
    }
  }, "9 products (this catalog)"), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      fontSize: 11,
      fontFamily: sc.mono,
      color: sc.text,
      padding: '4px 10px',
      background: '#fff',
      borderRadius: 999,
      border: `1px solid ${sc.text}`,
      fontWeight: 500
    }
  }, "18 simulated")), React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(6, 1fr)',
      gap: 6
    }
  }, grid.map(c => {
    const w = c.spread ? 2 : c.featured ? 2 : 1;
    if (c.spread) return null;
    return React.createElement("div", {
      key: c.i,
      style: {
        gridColumn: `span ${w}`,
        aspectRatio: c.featured ? '2 / 1.4' : '1 / 1.4',
        background: '#fff',
        boxShadow: '0 1px 2px rgba(0,0,0,0.06)',
        padding: 8,
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
        border: c.featured ? `1.5px solid ${sc.accent}` : 'none',
        position: 'relative'
      }
    }, React.createElement("div", {
      style: {
        flex: 1,
        background: `oklch(0.88 0.03 ${c.i * 30 % 360})`,
        position: 'relative',
        overflow: 'hidden'
      }
    }, React.createElement("div", {
      style: {
        position: 'absolute',
        inset: '22% 28%',
        background: `oklch(0.6 0.06 ${c.i * 30 % 360})`
      }
    })), React.createElement("div", {
      style: {
        fontFamily: '"PT Serif", serif',
        fontStyle: 'italic',
        fontSize: c.featured ? 11 : 8,
        color: '#B66D4A'
      }
    }, "Bergamot & Sage"), React.createElement("div", {
      style: {
        fontFamily: sc.mono,
        fontSize: 6.5,
        color: '#8a7a5a',
        letterSpacing: '0.04em'
      }
    }, "250ML \xB7 16607", c.i % 10), c.featured && React.createElement("div", {
      style: {
        position: 'absolute',
        top: -8,
        right: -8,
        fontSize: 8.5,
        fontFamily: sc.mono,
        padding: '2px 6px',
        background: sc.accent,
        color: '#fff',
        borderRadius: 3,
        letterSpacing: '0.05em'
      }
    }, "FEATURED \xB7 2\xD71"), React.createElement("div", {
      style: {
        position: 'absolute',
        bottom: 4,
        right: 6,
        fontSize: 8,
        fontFamily: sc.mono,
        color: '#8a7a5a'
      }
    }, (c.i + 1).toString().padStart(2, '0')));
  }), React.createElement("div", {
    style: {
      gridColumn: 'span 6',
      background: '#B66D4A',
      padding: 18,
      display: 'flex',
      flexDirection: 'column',
      gap: 6,
      minHeight: 110,
      position: 'relative'
    }
  }, React.createElement("div", {
    style: {
      position: 'absolute',
      top: -8,
      left: 14,
      fontSize: 8.5,
      fontFamily: sc.mono,
      padding: '2px 6px',
      background: sc.accent,
      color: '#fff',
      borderRadius: 3,
      letterSpacing: '0.05em'
    }
  }, "FULL SPREAD \xB7 2\xD72 \xB7 OVERRIDE"), React.createElement("div", {
    style: {
      fontFamily: '"PT Serif", serif',
      fontStyle: 'italic',
      fontSize: 22,
      color: '#EDE2D2'
    }
  }, "Bergamot & Sage"), React.createElement("div", {
    style: {
      fontFamily: sc.font,
      fontSize: 11,
      color: '#EDE2D2',
      opacity: 0.85,
      maxWidth: 420,
      lineHeight: 1.5
    }
  }, "Full spec page \u2014 ingredients, origin, usage, awards. Manually upgraded from default M."))), React.createElement("div", {
    style: {
      display: 'flex',
      gap: 16,
      padding: '12px 14px',
      background: '#fff',
      borderRadius: 8,
      border: `1px solid ${sc.borderSoft}`,
      marginTop: 4
    }
  }, React.createElement(Legend, {
    swatch: sc.accent,
    label: "Featured \xB7 rule",
    detail: "2 \xD7 1, every 6th"
  }), React.createElement(Legend, {
    swatch: "#B66D4A",
    label: "Full spread \xB7 override",
    detail: "Cherry-picked"
  }), React.createElement(Legend, {
    swatch: "#fff",
    border: true,
    label: "Default",
    detail: "1 \xD7 1"
  }), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("div", {
    style: {
      fontSize: 11,
      color: sc.textMute,
      fontFamily: sc.mono
    }
  }, "3 featured \xB7 1 override \xB7 14 default"))))));
};
const RhythmRule = ({
  every,
  then,
  detail,
  off
}) => React.createElement("div", {
  style: {
    padding: '10px 12px',
    background: '#fff',
    borderRadius: 7,
    border: `1px solid ${off ? sc.borderSoft : sc.border}`,
    opacity: off ? 0.55 : 1,
    display: 'flex',
    alignItems: 'flex-start',
    gap: 10
  }
}, React.createElement("div", {
  style: {
    width: 28,
    height: 16,
    borderRadius: 999,
    background: off ? sc.panelMute : sc.accent,
    position: 'relative',
    flexShrink: 0,
    marginTop: 2
  }
}, React.createElement("div", {
  style: {
    position: 'absolute',
    width: 12,
    height: 12,
    background: '#fff',
    borderRadius: 999,
    top: 2,
    left: off ? 2 : 14
  }
})), React.createElement("div", {
  style: {
    flex: 1,
    minWidth: 0
  }
}, React.createElement("div", {
  style: {
    fontSize: 11.5,
    color: sc.text
  }
}, React.createElement("span", {
  style: {
    fontFamily: sc.mono,
    color: sc.textMute
  }
}, "every"), ' ', React.createElement("span", {
  style: {
    fontWeight: 500
  }
}, every), ' ', React.createElement("span", {
  style: {
    fontFamily: sc.mono,
    color: sc.textMute
  }
}, "\u2192"), ' ', React.createElement("span", {
  style: {
    fontWeight: 500
  }
}, then)), React.createElement("div", {
  style: {
    fontSize: 10.5,
    color: sc.textMute,
    marginTop: 2
  }
}, detail)));
const Legend = ({
  swatch,
  border,
  label,
  detail
}) => React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 8
  }
}, React.createElement("div", {
  style: {
    width: 14,
    height: 14,
    background: swatch,
    border: border ? `1px solid ${sc.border}` : 'none',
    borderRadius: 2
  }
}), React.createElement("div", null, React.createElement("div", {
  style: {
    fontSize: 11,
    fontWeight: 500
  }
}, label), React.createElement("div", {
  style: {
    fontSize: 10,
    color: sc.textMute,
    fontFamily: sc.mono
  }
}, detail)));
Object.assign(window, {
  ScrCompFreeBinding,
  ScrCompEditorialLibrary,
  ScrCompRhythm
});
})();

/* === variants/scr-composition-c.jsx === */
(function(){
const ScrCompOverride = () => {
  const products = [{
    name: 'Bergamot & Sage',
    sku: '166070',
    hue: 110
  }, {
    name: 'Wild Juniper',
    sku: '166080',
    hue: 130
  }, {
    name: 'Cedar Mist',
    sku: '166090',
    hue: 90,
    selected: true
  }, {
    name: 'Oyster Fresh',
    sku: '166059',
    hue: 200
  }, {
    name: 'Green Pepper',
    sku: '166058',
    hue: 140
  }, {
    name: 'Salt Bloom',
    sku: '166101',
    hue: 220
  }];
  return React.createElement("div", {
    style: {
      width: '100%',
      height: '100%',
      background: '#1a1a18',
      fontFamily: sc.font,
      display: 'flex',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      width: 52,
      background: '#0f0f0e',
      borderRight: '1px solid #25251f',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 6,
      padding: '14px 0'
    }
  }, React.createElement(Logo, {
    size: 24
  }), [React.createElement(Icons.pages, {
    size: 16
  }), React.createElement(Icons.grid, {
    size: 16
  }), React.createElement(Icons.layout, {
    size: 16
  }), React.createElement(Icons.image, {
    size: 16
  })].map((ic, i) => React.createElement("button", {
    key: i,
    style: {
      all: 'unset',
      width: 32,
      height: 32,
      borderRadius: 7,
      color: i === 0 ? '#d8f24a' : '#7a786e',
      display: 'grid',
      placeItems: 'center',
      background: i === 0 ? 'rgba(216,242,74,0.1)' : 'transparent'
    }
  }, ic))), React.createElement("div", {
    style: {
      width: 240,
      background: '#16161410',
      borderRight: '1px solid #25251f',
      padding: '14px 12px',
      overflow: 'auto'
    }
  }, React.createElement("div", {
    style: {
      fontSize: 10,
      fontFamily: sc.mono,
      color: '#7a786e',
      textTransform: 'uppercase',
      letterSpacing: '0.08em',
      marginBottom: 10,
      paddingLeft: 4
    }
  }, "Pages"), [{
    n: 1,
    t: 'Cover'
  }, {
    n: 2,
    t: 'Spring \u201926 hero'
  }, {
    n: 3,
    t: 'Hands intro'
  }, {
    n: 4,
    t: 'Hands · spread 1',
    active: true
  }, {
    n: 5,
    t: 'Hands · spread 2'
  }, {
    n: 6,
    t: 'Body intro'
  }].map(p => React.createElement("div", {
    key: p.n,
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '7px 8px',
      background: p.active ? 'rgba(216,242,74,0.07)' : 'transparent',
      borderRadius: 5,
      marginBottom: 2
    }
  }, React.createElement("span", {
    style: {
      fontSize: 10.5,
      fontFamily: sc.mono,
      color: p.active ? '#d8f24a' : '#5a5852',
      width: 18
    }
  }, p.n.toString().padStart(2, '0')), React.createElement("div", {
    style: {
      width: 18,
      height: 24,
      background: p.active ? '#EDE2D2' : '#2a2a26',
      borderRadius: 1
    }
  }), React.createElement("span", {
    style: {
      fontSize: 11.5,
      color: p.active ? '#f0eee9' : '#a8a59c',
      flex: 1
    }
  }, p.t)))), React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
      padding: 24
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      gap: 12,
      boxShadow: '0 20px 60px rgba(0,0,0,0.5)'
    }
  }, [0, 1].map(page => React.createElement("div", {
    key: page,
    style: {
      width: 320,
      aspectRatio: '210 / 297',
      background: '#EDE2D2',
      padding: '24px 22px',
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      gap: 10
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      fontFamily: sc.mono,
      fontSize: 8,
      color: '#a8946b',
      letterSpacing: '0.1em'
    }
  }, React.createElement("span", null, "COJA \xB7 HANDS"), React.createElement("span", null, "\u2014 0", page + 4, " \u2014")), React.createElement("div", {
    style: {
      flex: 1,
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: 12
    }
  }, products.slice(page * 3, page * 3 + 3).map((p, i) => {
    const isSel = p.selected;
    return React.createElement("div", {
      key: p.sku,
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
        gridColumn: page === 0 && i === 0 ? 'span 2' : 'span 1',
        position: 'relative',
        outline: isSel ? `2px solid #d8f24a` : 'none',
        outlineOffset: 4
      }
    }, React.createElement("div", {
      style: {
        flex: 1,
        aspectRatio: page === 0 && i === 0 ? '2 / 1' : 'auto',
        background: `oklch(0.88 0.03 ${p.hue})`,
        position: 'relative',
        overflow: 'hidden'
      }
    }, React.createElement("div", {
      style: {
        position: 'absolute',
        inset: '22% 28%',
        background: `oklch(0.6 0.06 ${p.hue})`
      }
    })), React.createElement("div", {
      style: {
        fontFamily: '"PT Serif", serif',
        fontStyle: 'italic',
        fontSize: page === 0 && i === 0 ? 14 : 11,
        color: '#B66D4A'
      }
    }, p.name), React.createElement("div", {
      style: {
        fontFamily: sc.mono,
        fontSize: 7,
        color: '#8a7a5a',
        letterSpacing: '0.04em'
      }
    }, "250ML \xB7 ", p.sku), page === 0 && i === 0 && React.createElement("div", {
      style: {
        position: 'absolute',
        top: -7,
        left: -7,
        fontSize: 8,
        fontFamily: sc.mono,
        padding: '2px 5px',
        background: sc.accent,
        color: '#fff',
        borderRadius: 3,
        letterSpacing: '0.05em'
      }
    }, "RULE \xB7 2\xD71"));
  }))))), React.createElement("div", {
    style: {
      position: 'absolute',
      top: 50,
      right: 60,
      width: 320,
      background: '#222220',
      borderRadius: 10,
      border: '1px solid #3a3a36',
      boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      padding: '12px 14px',
      borderBottom: '1px solid #2e2e2a'
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8
    }
  }, React.createElement(Icons.settings, {
    size: 13,
    style: {
      color: '#d8f24a'
    }
  }), React.createElement("div", {
    style: {
      fontSize: 12.5,
      fontWeight: 600,
      color: '#f0eee9'
    }
  }, "Override \xB7 Cedar Mist"), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      color: '#7a786e'
    }
  }, React.createElement(Icons.close, {
    size: 11
  }))), React.createElement("div", {
    style: {
      fontSize: 10.5,
      fontFamily: sc.mono,
      color: '#7a786e',
      marginTop: 4
    }
  }, "166090 \xB7 Hands \xB7 default M \xB7 standard")), React.createElement(OverrideRow, {
    label: "Size"
  }, React.createElement(Segment, {
    options: ['S', 'M', 'L', 'XL', 'Spread'],
    value: "L",
    hint: "Default M"
  })), React.createElement(OverrideRow, {
    label: "Depth"
  }, React.createElement(Segment, {
    options: ['Image', 'Image + title', 'Standard', 'Full spec', 'Editorial'],
    value: "Full spec",
    hint: "Default Standard",
    compact: true
  })), React.createElement(OverrideRow, {
    label: "Layout"
  }, React.createElement(Segment, {
    options: ['Default', 'Hero', 'Spec sheet', 'Editorial'],
    value: "Default"
  })), React.createElement("div", {
    style: {
      padding: '10px 14px',
      borderTop: '1px solid #2e2e2a'
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 6
    }
  }, React.createElement("span", {
    style: {
      fontSize: 10.5,
      fontFamily: sc.mono,
      color: '#7a786e',
      textTransform: 'uppercase',
      letterSpacing: '0.08em'
    }
  }, "Notes"), React.createElement("span", {
    style: {
      fontSize: 10,
      fontFamily: sc.mono,
      color: '#d8f24a'
    }
  }, "2 changes from default")), React.createElement("div", {
    style: {
      fontSize: 11,
      color: '#a8a59c',
      lineHeight: 1.45
    }
  }, "This override sticks to ", React.createElement("span", {
    style: {
      color: '#f0eee9'
    }
  }, "this catalog only"), ". Cedar Mist in next catalog reverts to template defaults.")), React.createElement("div", {
    style: {
      padding: '10px 14px',
      borderTop: '1px solid #2e2e2a',
      display: 'flex',
      alignItems: 'center',
      gap: 8
    }
  }, React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      fontSize: 11,
      color: '#7a786e'
    }
  }, "Reset to default"), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      fontSize: 11,
      color: '#d8f24a'
    }
  }, "Apply to all overrides \u2192"))), React.createElement("div", {
    style: {
      position: 'absolute',
      bottom: 20,
      left: 24,
      right: 24,
      padding: '12px 16px',
      background: 'rgba(255,255,255,0.04)',
      borderRadius: 8,
      border: '1px solid #25251f',
      display: 'flex',
      alignItems: 'center',
      gap: 14
    }
  }, React.createElement(Icons.sparkle, {
    size: 16,
    style: {
      color: '#d8f24a'
    }
  }), React.createElement("div", {
    style: {
      fontSize: 12,
      color: '#a8a59c',
      lineHeight: 1.5,
      flex: 1
    }
  }, React.createElement("span", {
    style: {
      color: '#f0eee9',
      fontWeight: 500
    }
  }, "The template proposes a rhythm; you can break it."), " Click any product to override size, depth, or layout \u2014 without leaving the rhythm engine for the others."))));
};
const OverrideRow = ({
  label,
  children
}) => React.createElement("div", {
  style: {
    padding: '12px 14px',
    borderTop: '1px solid #2e2e2a'
  }
}, React.createElement("div", {
  style: {
    fontSize: 10.5,
    fontFamily: sc.mono,
    color: '#7a786e',
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
    marginBottom: 6
  }
}, label), children);
const Segment = ({
  options,
  value,
  hint,
  compact
}) => React.createElement(React.Fragment, null, React.createElement("div", {
  style: {
    display: 'flex',
    gap: 4,
    background: '#1a1a18',
    borderRadius: 6,
    padding: 3
  }
}, options.map(o => React.createElement("button", {
  key: o,
  style: {
    all: 'unset',
    cursor: 'pointer',
    flex: 1,
    padding: compact ? '5px 4px' : '5px 0',
    textAlign: 'center',
    fontSize: compact ? 10.5 : 11,
    fontFamily: sc.mono,
    color: o === value ? '#1a1a18' : '#a8a59c',
    background: o === value ? '#d8f24a' : 'transparent',
    borderRadius: 4
  }
}, o))), hint && React.createElement("div", {
  style: {
    fontSize: 10,
    color: '#5a5852',
    fontFamily: sc.mono,
    marginTop: 5
  }
}, hint));
const ScrCompDensity = () => {
  const variants = [{
    id: 'list',
    label: 'Image grid',
    sub: 'Just product visuals',
    pages: '2 pages',
    desc: 'Shop-style. Title underneath the image. Suitable for retailers, wholesalers who already know the SKUs.',
    perRow: 4,
    perPage: 12
  }, {
    id: 'std',
    label: 'Image + title',
    sub: 'Add scent + size',
    pages: '3 pages',
    desc: 'Light catalog. Image, name, one line of meta. The most common default.',
    perRow: 3,
    perPage: 6,
    withMeta: true
  }, {
    id: 'full',
    label: 'Full spec',
    sub: 'Description, ingredients',
    pages: '5 pages',
    desc: 'Detailed catalog. Two products per page with description, ingredients, origin. Used for premium and B2B handouts.',
    perRow: 2,
    perPage: 2,
    withMeta: true,
    withCopy: true
  }, {
    id: 'edit',
    label: 'Editorial',
    sub: 'One per spread + story',
    pages: '12 pages',
    desc: 'Brand-led catalog. One product per spread with lifestyle photography and a paragraph of story. Lookbook territory.',
    perRow: 1,
    perPage: 1,
    withMeta: true,
    withCopy: true,
    withHero: true
  }];
  return React.createElement("div", {
    style: {
      width: '100%',
      height: '100%',
      background: '#f7f3e8',
      fontFamily: sc.font,
      padding: '28px 36px',
      boxSizing: 'border-box',
      overflow: 'auto'
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'baseline',
      gap: 14,
      marginBottom: 20
    }
  }, React.createElement("div", {
    style: {
      fontSize: 11,
      fontFamily: sc.mono,
      color: sc.textMute,
      textTransform: 'uppercase',
      letterSpacing: '0.1em',
      padding: '3px 8px',
      background: '#fff',
      border: `1px solid ${sc.border}`,
      borderRadius: 4
    }
  }, "Depth spectrum"), React.createElement("div", {
    style: {
      fontSize: 22,
      fontWeight: 600,
      letterSpacing: '-0.015em'
    }
  }, "Same 10 products, four catalogs"), React.createElement("span", {
    style: {
      flex: 1
    }
  }), React.createElement("div", {
    style: {
      fontSize: 12,
      color: sc.textMute,
      maxWidth: 380,
      lineHeight: 1.45
    }
  }, "One product database. The depth slider decides how much of it appears in each catalog \u2014 from skimmable list to editorial story.")), React.createElement("div", {
    style: {
      background: '#fff',
      borderRadius: 10,
      border: `1px solid ${sc.border}`,
      padding: '14px 18px',
      marginBottom: 18,
      display: 'flex',
      alignItems: 'center',
      gap: 18
    }
  }, React.createElement("div", {
    style: {
      fontSize: 11,
      fontFamily: sc.mono,
      color: sc.textMute,
      textTransform: 'uppercase',
      letterSpacing: '0.08em'
    }
  }, "Depth"), React.createElement("div", {
    style: {
      flex: 1,
      position: 'relative',
      height: 22
    }
  }, React.createElement("div", {
    style: {
      position: 'absolute',
      left: 0,
      right: 0,
      top: 10,
      height: 2,
      background: sc.borderSoft,
      borderRadius: 999
    }
  }), variants.map((v, i) => {
    const left = i / (variants.length - 1) * 100;
    return React.createElement("div", {
      key: v.id,
      style: {
        position: 'absolute',
        left: `${left}%`,
        top: 0,
        transform: 'translateX(-50%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 4
      }
    }, React.createElement("div", {
      style: {
        width: 12,
        height: 12,
        borderRadius: 999,
        background: sc.text,
        border: '3px solid #fff',
        boxShadow: `0 0 0 1px ${sc.text}`
      }
    }), React.createElement("div", {
      style: {
        fontSize: 9.5,
        fontFamily: sc.mono,
        color: sc.textMute,
        textTransform: 'uppercase',
        letterSpacing: '0.05em',
        whiteSpace: 'nowrap'
      }
    }, v.label.split(' ')[0]));
  })), React.createElement("div", {
    style: {
      fontSize: 11.5,
      color: sc.textMute,
      fontFamily: sc.mono
    }
  }, "Same content \xB7 same template (Atelier) \xB7 only depth changes")), React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(4, 1fr)',
      gap: 16
    }
  }, variants.map(v => React.createElement("div", {
    key: v.id,
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 10
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'baseline',
      gap: 8
    }
  }, React.createElement("div", {
    style: {
      fontSize: 13.5,
      fontWeight: 600,
      letterSpacing: '-0.01em'
    }
  }, v.label), React.createElement("div", {
    style: {
      fontSize: 10.5,
      fontFamily: sc.mono,
      color: sc.textDim,
      textTransform: 'uppercase',
      letterSpacing: '0.05em'
    }
  }, v.pages)), React.createElement("div", {
    style: {
      fontSize: 11,
      color: sc.textMute,
      lineHeight: 1.45,
      minHeight: 44
    }
  }, v.desc), React.createElement(MiniCatalog, {
    variant: v
  }), React.createElement("div", {
    style: {
      fontSize: 10.5,
      color: sc.textMute,
      fontFamily: sc.mono,
      display: 'flex',
      justifyContent: 'space-between'
    }
  }, React.createElement("span", null, v.perRow, " per row \xB7 ", v.perPage, " per spread"), React.createElement("span", {
    style: {
      color: sc.accent
    }
  }, "Live preview"))))), React.createElement("div", {
    style: {
      marginTop: 24,
      padding: '14px 16px',
      background: '#fff',
      borderRadius: 9,
      border: `1px dashed ${sc.border}`,
      display: 'flex',
      alignItems: 'flex-start',
      gap: 12
    }
  }, React.createElement(Icons.sparkle, {
    size: 16,
    style: {
      color: sc.accent,
      marginTop: 2
    }
  }), React.createElement("div", {
    style: {
      fontSize: 12,
      color: sc.textMute,
      lineHeight: 1.5,
      flex: 1
    }
  }, React.createElement("span", {
    style: {
      color: sc.text,
      fontWeight: 500
    }
  }, "Depth is a global setting per catalog"), " \u2014 but the rhythm engine can locally upgrade a few hero products, and per-product overrides handle the last 5%. Mix and match.")));
};
const MiniCatalog = ({
  variant: v
}) => {
  const products = [{
    name: 'Bergamot & Sage',
    hue: 110,
    meta: 'BERGAMOT'
  }, {
    name: 'Wild Juniper',
    hue: 130,
    meta: 'JUNIPER'
  }, {
    name: 'Cedar Mist',
    hue: 90,
    meta: 'CEDAR'
  }, {
    name: 'Oyster Fresh',
    hue: 200,
    meta: 'OYSTER'
  }, {
    name: 'Green Pepper',
    hue: 140,
    meta: 'PEPPER'
  }, {
    name: 'Salt Bloom',
    hue: 220,
    meta: 'SALT'
  }, {
    name: 'Smoke & Ember',
    hue: 30,
    meta: 'EMBER'
  }, {
    name: 'Linen Quiet',
    hue: 60,
    meta: 'LINEN'
  }, {
    name: 'Iron Wood',
    hue: 50,
    meta: 'WOOD'
  }, {
    name: 'Field Mint',
    hue: 150,
    meta: 'MINT'
  }];
  const Hands = ({
    list
  }) => React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: `repeat(${v.perRow}, 1fr)`,
      gap: 4,
      flex: 1
    }
  }, list.map((p, i) => React.createElement("div", {
    key: i,
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 2,
      minHeight: 0
    }
  }, React.createElement("div", {
    style: {
      flex: 1,
      background: `oklch(0.88 0.03 ${p.hue})`,
      position: 'relative',
      overflow: 'hidden',
      minHeight: 16
    }
  }, React.createElement("div", {
    style: {
      position: 'absolute',
      inset: '22% 28%',
      background: `oklch(0.6 0.06 ${p.hue})`
    }
  })), v.id !== 'list' ? null : React.createElement("div", {
    style: {
      fontFamily: sc.mono,
      fontSize: 4,
      color: '#3a2a18',
      letterSpacing: '0.02em',
      marginTop: 1,
      textAlign: 'center'
    }
  }, p.name.toUpperCase()))));
  const Cards = ({
    list
  }) => React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: `repeat(${v.perRow}, 1fr)`,
      gap: 8,
      flex: 1
    }
  }, list.map((p, i) => React.createElement("div", {
    key: i,
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 3
    }
  }, React.createElement("div", {
    style: {
      aspectRatio: '1 / 1',
      background: `oklch(0.88 0.03 ${p.hue})`,
      position: 'relative',
      overflow: 'hidden'
    }
  }, React.createElement("div", {
    style: {
      position: 'absolute',
      inset: '22% 28%',
      background: `oklch(0.6 0.06 ${p.hue})`
    }
  })), React.createElement("div", {
    style: {
      fontFamily: '"PT Serif", serif',
      fontStyle: 'italic',
      fontSize: 6.5,
      color: '#B66D4A',
      lineHeight: 1.1
    }
  }, p.name), v.withMeta && React.createElement("div", {
    style: {
      fontFamily: sc.mono,
      fontSize: 4.5,
      color: '#8a7a5a',
      letterSpacing: '0.04em'
    }
  }, "250ML \xB7 ", p.meta))));
  const FullSpec = ({
    list
  }) => React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: 8,
      flex: 1
    }
  }, list.map((p, i) => React.createElement("div", {
    key: i,
    style: {
      display: 'flex',
      gap: 5
    }
  }, React.createElement("div", {
    style: {
      width: 32,
      aspectRatio: '1 / 1.2',
      background: `oklch(0.88 0.03 ${p.hue})`,
      position: 'relative',
      overflow: 'hidden',
      flexShrink: 0
    }
  }, React.createElement("div", {
    style: {
      position: 'absolute',
      inset: '22% 26%',
      background: `oklch(0.6 0.06 ${p.hue})`
    }
  })), React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0,
      display: 'flex',
      flexDirection: 'column',
      gap: 2
    }
  }, React.createElement("div", {
    style: {
      fontFamily: '"PT Serif", serif',
      fontStyle: 'italic',
      fontSize: 7,
      color: '#B66D4A',
      lineHeight: 1.1
    }
  }, p.name), React.createElement("div", {
    style: {
      fontFamily: sc.mono,
      fontSize: 4,
      color: '#8a7a5a',
      letterSpacing: '0.04em'
    }
  }, "250ML \xB7 ", p.meta), React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 0.5,
      marginTop: 1
    }
  }, [0, 1, 2, 3].map(j => React.createElement("div", {
    key: j,
    style: {
      height: 0.7,
      background: '#c4b89e',
      width: `${[90, 85, 92, 60][j]}%`
    }
  })))))));
  const Editorial = ({
    list
  }) => {
    const p = list[0];
    if (!p) return React.createElement("div", {
      style: {
        flex: 1,
        background: '#ece6d8'
      }
    });
    return React.createElement("div", {
      style: {
        display: 'flex',
        flex: 1,
        gap: 8
      }
    }, React.createElement("div", {
      style: {
        flex: 1,
        background: `oklch(0.88 0.03 ${p.hue})`,
        position: 'relative',
        overflow: 'hidden'
      }
    }, React.createElement("div", {
      style: {
        position: 'absolute',
        inset: '15% 22%',
        background: `oklch(0.55 0.07 ${p.hue})`
      }
    })), React.createElement("div", {
      style: {
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
        justifyContent: 'center'
      }
    }, React.createElement("div", {
      style: {
        fontFamily: sc.mono,
        fontSize: 4,
        color: '#a8946b',
        letterSpacing: '0.1em'
      }
    }, "N\xBA 03"), React.createElement("div", {
      style: {
        fontFamily: '"PT Serif", serif',
        fontStyle: 'italic',
        fontSize: 11,
        color: '#B66D4A',
        lineHeight: 1,
        letterSpacing: '-0.01em'
      }
    }, p.name), React.createElement("div", {
      style: {
        width: 12,
        height: 0.5,
        background: '#a8946b'
      }
    }), React.createElement("div", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 0.8,
        marginTop: 1
      }
    }, [95, 88, 92, 80, 70, 84].map((w, j) => React.createElement("div", {
      key: j,
      style: {
        height: 0.6,
        background: '#c4b89e',
        width: `${w}%`
      }
    })))));
  };
  let Body;
  if (v.id === 'list') Body = Hands;else if (v.id === 'std') Body = Cards;else if (v.id === 'full') Body = FullSpec;else Body = Editorial;
  const isEditorial = v.id === 'edit';
  const slice1 = isEditorial ? products.slice(0, 1) : products.slice(0, v.perPage);
  const slice2 = isEditorial ? products.slice(1, 2) : products.slice(v.perPage, v.perPage * 2);
  if (isEditorial) {
    return React.createElement("div", {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 10
      }
    }, [slice1, slice2].map((slice, idx) => React.createElement("div", {
      key: idx,
      style: {
        display: 'flex',
        gap: 5,
        background: '#ece6d8',
        padding: 5
      }
    }, React.createElement("div", {
      style: {
        flex: 2,
        aspectRatio: '420 / 297',
        background: '#EDE2D2',
        padding: '8px 9px',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
        boxShadow: '0 1px 2px rgba(0,0,0,0.06)'
      }
    }, React.createElement("div", {
      style: {
        display: 'flex',
        justifyContent: 'space-between',
        fontFamily: sc.mono,
        fontSize: 4,
        color: '#a8946b',
        letterSpacing: '0.1em'
      }
    }, React.createElement("span", null, "COJA"), React.createElement("span", null, "\u2014 ", (idx * 2 + 1).toString().padStart(2, '0'), " / ", (idx * 2 + 2).toString().padStart(2, '0'), " \u2014")), React.createElement(Editorial, {
      list: slice
    })))));
  }
  return React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 10
    }
  }, [slice1, slice2].map((slice, idx) => React.createElement("div", {
    key: idx,
    style: {
      display: 'flex',
      gap: 5,
      background: '#ece6d8',
      padding: 5
    }
  }, [0, 1].map(page => {
    const half = Math.ceil(v.perPage / 2);
    const pageSlice = slice.slice(page * half, page * half + half);
    return React.createElement("div", {
      key: page,
      style: {
        flex: 1,
        aspectRatio: '210 / 297',
        background: '#EDE2D2',
        padding: '8px 7px',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
        boxShadow: '0 1px 2px rgba(0,0,0,0.06)'
      }
    }, React.createElement("div", {
      style: {
        display: 'flex',
        justifyContent: 'space-between',
        fontFamily: sc.mono,
        fontSize: 4,
        color: '#a8946b',
        letterSpacing: '0.1em'
      }
    }, React.createElement("span", null, "COJA"), React.createElement("span", null, "\u2014 ", (idx * 2 + page + 1).toString().padStart(2, '0'), " \u2014")), pageSlice.length > 0 && React.createElement(Body, {
      list: pageSlice
    }));
  }))));
};
Object.assign(window, {
  ScrCompOverride,
  ScrCompDensity
});
})();

/* === variants/scr-reconcile.jsx === */
(function(){
const rcLT = {
  bg: '#f1ede4',
  panel: '#ffffff',
  panelMute: '#f7f4ed',
  panelDeep: '#ecead9',
  border: '#e0dcd0',
  borderSoft: '#ece8db',
  divider: '#e8e3d4',
  text: '#1a1a18',
  textMute: '#6b6960',
  textDim: '#9c9a8e',
  textFaint: '#bab8a8',
  accent: '#7c5cff',
  accentSoft: '#efebff',
  accentDeep: '#5a3fff',
  paper: '#fbf8f0',
  ok: '#3a8a4a',
  warn: '#c8941f',
  font: '"Geist", -apple-system, system-ui, sans-serif',
  mono: '"Geist Mono", ui-monospace, monospace',
  serif: '"PT Serif", Georgia, serif'
};
const rcDK = {
  bg: '#0f0e12',
  panel: '#17161c',
  panelMute: '#1d1c24',
  panelDeep: '#131218',
  border: '#28262f',
  borderSoft: '#22212a',
  divider: '#26242d',
  text: '#ededec',
  textMute: '#9c9aa2',
  textDim: '#6b6970',
  textFaint: '#48464d',
  accent: '#a18bff',
  accentSoft: '#1f1c2e',
  accentDeep: '#7c5cff',
  paper: '#1a1922',
  ok: '#5fb675',
  warn: '#e0b04a',
  font: '"Geist", -apple-system, system-ui, sans-serif',
  mono: '"Geist Mono", ui-monospace, monospace',
  serif: '"PT Serif", Georgia, serif'
};
const RC_PRODUCTS = [{
  id: 'p1',
  name: 'Cedar Mist',
  cat: 'Hands',
  price: 24,
  hue: 30,
  swatch: '#c9a380'
}, {
  id: 'p2',
  name: 'Lavender Salt',
  cat: 'Body',
  price: 32,
  hue: 280,
  swatch: '#b6a8c4'
}, {
  id: 'p3',
  name: 'Sage No. 3',
  cat: 'Hands',
  price: 28,
  hue: 130,
  swatch: '#aab59b'
}, {
  id: 'p4',
  name: 'Oat Milk Bar',
  cat: 'Body',
  price: 14,
  hue: 60,
  swatch: '#d8caa6'
}, {
  id: 'p5',
  name: 'Wild Iris',
  cat: 'Hair',
  price: 36,
  hue: 260,
  swatch: '#a89bc1'
}, {
  id: 'p6',
  name: 'Tobacco Vetiver',
  cat: 'Hands',
  price: 26,
  hue: 40,
  swatch: '#a88b6e'
}];
const RC_PAGES = [{
  id: 'pg1',
  type: 'Cover',
  thumb: 'cover'
}, {
  id: 'pg2',
  type: 'Letter',
  thumb: 'letter'
}, {
  id: 'pg3',
  type: 'Cat. intro',
  thumb: 'cat'
}, {
  id: 'pg4',
  type: 'Products',
  thumb: 'grid',
  active: true
}, {
  id: 'pg5',
  type: 'Products',
  thumb: 'grid'
}, {
  id: 'pg6',
  type: 'Editorial',
  thumb: 'ed'
}, {
  id: 'pg7',
  type: 'Products',
  thumb: 'grid'
}, {
  id: 'pg8',
  type: 'Index',
  thumb: 'index'
}];
const RcIcon = ({
  d,
  size = 14,
  t = rcLT,
  c
}) => React.createElement("svg", {
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: c || t.textMute,
  strokeWidth: "1.6",
  strokeLinecap: "round",
  strokeLinejoin: "round"
}, d);
const Caps = ({
  children,
  t,
  color,
  style
}) => React.createElement("div", {
  style: {
    fontSize: 9.5,
    fontFamily: t.mono,
    color: color || t.textDim,
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
    fontWeight: 500,
    ...style
  }
}, children);
const Pill = ({
  children,
  t,
  tone = 'mute',
  style
}) => {
  const tones = {
    mute: {
      bg: t.panelMute,
      fg: t.textMute,
      border: t.borderSoft
    },
    accent: {
      bg: t.accentSoft,
      fg: t.accent,
      border: t.accentSoft
    },
    ink: {
      bg: t.text,
      fg: t.panel,
      border: t.text
    },
    ok: {
      bg: t === rcDK ? '#1a2a1c' : '#eaf5ec',
      fg: t.ok,
      border: 'transparent'
    }
  }[tone];
  return React.createElement("span", {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      fontSize: 10,
      fontFamily: t.mono,
      padding: '2px 6px',
      borderRadius: 4,
      background: tones.bg,
      color: tones.fg,
      border: `1px solid ${tones.border}`,
      ...style
    }
  }, children);
};
const RcTopBar = ({
  t
}) => React.createElement("div", {
  style: {
    height: 48,
    flexShrink: 0,
    background: t.panel,
    borderBottom: `1px solid ${t.border}`,
    display: 'flex',
    alignItems: 'center',
    padding: '0 14px',
    gap: 14,
    fontFamily: t.font,
    color: t.text
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    paddingRight: 14,
    borderRight: `1px solid ${t.borderSoft}`,
    height: 26
  }
}, React.createElement("div", {
  style: {
    width: 18,
    height: 18,
    background: t.text,
    borderRadius: 4,
    position: 'relative'
  }
}, React.createElement("div", {
  style: {
    position: 'absolute',
    inset: 4,
    background: t.accent,
    borderRadius: 1
  }
})), React.createElement("div", {
  style: {
    fontSize: 13,
    fontWeight: 600,
    letterSpacing: '-0.01em'
  }
}, "Produlog")), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 12.5,
    color: t.textMute
  }
}, React.createElement("span", {
  style: {
    display: 'inline-block',
    width: 14,
    height: 14,
    borderRadius: 3,
    background: '#c4815a'
  }
}), "Atelier Studio", React.createElement(RcIcon, {
  t: t,
  size: 11,
  d: React.createElement("polyline", {
    points: "6 9 12 15 18 9"
  })
})), React.createElement("div", {
  style: {
    flex: 1,
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10
  }
}, React.createElement("div", {
  style: {
    fontSize: 13,
    fontWeight: 500
  }
}, "COJA \xB7 Spring '26 Catalog"), React.createElement(Pill, {
  t: t,
  tone: "ok"
}, React.createElement("span", {
  style: {
    width: 5,
    height: 5,
    borderRadius: 999,
    background: t.ok
  }
}), " Saved")), React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 8
  }
}, React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 12,
    color: t.textMute,
    padding: '6px 10px'
  }
}, "Share"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 12,
    color: t.text,
    padding: '6px 10px',
    border: `1px solid ${t.border}`,
    borderRadius: 6
  }
}, "Preview"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 12,
    color: '#fff',
    background: t.accent,
    padding: '6px 12px',
    borderRadius: 6,
    fontWeight: 500
  }
}, "Export PDF")));
const TabIcon = ({
  kind,
  t,
  active
}) => {
  const c = active ? t.accent : t.textMute;
  const d = {
    pages: React.createElement(React.Fragment, null, React.createElement("rect", {
      x: "5",
      y: "3",
      width: "11",
      height: "14",
      rx: "1"
    }), React.createElement("path", {
      d: "M9 7h4M9 11h4M9 15h2"
    })),
    design: React.createElement(React.Fragment, null, React.createElement("circle", {
      cx: "12",
      cy: "12",
      r: "4"
    }), React.createElement("path", {
      d: "M12 2v3M12 19v3M2 12h3M19 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"
    })),
    brand: React.createElement(React.Fragment, null, React.createElement("circle", {
      cx: "12",
      cy: "12",
      r: "9"
    }), React.createElement("circle", {
      cx: "12",
      cy: "12",
      r: "4",
      fill: c
    })),
    content: React.createElement(React.Fragment, null, React.createElement("rect", {
      x: "3",
      y: "4",
      width: "18",
      height: "4",
      rx: "1"
    }), React.createElement("rect", {
      x: "3",
      y: "11",
      width: "11",
      height: "3",
      rx: "1"
    }), React.createElement("rect", {
      x: "3",
      y: "17",
      width: "14",
      height: "3",
      rx: "1"
    })),
    layout: React.createElement(React.Fragment, null, React.createElement("rect", {
      x: "3",
      y: "3",
      width: "8",
      height: "8"
    }), React.createElement("rect", {
      x: "13",
      y: "3",
      width: "8",
      height: "4"
    }), React.createElement("rect", {
      x: "13",
      y: "9",
      width: "8",
      height: "12"
    }), React.createElement("rect", {
      x: "3",
      y: "13",
      width: "8",
      height: "8"
    })),
    assets: React.createElement(React.Fragment, null, React.createElement("rect", {
      x: "3",
      y: "3",
      width: "18",
      height: "18",
      rx: "1"
    }), React.createElement("circle", {
      cx: "9",
      cy: "9",
      r: "2"
    }), React.createElement("path", {
      d: "m21 15-5-5L5 21"
    }))
  }[kind];
  return React.createElement("svg", {
    width: "17",
    height: "17",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: c,
    strokeWidth: "1.6",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }, d);
};
const RcTabRail = ({
  active,
  t
}) => {
  const tabs = [{
    id: 'pages',
    label: 'Pages'
  }, {
    id: 'content',
    label: 'Content'
  }, {
    id: 'design',
    label: 'Design'
  }, {
    id: 'brand',
    label: 'Brand'
  }, {
    id: 'layout',
    label: 'Layout'
  }, {
    id: 'assets',
    label: 'Assets'
  }];
  return React.createElement("div", {
    style: {
      width: 52,
      flexShrink: 0,
      background: t.panelDeep,
      borderRight: `1px solid ${t.border}`,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'stretch',
      paddingTop: 6
    }
  }, tabs.map(tab => React.createElement("div", {
    key: tab.id,
    style: {
      padding: '10px 0',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 4,
      position: 'relative',
      cursor: 'pointer',
      background: active === tab.id ? t.panel : 'transparent'
    }
  }, active === tab.id && React.createElement("div", {
    style: {
      position: 'absolute',
      left: 0,
      top: 6,
      bottom: 6,
      width: 2,
      background: t.accent,
      borderRadius: '0 2px 2px 0'
    }
  }), React.createElement(TabIcon, {
    kind: tab.id,
    t: t,
    active: active === tab.id
  }), React.createElement("div", {
    style: {
      fontSize: 9.5,
      fontFamily: t.mono,
      color: active === tab.id ? t.text : t.textDim,
      letterSpacing: '0.02em'
    }
  }, tab.label))));
};
const SbSection = ({
  title,
  hint,
  action,
  children,
  t,
  bare,
  style
}) => React.createElement("div", {
  style: {
    borderBottom: bare ? 'none' : `1px solid ${t.borderSoft}`,
    ...style
  }
}, title && React.createElement("div", {
  style: {
    padding: '14px 16px 8px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between'
  }
}, React.createElement("div", null, React.createElement(Caps, {
  t: t,
  color: t.textMute
}, title), hint && React.createElement("div", {
  style: {
    fontSize: 10.5,
    color: t.textDim,
    marginTop: 2
  }
}, hint)), action), React.createElement("div", {
  style: {
    padding: '0 12px 14px'
  }
}, children));
const SbRow = ({
  children,
  active,
  t,
  onClick,
  style
}) => React.createElement("div", {
  onClick: onClick,
  style: {
    padding: '8px 10px',
    borderRadius: 6,
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    background: active ? t.panelMute : 'transparent',
    border: active ? `1px solid ${t.borderSoft}` : '1px solid transparent',
    cursor: 'pointer',
    fontSize: 12.5,
    color: t.text,
    ...style
  }
}, children);
const RcPagesPanel = ({
  t
}) => React.createElement(React.Fragment, null, React.createElement(SbSection, {
  t: t,
  title: "Pages",
  hint: "8 pages \xB7 drag to reorder",
  action: React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      width: 22,
      height: 22,
      borderRadius: 5,
      background: t.panelMute,
      color: t.textMute,
      display: 'grid',
      placeItems: 'center',
      fontSize: 14
    }
  }, "+")
}, RC_PAGES.map((p, i) => React.createElement(SbRow, {
  key: p.id,
  active: p.active,
  t: t
}, React.createElement("div", {
  style: {
    fontSize: 10,
    color: t.textDim,
    fontFamily: t.mono,
    width: 16
  }
}, String(i + 1).padStart(2, '0')), React.createElement(PageGlyph, {
  kind: p.thumb,
  t: t
}), React.createElement("div", {
  style: {
    flex: 1,
    fontSize: 12
  }
}, p.type), p.active && React.createElement("div", {
  style: {
    width: 5,
    height: 5,
    borderRadius: 999,
    background: t.accent
  }
})))));
const PageGlyph = ({
  kind,
  t
}) => {
  const w = 22,
    h = 28;
  const grids = {
    cover: React.createElement(React.Fragment, null, React.createElement("rect", {
      width: w,
      height: h,
      fill: t.bg
    }), React.createElement("rect", {
      x: "3",
      y: "14",
      width: "14",
      height: "2",
      fill: t.text
    }), React.createElement("rect", {
      x: "3",
      y: "18",
      width: "9",
      height: "1.5",
      fill: t.textMute
    })),
    letter: React.createElement(React.Fragment, null, React.createElement("rect", {
      width: w,
      height: h,
      fill: t.paper
    }), [7, 11, 15, 19].map(y => React.createElement("rect", {
      key: y,
      x: "3",
      y: y,
      width: "16",
      height: "0.8",
      fill: t.textDim
    }))),
    cat: React.createElement(React.Fragment, null, React.createElement("rect", {
      width: w,
      height: h,
      fill: "#d4c2a8"
    }), React.createElement("rect", {
      x: "3",
      y: "13",
      width: "11",
      height: "3",
      fill: t.text
    })),
    grid: React.createElement(React.Fragment, null, React.createElement("rect", {
      width: w,
      height: h,
      fill: t.paper
    }), [0, 1, 2, 3, 4, 5].map(i => React.createElement("rect", {
      key: i,
      x: 3 + i % 2 * 9,
      y: 3 + Math.floor(i / 2) * 8,
      width: "8",
      height: "7",
      fill: t.borderSoft
    }))),
    ed: React.createElement(React.Fragment, null, React.createElement("rect", {
      width: w,
      height: h,
      fill: t.paper
    }), React.createElement("rect", {
      x: "2",
      y: "2",
      width: "9",
      height: "24",
      fill: "#c8a489"
    }), React.createElement("rect", {
      x: "13",
      y: "6",
      width: "6",
      height: "1",
      fill: t.text
    }), React.createElement("rect", {
      x: "13",
      y: "9",
      width: "6",
      height: "0.6",
      fill: t.textMute
    }), React.createElement("rect", {
      x: "13",
      y: "11",
      width: "5",
      height: "0.6",
      fill: t.textMute
    })),
    index: React.createElement(React.Fragment, null, React.createElement("rect", {
      width: w,
      height: h,
      fill: t.paper
    }), [5, 9, 13, 17, 21].map(y => React.createElement("rect", {
      key: y,
      x: "3",
      y: y,
      width: "16",
      height: "0.6",
      fill: t.textDim
    })))
  };
  return React.createElement("svg", {
    width: w,
    height: h,
    viewBox: `0 0 ${w} ${h}`,
    style: {
      borderRadius: 2,
      border: `1px solid ${t.border}`,
      flexShrink: 0
    }
  }, grids[kind]);
};
const RcContentPanel = ({
  t
}) => React.createElement(React.Fragment, null, React.createElement(SbSection, {
  t: t,
  title: "Products",
  hint: "filter from Database",
  action: React.createElement(Pill, {
    t: t,
    tone: "accent"
  }, "47 / 312")
}, React.createElement("div", {
  style: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2
  }
}, [{
  cat: 'Hands',
  count: 18,
  sel: 18,
  exp: true
}, {
  cat: 'Body',
  count: 24,
  sel: 22
}, {
  cat: 'Hair',
  count: 12,
  sel: 7,
  partial: true
}, {
  cat: 'Home',
  count: 8,
  sel: 0,
  off: true
}].map(c => React.createElement(SbRow, {
  key: c.cat,
  t: t,
  style: {
    padding: '6px 8px'
  }
}, React.createElement(RcIcon, {
  t: t,
  size: 11,
  d: React.createElement("polyline", {
    points: "6 9 12 15 18 9"
  })
}), React.createElement(Checkbox, {
  checked: c.sel === c.count,
  partial: c.partial,
  t: t
}), React.createElement("div", {
  style: {
    flex: 1,
    fontSize: 12,
    color: c.off ? t.textDim : t.text
  }
}, c.cat), React.createElement(Caps, {
  t: t,
  color: c.off ? t.textFaint : t.textDim
}, c.sel, "/", c.count)))), React.createElement("div", {
  style: {
    marginTop: 4,
    paddingLeft: 18,
    display: 'flex',
    flexDirection: 'column',
    gap: 1
  }
}, ['Cedar Mist', 'Sage No. 3', 'Tobacco Vetiver', 'Linden', 'Birch'].map(n => React.createElement(SbRow, {
  key: n,
  t: t,
  style: {
    padding: '4px 8px'
  }
}, React.createElement(Checkbox, {
  checked: true,
  t: t
}), React.createElement("div", {
  style: {
    flex: 1,
    fontSize: 11.5,
    color: t.textMute
  }
}, n))), React.createElement("div", {
  style: {
    paddingLeft: 28,
    fontSize: 10.5,
    color: t.textDim,
    fontFamily: t.mono,
    marginTop: 2
  }
}, "+13 more"))), React.createElement(SbSection, {
  t: t,
  title: "Editorial",
  hint: "optional add-ons",
  action: React.createElement("button", {
    style: addBtn(t)
  }, "+ Add")
}, React.createElement("div", {
  style: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4
  }
}, [{
  kind: 'Brand story',
  title: 'From the founder',
  hue: 30
}, {
  kind: 'Campaign hero',
  title: 'Spring \u201926 · Coastal',
  hue: 200
}, {
  kind: 'Category intro',
  title: 'Hands collection',
  hue: 110
}].map(e => React.createElement(SbRow, {
  key: e.title,
  t: t,
  style: {
    padding: '6px 8px'
  }
}, React.createElement("div", {
  style: {
    width: 22,
    height: 28,
    borderRadius: 2,
    background: `oklch(0.86 0.05 ${e.hue})`,
    flexShrink: 0,
    position: 'relative',
    overflow: 'hidden'
  }
}, React.createElement("div", {
  style: {
    position: 'absolute',
    inset: '20% 28%',
    background: `oklch(0.65 0.07 ${e.hue})`
  }
})), React.createElement("div", {
  style: {
    flex: 1,
    minWidth: 0
  }
}, React.createElement(Caps, {
  t: t
}, e.kind), React.createElement("div", {
  style: {
    fontSize: 11.5,
    color: t.text,
    marginTop: 1,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis'
  }
}, e.title)))))), React.createElement(SbSection, {
  t: t,
  title: "Free elements",
  hint: "textboxes & shapes",
  action: React.createElement("button", {
    style: addBtn(t)
  }, "+ Add")
}, React.createElement("div", {
  style: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4
  }
}, React.createElement(SbRow, {
  t: t,
  style: {
    padding: '6px 8px'
  }
}, React.createElement(RcIcon, {
  t: t,
  size: 12,
  d: React.createElement(React.Fragment, null, React.createElement("rect", {
    x: "4",
    y: "6",
    width: "16",
    height: "12",
    rx: "1"
  }), React.createElement("path", {
    d: "M8 10h8M8 14h5"
  }))
}), React.createElement("div", {
  style: {
    flex: 1,
    fontSize: 11.5
  }
}, "Custom textbox ", React.createElement(Pill, {
  t: t,
  tone: "accent",
  style: {
    marginLeft: 4
  }
}, "bound"))), React.createElement(SbRow, {
  t: t,
  style: {
    padding: '6px 8px'
  }
}, React.createElement(RcIcon, {
  t: t,
  size: 12,
  d: React.createElement("rect", {
    x: "4",
    y: "4",
    width: "16",
    height: "16",
    rx: "1"
  })
}), React.createElement("div", {
  style: {
    flex: 1,
    fontSize: 11.5,
    color: t.textMute
  }
}, "Color block")))));
const addBtn = t => ({
  all: 'unset',
  cursor: 'pointer',
  fontSize: 10.5,
  fontFamily: t.mono,
  color: t.textMute,
  padding: '2px 6px',
  border: `1px solid ${t.borderSoft}`,
  borderRadius: 4,
  background: t.panel
});
const Checkbox = ({
  checked,
  partial,
  t
}) => React.createElement("div", {
  style: {
    width: 13,
    height: 13,
    borderRadius: 3,
    border: `1px solid ${checked || partial ? t.accent : t.border}`,
    background: checked ? t.accent : partial ? t.accentSoft : t.panel,
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0
  }
}, checked && React.createElement("svg", {
  width: "9",
  height: "9",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "#fff",
  strokeWidth: "3.5",
  strokeLinecap: "round",
  strokeLinejoin: "round"
}, React.createElement("polyline", {
  points: "20 6 9 17 4 12"
})), partial && React.createElement("div", {
  style: {
    width: 6,
    height: 2,
    background: t.accent
  }
}));
const RcCanvas = ({
  t,
  children,
  mode = 'grid',
  selectFree,
  selectProduct
}) => React.createElement("div", {
  style: {
    flex: 1,
    background: t.bg,
    position: 'relative',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column'
  }
}, React.createElement("div", {
  style: {
    height: 38,
    flexShrink: 0,
    borderBottom: `1px solid ${t.borderSoft}`,
    background: t.panel,
    display: 'flex',
    alignItems: 'center',
    padding: '0 14px',
    gap: 14,
    fontFamily: t.font,
    color: t.textMute,
    fontSize: 11.5
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 8
  }
}, React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    width: 22,
    height: 22,
    display: 'grid',
    placeItems: 'center',
    borderRadius: 4
  }
}, React.createElement(RcIcon, {
  t: t,
  size: 12,
  d: React.createElement("polyline", {
    points: "15 18 9 12 15 6"
  })
})), React.createElement("span", {
  style: {
    fontFamily: t.mono,
    fontSize: 11
  }
}, "04 / 08"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    width: 22,
    height: 22,
    display: 'grid',
    placeItems: 'center',
    borderRadius: 4
  }
}, React.createElement(RcIcon, {
  t: t,
  size: 12,
  d: React.createElement("polyline", {
    points: "9 18 15 12 9 6"
  })
}))), React.createElement("div", {
  style: {
    flex: 1
  }
}), React.createElement("span", {
  style: {
    fontFamily: t.mono
  }
}, "Hands \xB7 Products spread"), React.createElement("div", {
  style: {
    flex: 1
  }
}), React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    border: `1px solid ${t.borderSoft}`,
    borderRadius: 5,
    padding: '2px 8px',
    fontFamily: t.mono,
    fontSize: 11
  }
}, React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    color: t.textMute
  }
}, "\u2212"), React.createElement("span", null, "72%"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    color: t.textMute
  }
}, "+"))), React.createElement("div", {
  style: {
    flex: 1,
    display: 'grid',
    placeItems: 'center',
    overflow: 'hidden',
    position: 'relative'
  }
}, React.createElement("div", {
  style: {
    width: 540,
    height: 380,
    background: t.paper,
    position: 'relative',
    boxShadow: t === rcDK ? '0 14px 40px rgba(0,0,0,0.4)' : '0 14px 40px rgba(60,52,30,0.10), 0 2px 6px rgba(60,52,30,0.06)',
    borderRadius: 1,
    fontFamily: t.font,
    color: t.text
  }
}, mode === 'grid' && React.createElement(RcGridPage, {
  t: t,
  selectProduct: selectProduct
}), mode === 'free' && React.createElement(RcFreeBindingPage, {
  t: t,
  selectFree: selectFree
}), mode === 'override' && React.createElement(RcGridPage, {
  t: t,
  selectProduct: selectProduct,
  override: true
}), children)));
const RcGridPage = ({
  t,
  selectProduct,
  override
}) => React.createElement("div", {
  style: {
    position: 'absolute',
    inset: 0,
    padding: '38px 36px 30px',
    display: 'flex',
    flexDirection: 'column'
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 18
  }
}, React.createElement("div", {
  style: {
    fontFamily: t.serif,
    fontSize: 26,
    fontStyle: 'italic',
    letterSpacing: '-0.02em'
  }
}, "Hands"), React.createElement("div", {
  style: {
    fontFamily: t.mono,
    fontSize: 9.5,
    color: t.textMute,
    textTransform: 'uppercase',
    letterSpacing: '0.1em'
  }
}, "04 \xB7 Spring '26")), React.createElement("div", {
  style: {
    flex: 1,
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gridTemplateRows: 'repeat(2, 1fr)',
    gap: 12
  }
}, RC_PRODUCTS.slice(0, 6).map((p, i) => {
  const isSel = selectProduct && p.id === 'p1';
  const isFeatured = override && p.id === 'p1';
  return React.createElement("div", {
    key: p.id,
    style: {
      position: 'relative',
      ...(isSel ? {
        outline: `2px solid ${t.accent}`,
        outlineOffset: 2,
        borderRadius: 2
      } : {})
    }
  }, React.createElement("div", {
    style: {
      width: '100%',
      aspectRatio: '1',
      background: p.swatch,
      marginBottom: 6,
      backgroundImage: 'repeating-linear-gradient(135deg, rgba(0,0,0,.04) 0 1px, transparent 1px 6px)',
      position: 'relative'
    }
  }, isFeatured && React.createElement("div", {
    style: {
      position: 'absolute',
      top: 4,
      left: 4,
      fontSize: 8,
      fontFamily: t.mono,
      padding: '2px 5px',
      background: 'rgba(255,255,255,0.9)',
      color: '#000'
    }
  }, "FEATURED")), React.createElement("div", {
    style: {
      fontFamily: t.serif,
      fontSize: 11,
      fontStyle: 'italic'
    }
  }, p.name), React.createElement("div", {
    style: {
      fontFamily: t.mono,
      fontSize: 8.5,
      color: t.textMute,
      marginTop: 1
    }
  }, "$", p.price));
})));
const RcFreeBindingPage = ({
  t,
  selectFree
}) => React.createElement("div", {
  style: {
    position: 'absolute',
    inset: 0,
    padding: '38px 36px 30px',
    display: 'flex',
    flexDirection: 'column'
  }
}, React.createElement("div", {
  style: {
    width: '100%',
    height: 200,
    background: '#c9a380',
    position: 'relative',
    backgroundImage: 'repeating-linear-gradient(135deg, rgba(0,0,0,.04) 0 1px, transparent 1px 6px)'
  }
}, React.createElement("div", {
  style: {
    position: 'absolute',
    bottom: 12,
    left: 14,
    color: '#fff',
    fontFamily: t.mono,
    fontSize: 8.5,
    opacity: 0.7
  }
}, "HERO \xB7 Campaign Spring '26")), React.createElement("div", {
  style: {
    marginTop: 24,
    position: 'relative'
  }
}, React.createElement("div", {
  style: {
    fontFamily: t.serif,
    fontSize: 26,
    fontStyle: 'italic',
    lineHeight: 1.15,
    outline: selectFree ? `2px dashed ${t.accent}` : 'none',
    outlineOffset: 4,
    padding: '4px 0',
    position: 'relative'
  }
}, "A coastal spring, in three notes.", selectFree && React.createElement(React.Fragment, null, React.createElement(Handle, {
  pos: "tl",
  t: t
}), React.createElement(Handle, {
  pos: "tr",
  t: t
}), React.createElement(Handle, {
  pos: "bl",
  t: t
}), React.createElement(Handle, {
  pos: "br",
  t: t
}))), selectFree && React.createElement("div", {
  style: {
    position: 'absolute',
    top: -22,
    left: -2,
    background: t.accent,
    color: '#fff',
    fontSize: 9.5,
    fontFamily: t.mono,
    padding: '2px 7px',
    borderRadius: 3,
    letterSpacing: '0.02em'
  }
}, "Free textbox \xB7 bound to ", React.createElement("span", {
  style: {
    opacity: 0.8
  }
}, "campaign.spring26.heading"))), React.createElement("div", {
  style: {
    marginTop: 14,
    fontFamily: t.font,
    fontSize: 10.5,
    color: t.textMute,
    lineHeight: 1.55,
    maxWidth: 360
  }
}, "From the coast of Halland we drew the palette of this season \u2014 bleached driftwood, salt, the cool blue of pine shade. Three new fragrances, two returning favorites."));
const Handle = ({
  pos,
  t
}) => {
  const s = {
    width: 7,
    height: 7,
    background: '#fff',
    border: `1.5px solid ${t.accent}`,
    position: 'absolute'
  };
  const map = {
    tl: {
      top: -8,
      left: -8
    },
    tr: {
      top: -8,
      right: -8
    },
    bl: {
      bottom: -8,
      left: -8
    },
    br: {
      bottom: -8,
      right: -8
    }
  };
  return React.createElement("div", {
    style: {
      ...s,
      ...map[pos]
    }
  });
};
const RcInspector = ({
  t,
  mode = 'page'
}) => React.createElement("div", {
  style: {
    width: 260,
    flexShrink: 0,
    background: t.panel,
    borderLeft: `1px solid ${t.border}`,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden'
  }
}, React.createElement("div", {
  style: {
    padding: '14px 16px',
    borderBottom: `1px solid ${t.borderSoft}`
  }
}, React.createElement(Caps, {
  t: t
}, mode === 'free' ? 'Free textbox' : mode === 'override' ? 'Product · Cedar Mist' : 'Page · Products spread'), React.createElement("div", {
  style: {
    fontSize: 14,
    fontWeight: 600,
    color: t.text,
    marginTop: 2,
    letterSpacing: '-0.01em'
  }
}, mode === 'free' ? 'Headline' : mode === 'override' ? 'Cedar Mist' : 'Hands · Page 04')), mode === 'page' && React.createElement(RcPageInspector, {
  t: t
}), mode === 'free' && React.createElement(RcFreeInspector, {
  t: t
}), mode === 'override' && React.createElement(RcOverrideInspector, {
  t: t
}));
const InspectorGroup = ({
  title,
  children,
  t
}) => React.createElement("div", {
  style: {
    padding: '14px 16px',
    borderBottom: `1px solid ${t.borderSoft}`
  }
}, React.createElement(Caps, {
  t: t,
  style: {
    marginBottom: 10
  }
}, title), React.createElement("div", {
  style: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8
  }
}, children));
const InspectorRow = ({
  label,
  children,
  t
}) => React.createElement("div", {
  style: {
    display: 'grid',
    gridTemplateColumns: '80px 1fr',
    alignItems: 'center',
    gap: 8
  }
}, React.createElement("div", {
  style: {
    fontSize: 11,
    color: t.textMute
  }
}, label), children);
const InspValue = ({
  children,
  t,
  mono,
  style
}) => React.createElement("div", {
  style: {
    padding: '5px 8px',
    border: `1px solid ${t.borderSoft}`,
    borderRadius: 5,
    background: t.panel,
    fontSize: 11.5,
    color: t.text,
    fontFamily: mono ? t.mono : t.font,
    ...style
  }
}, children);
const Segmented = ({
  options,
  value,
  t,
  compact
}) => React.createElement("div", {
  style: {
    display: 'flex',
    border: `1px solid ${t.borderSoft}`,
    borderRadius: 5,
    padding: 2,
    background: t.panelMute,
    gap: 1
  }
}, options.map(o => React.createElement("div", {
  key: o,
  style: {
    flex: 1,
    textAlign: 'center',
    padding: compact ? '3px 4px' : '4px 6px',
    fontSize: 10.5,
    background: value === o ? t.panel : 'transparent',
    borderRadius: 3,
    color: value === o ? t.text : t.textMute,
    fontFamily: t.mono,
    boxShadow: value === o ? `0 1px 1px rgba(0,0,0,0.05)` : 'none',
    cursor: 'pointer'
  }
}, o)));
const RcPageInspector = ({
  t
}) => React.createElement("div", {
  style: {
    overflow: 'auto'
  }
}, React.createElement(InspectorGroup, {
  t: t,
  title: "Layout"
}, React.createElement(InspectorRow, {
  t: t,
  label: "Template"
}, React.createElement(InspValue, {
  t: t
}, "Atelier \xB7 v2")), React.createElement(InspectorRow, {
  t: t,
  label: "Grid"
}, React.createElement(Segmented, {
  t: t,
  options: ['2×2', '3×2', '3×3', '4×3'],
  value: "3\xD72"
})), React.createElement(InspectorRow, {
  t: t,
  label: "Spacing"
}, React.createElement(InspValue, {
  t: t,
  mono: true
}, "12 px"))), React.createElement(InspectorGroup, {
  t: t,
  title: "Content source"
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 11.5
  }
}, React.createElement("div", {
  style: {
    width: 8,
    height: 8,
    borderRadius: 999,
    background: t.accent
  }
}), React.createElement("span", {
  style: {
    flex: 1
  }
}, "From ", React.createElement("span", {
  style: {
    fontFamily: t.mono
  }
}, "Content \xB7 Products"))), React.createElement("div", {
  style: {
    fontSize: 11,
    color: t.textMute,
    lineHeight: 1.45
  }
}, "6 of 18 Hands products auto-flow onto this spread. Page ", React.createElement("span", {
  style: {
    fontFamily: t.mono
  }
}, "05"), " continues.")), React.createElement(InspectorGroup, {
  t: t,
  title: "Per-product overrides"
}, React.createElement("div", {
  style: {
    fontSize: 11,
    color: t.textMute,
    lineHeight: 1.45
  }
}, React.createElement("span", {
  style: {
    color: t.text,
    fontWeight: 500
  }
}, "1 product"), " on this page differs from the template default."), React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '8px 10px',
    background: t.panelMute,
    borderRadius: 6
  }
}, React.createElement("div", {
  style: {
    width: 18,
    height: 22,
    background: '#c9a380'
  }
}), React.createElement("div", {
  style: {
    flex: 1,
    fontSize: 11.5,
    fontFamily: t.serif,
    fontStyle: 'italic'
  }
}, "Cedar Mist"), React.createElement(Pill, {
  t: t,
  tone: "accent"
}, "Featured"))));
const RcFreeInspector = ({
  t
}) => React.createElement("div", {
  style: {
    overflow: 'auto'
  }
}, React.createElement(InspectorGroup, {
  t: t,
  title: "Binding"
}, React.createElement("div", {
  style: {
    padding: '10px 11px',
    background: t.accentSoft,
    border: `1px solid ${t.accent}`,
    borderRadius: 6
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 6
  }
}, React.createElement(RcIcon, {
  t: t,
  c: t.accent,
  size: 12,
  d: React.createElement(React.Fragment, null, React.createElement("path", {
    d: "M10 8h-1a4 4 0 0 0 0 8h1M14 8h1a4 4 0 0 1 0 8h-1M8 12h8"
  }))
}), React.createElement("div", {
  style: {
    fontSize: 10.5,
    fontFamily: t.mono,
    color: t.accent,
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
    fontWeight: 500
  }
}, "Bound")), React.createElement("div", {
  style: {
    fontSize: 11.5,
    fontFamily: t.mono,
    color: t.text,
    marginTop: 6,
    wordBreak: 'break-all'
  }
}, "campaign.spring26.heading"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    marginTop: 8,
    fontSize: 11,
    color: t.accent,
    fontFamily: t.font
  }
}, "Edit binding \u2192")), React.createElement(InspectorRow, {
  t: t,
  label: "Fallback"
}, React.createElement(InspValue, {
  t: t
}, "\u2014")), React.createElement(InspectorRow, {
  t: t,
  label: "On change"
}, React.createElement(Segmented, {
  t: t,
  options: ['Live', 'Freeze'],
  value: "Live"
}))), React.createElement(InspectorGroup, {
  t: t,
  title: "Typography"
}, React.createElement(InspectorRow, {
  t: t,
  label: "Font"
}, React.createElement(InspValue, {
  t: t
}, "PT Serif \xB7 Italic")), React.createElement(InspectorRow, {
  t: t,
  label: "Size"
}, React.createElement(InspValue, {
  t: t,
  mono: true
}, "26 / 30 px")), React.createElement(InspectorRow, {
  t: t,
  label: "Color"
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 6
  }
}, React.createElement("div", {
  style: {
    width: 14,
    height: 14,
    background: t.text,
    borderRadius: 3
  }
}), React.createElement("span", {
  style: {
    fontSize: 11,
    fontFamily: t.mono,
    color: t.textMute
  }
}, "brand.ink")))), React.createElement(InspectorGroup, {
  t: t,
  title: "Position"
}, React.createElement(InspectorRow, {
  t: t,
  label: "X / Y"
}, React.createElement(InspValue, {
  t: t,
  mono: true
}, "36 \xB7 262")), React.createElement(InspectorRow, {
  t: t,
  label: "W / H"
}, React.createElement(InspValue, {
  t: t,
  mono: true
}, "360 \xB7 auto"))));
const RcOverrideInspector = ({
  t
}) => React.createElement("div", {
  style: {
    overflow: 'auto'
  }
}, React.createElement(InspectorGroup, {
  t: t,
  title: "Override"
}, React.createElement("div", {
  style: {
    fontSize: 11,
    color: t.textMute,
    lineHeight: 1.5
  }
}, "These overrides apply only to ", React.createElement("strong", {
  style: {
    color: t.text
  }
}, "this catalog"), ". The product itself is unchanged."), React.createElement(InspectorRow, {
  t: t,
  label: "Size"
}, React.createElement(Segmented, {
  t: t,
  options: ['XS', 'S', 'M', 'L', 'XL'],
  value: "L"
})), React.createElement(InspectorRow, {
  t: t,
  label: "Depth"
}, React.createElement(Segmented, {
  t: t,
  options: ['Image', '+Title', 'Std', 'Ext'],
  value: "Std",
  compact: true
})), React.createElement(InspectorRow, {
  t: t,
  label: "Layout"
}, React.createElement(Segmented, {
  t: t,
  options: ['Left', 'Right', 'Center', 'Spread'],
  value: "Center",
  compact: true
}))), React.createElement(InspectorGroup, {
  t: t,
  title: "Template default"
}, React.createElement("div", {
  style: {
    fontSize: 11,
    color: t.textMute,
    fontFamily: t.mono,
    lineHeight: 1.6
  }
}, "Size ", React.createElement("span", {
  style: {
    color: t.text
  }
}, "M"), React.createElement("br", null), "Depth ", React.createElement("span", {
  style: {
    color: t.text
  }
}, "Std"), React.createElement("br", null), "Layout ", React.createElement("span", {
  style: {
    color: t.text
  }
}, "Center")), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11,
    color: t.accent
  }
}, "Reset to default")), React.createElement(InspectorGroup, {
  t: t,
  title: "Product"
}, React.createElement("div", {
  style: {
    display: 'flex',
    gap: 10
  }
}, React.createElement("div", {
  style: {
    width: 50,
    height: 60,
    background: '#c9a380',
    flexShrink: 0
  }
}), React.createElement("div", {
  style: {
    flex: 1,
    minWidth: 0
  }
}, React.createElement("div", {
  style: {
    fontSize: 12.5,
    fontFamily: t.serif,
    fontStyle: 'italic'
  }
}, "Cedar Mist"), React.createElement("div", {
  style: {
    fontSize: 10.5,
    color: t.textMute,
    fontFamily: t.mono,
    marginTop: 2
  }
}, "HND-0421 \xB7 $24"), React.createElement(Pill, {
  t: t,
  style: {
    marginTop: 6
  }
}, "Hands")))));
const RcPageRail = ({
  t
}) => React.createElement("div", {
  style: {
    height: 76,
    flexShrink: 0,
    background: t.panelDeep,
    borderTop: `1px solid ${t.border}`,
    display: 'flex',
    alignItems: 'center',
    padding: '0 18px',
    gap: 10,
    overflow: 'hidden'
  }
}, RC_PAGES.map((p, i) => React.createElement("div", {
  key: p.id,
  style: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0
  }
}, React.createElement("div", {
  style: {
    padding: 3,
    borderRadius: 3,
    background: p.active ? t.accent : 'transparent'
  }
}, React.createElement("div", {
  style: {
    borderRadius: 1,
    overflow: 'hidden',
    display: 'block'
  }
}, React.createElement(PageGlyphLarge, {
  kind: p.thumb,
  t: t
}))), React.createElement("div", {
  style: {
    fontSize: 9.5,
    color: p.active ? t.text : t.textMute,
    fontFamily: t.mono
  }
}, String(i + 1).padStart(2, '0')))), React.createElement("div", {
  style: {
    width: 1,
    height: 38,
    background: t.border,
    marginLeft: 4
  }
}), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    width: 28,
    height: 36,
    border: `1px dashed ${t.border}`,
    color: t.textDim,
    display: 'grid',
    placeItems: 'center',
    borderRadius: 2,
    fontSize: 14
  }
}, "+"));
const PageGlyphLarge = ({
  kind,
  t
}) => {
  const w = 34,
    h = 44;
  const grids = {
    cover: React.createElement(React.Fragment, null, React.createElement("rect", {
      width: w,
      height: h,
      fill: t.bg
    }), React.createElement("rect", {
      x: "5",
      y: "22",
      width: "22",
      height: "3",
      fill: t.text
    }), React.createElement("rect", {
      x: "5",
      y: "28",
      width: "14",
      height: "2",
      fill: t.textMute
    })),
    letter: React.createElement(React.Fragment, null, React.createElement("rect", {
      width: w,
      height: h,
      fill: t.paper
    }), [10, 16, 22, 28, 34].map(y => React.createElement("rect", {
      key: y,
      x: "5",
      y: y,
      width: "24",
      height: "1",
      fill: t.textDim
    }))),
    cat: React.createElement(React.Fragment, null, React.createElement("rect", {
      width: w,
      height: h,
      fill: "#d4c2a8"
    }), React.createElement("rect", {
      x: "5",
      y: "20",
      width: "18",
      height: "4",
      fill: t.text
    })),
    grid: React.createElement(React.Fragment, null, React.createElement("rect", {
      width: w,
      height: h,
      fill: t.paper
    }), [0, 1, 2, 3, 4, 5].map(i => React.createElement("rect", {
      key: i,
      x: 5 + i % 2 * 14,
      y: 5 + Math.floor(i / 2) * 12,
      width: "12",
      height: "10",
      fill: t.borderSoft
    }))),
    ed: React.createElement(React.Fragment, null, React.createElement("rect", {
      width: w,
      height: h,
      fill: t.paper
    }), React.createElement("rect", {
      x: "2",
      y: "2",
      width: "13",
      height: "40",
      fill: "#c8a489"
    }), React.createElement("rect", {
      x: "19",
      y: "10",
      width: "11",
      height: "2",
      fill: t.text
    }), React.createElement("rect", {
      x: "19",
      y: "15",
      width: "10",
      height: "1",
      fill: t.textMute
    })),
    index: React.createElement(React.Fragment, null, React.createElement("rect", {
      width: w,
      height: h,
      fill: t.paper
    }), [8, 14, 20, 26, 32, 38].map(y => React.createElement("rect", {
      key: y,
      x: "5",
      y: y,
      width: "24",
      height: "1",
      fill: t.textDim
    })))
  };
  return React.createElement("svg", {
    width: w,
    height: h,
    viewBox: `0 0 ${w} ${h}`,
    style: {
      border: `1px solid ${t.border}`,
      display: 'block'
    }
  }, grids[kind]);
};
const RcShell = ({
  tab = 'pages',
  t = rcLT,
  mode = 'grid',
  inspector = 'page',
  overlay = null,
  selectFree,
  selectProduct
}) => React.createElement("div", {
  style: {
    width: '100%',
    height: '100%',
    background: t.bg,
    color: t.text,
    fontFamily: t.font,
    display: 'flex',
    flexDirection: 'column',
    position: 'relative'
  }
}, React.createElement(RcTopBar, {
  t: t
}), React.createElement("div", {
  style: {
    flex: 1,
    display: 'flex',
    minHeight: 0
  }
}, React.createElement("div", {
  style: {
    width: 300,
    flexShrink: 0,
    background: t.panel,
    borderRight: `1px solid ${t.border}`,
    display: 'flex',
    overflow: 'hidden'
  }
}, React.createElement(RcTabRail, {
  active: tab,
  t: t
}), React.createElement("div", {
  style: {
    flex: 1,
    overflow: 'auto'
  }
}, tab === 'pages' && React.createElement(RcPagesPanel, {
  t: t
}), tab === 'content' && React.createElement(RcContentPanel, {
  t: t
}))), React.createElement(RcCanvas, {
  t: t,
  mode: mode,
  selectFree: selectFree,
  selectProduct: selectProduct
}, overlay), React.createElement(RcInspector, {
  t: t,
  mode: inspector
})), React.createElement(RcPageRail, {
  t: t
}));
const SmartBindingPopover = ({
  t
}) => React.createElement("div", {
  style: {
    position: 'absolute',
    top: 230,
    left: 320,
    width: 320,
    background: t.panel,
    border: `1px solid ${t.border}`,
    borderRadius: 10,
    boxShadow: t === rcDK ? '0 16px 50px rgba(0,0,0,0.6)' : '0 16px 50px rgba(60,52,30,0.18)',
    overflow: 'hidden',
    fontFamily: t.font,
    zIndex: 10
  }
}, React.createElement("div", {
  style: {
    padding: '12px 14px',
    borderBottom: `1px solid ${t.borderSoft}`,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between'
  }
}, React.createElement("div", null, React.createElement(Caps, {
  t: t
}, "Bind to data"), React.createElement("div", {
  style: {
    fontSize: 13,
    fontWeight: 600,
    marginTop: 2,
    color: t.text
  }
}, "Headline \u2192 field")), React.createElement("div", {
  style: {
    width: 24,
    height: 24,
    display: 'grid',
    placeItems: 'center',
    borderRadius: 5,
    background: t.panelMute,
    color: t.textMute,
    fontSize: 14
  }
}, "\xD7")), React.createElement("div", {
  style: {
    padding: '10px 12px',
    borderBottom: `1px solid ${t.borderSoft}`
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '6px 10px',
    background: t.panelMute,
    borderRadius: 6
  }
}, React.createElement(RcIcon, {
  t: t,
  size: 12,
  d: React.createElement(React.Fragment, null, React.createElement("circle", {
    cx: "11",
    cy: "11",
    r: "7"
  }), React.createElement("path", {
    d: "m21 21-4.3-4.3"
  }))
}), React.createElement("div", {
  style: {
    fontSize: 11.5,
    color: t.text,
    flex: 1
  }
}, "spring"), React.createElement("span", {
  style: {
    fontSize: 10,
    fontFamily: t.mono,
    color: t.textDim
  }
}, "3 matches"))), React.createElement("div", {
  style: {
    maxHeight: 200,
    overflow: 'auto',
    padding: '6px 8px'
  }
}, [{
  path: 'campaign.spring26.heading',
  type: 'text',
  ex: 'A coastal spring, in three notes.',
  sel: true
}, {
  path: 'campaign.spring26.subhead',
  type: 'text',
  ex: 'Three new fragrances.'
}, {
  path: 'campaign.spring26.season',
  type: 'text',
  ex: 'SS26'
}].map(f => React.createElement("div", {
  key: f.path,
  style: {
    padding: '8px 10px',
    borderRadius: 6,
    background: f.sel ? t.accentSoft : 'transparent',
    border: f.sel ? `1px solid ${t.accent}` : '1px solid transparent',
    marginBottom: 2,
    cursor: 'pointer'
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 6
  }
}, React.createElement(Pill, {
  t: t,
  tone: "mute",
  style: {
    fontSize: 9
  }
}, f.type), React.createElement("div", {
  style: {
    fontSize: 11.5,
    fontFamily: t.mono,
    color: f.sel ? t.accent : t.text
  }
}, f.path)), React.createElement("div", {
  style: {
    fontSize: 10.5,
    color: t.textMute,
    marginTop: 4,
    fontStyle: 'italic',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap'
  }
}, "\"", f.ex, "\"")))), React.createElement("div", {
  style: {
    padding: '8px 12px',
    borderTop: `1px solid ${t.borderSoft}`,
    background: t.panelMute,
    display: 'flex',
    gap: 14,
    fontSize: 11,
    color: t.textMute,
    fontFamily: t.mono
  }
}, React.createElement("span", {
  style: {
    color: t.text,
    fontWeight: 500
  }
}, "Campaigns"), React.createElement("span", null, "Products"), React.createElement("span", null, "Brand"), React.createElement("span", null, "Computed\u2026")));
const OverridePopover = ({
  t
}) => React.createElement("div", {
  style: {
    position: 'absolute',
    top: 168,
    left: 138,
    width: 280,
    background: t.panel,
    border: `1px solid ${t.border}`,
    borderRadius: 10,
    boxShadow: t === rcDK ? '0 16px 50px rgba(0,0,0,0.6)' : '0 16px 50px rgba(60,52,30,0.18)',
    overflow: 'hidden',
    fontFamily: t.font,
    zIndex: 10
  }
}, React.createElement("div", {
  style: {
    padding: '12px 14px',
    borderBottom: `1px solid ${t.borderSoft}`,
    display: 'flex',
    alignItems: 'center',
    gap: 10
  }
}, React.createElement("div", {
  style: {
    width: 26,
    height: 32,
    background: '#c9a380'
  }
}), React.createElement("div", {
  style: {
    flex: 1,
    minWidth: 0
  }
}, React.createElement(Caps, {
  t: t
}, "Override"), React.createElement("div", {
  style: {
    fontSize: 13,
    fontWeight: 600,
    fontFamily: t.serif,
    fontStyle: 'italic',
    marginTop: 1
  }
}, "Cedar Mist"))), React.createElement("div", {
  style: {
    padding: 14,
    display: 'flex',
    flexDirection: 'column',
    gap: 12
  }
}, React.createElement("div", null, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 4
  }
}, React.createElement(Caps, {
  t: t
}, "Size"), React.createElement("div", {
  style: {
    fontSize: 9.5,
    color: t.textDim,
    fontFamily: t.mono
  }
}, "default ", React.createElement("span", {
  style: {
    color: t.textMute
  }
}, "M"))), React.createElement(Segmented, {
  t: t,
  options: ['XS', 'S', 'M', 'L', 'XL'],
  value: "L"
})), React.createElement("div", null, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 4
  }
}, React.createElement(Caps, {
  t: t
}, "Depth"), React.createElement("div", {
  style: {
    fontSize: 9.5,
    color: t.textDim,
    fontFamily: t.mono
  }
}, "default ", React.createElement("span", {
  style: {
    color: t.textMute
  }
}, "Std"))), React.createElement(Segmented, {
  t: t,
  options: ['Image', '+Title', 'Std', 'Ext'],
  value: "Std",
  compact: true
})), React.createElement("div", null, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 4
  }
}, React.createElement(Caps, {
  t: t
}, "Layout"), React.createElement("div", {
  style: {
    fontSize: 9.5,
    color: t.textDim,
    fontFamily: t.mono
  }
}, "default ", React.createElement("span", {
  style: {
    color: t.textMute
  }
}, "Center"))), React.createElement(Segmented, {
  t: t,
  options: ['Left', 'Right', 'Center', 'Spread'],
  value: "Center",
  compact: true
})), React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '8px 10px',
    background: t.panelMute,
    borderRadius: 6
  }
}, React.createElement("div", {
  style: {
    fontSize: 11,
    color: t.text
  }
}, "This catalog only"), React.createElement("div", {
  style: {
    width: 26,
    height: 14,
    borderRadius: 8,
    background: t.accent,
    position: 'relative'
  }
}, React.createElement("div", {
  style: {
    position: 'absolute',
    right: 1,
    top: 1,
    width: 12,
    height: 12,
    borderRadius: 999,
    background: '#fff'
  }
})))), React.createElement("div", {
  style: {
    padding: '10px 14px',
    borderTop: `1px solid ${t.borderSoft}`,
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center'
  }
}, React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11,
    color: t.textMute
  }
}, "Reset"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 12,
    color: '#fff',
    background: t.accent,
    padding: '6px 14px',
    borderRadius: 5
  }
}, "Apply")));
const ScrReconcileShell = () => React.createElement(RcShell, {
  tab: "pages",
  inspector: "page"
});
const ScrReconcileContent = () => React.createElement(RcShell, {
  tab: "content",
  inspector: "page"
});
const ScrReconcileBinding = () => React.createElement(RcShell, {
  tab: "content",
  inspector: "free",
  mode: "free",
  selectFree: true,
  overlay: React.createElement(SmartBindingPopover, {
    t: rcLT
  })
});
const ScrReconcileOverride = () => React.createElement(RcShell, {
  tab: "pages",
  inspector: "override",
  mode: "override",
  selectProduct: true,
  overlay: React.createElement(OverridePopover, {
    t: rcLT
  })
});
const ScrReconcileDark = () => React.createElement(RcShell, {
  tab: "pages",
  t: rcDK,
  inspector: "page"
});
Object.assign(window, {
  ScrReconcileShell,
  ScrReconcileContent,
  ScrReconcileBinding,
  ScrReconcileOverride,
  ScrReconcileDark,
  rcLT,
  rcDK,
  RcTopBar,
  RcTabRail,
  RcPagesPanel,
  RcContentPanel,
  RcCanvas,
  RcPageRail,
  RcGridPage,
  RcInspector,
  InspectorGroup,
  InspectorRow,
  InspValue,
  Segmented,
  Pill,
  Caps,
  RcIcon,
  Checkbox,
  SbSection,
  SbRow,
  PageGlyph,
  RC_PRODUCTS,
  RC_PAGES,
  addBtn
});
})();

/* === variants/scr-binding-deep.jsx === */
(function(){
const t = rcLT;
const BindShell = ({
  tab = 'content',
  canvasContent,
  inspectorContent,
  banner,
  modal
}) => React.createElement("div", {
  style: {
    width: '100%',
    height: '100%',
    background: t.bg,
    color: t.text,
    fontFamily: t.font,
    display: 'flex',
    flexDirection: 'column',
    position: 'relative'
  }
}, React.createElement(RcTopBar, {
  t: t
}), React.createElement("div", {
  style: {
    flex: 1,
    display: 'flex',
    minHeight: 0
  }
}, React.createElement("div", {
  style: {
    width: 300,
    flexShrink: 0,
    background: t.panel,
    borderRight: `1px solid ${t.border}`,
    display: 'flex',
    overflow: 'hidden'
  }
}, React.createElement(RcTabRail, {
  active: tab,
  t: t
}), React.createElement("div", {
  style: {
    flex: 1,
    overflow: 'auto'
  }
}, tab === 'pages' && React.createElement(RcPagesPanel, {
  t: t
}), tab === 'content' && React.createElement(RcContentPanel, {
  t: t
}))), React.createElement("div", {
  style: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0
  }
}, banner, React.createElement("div", {
  style: {
    flex: 1,
    minHeight: 0
  }
}, canvasContent)), React.createElement("div", {
  style: {
    width: 280,
    flexShrink: 0,
    background: t.panel,
    borderLeft: `1px solid ${t.border}`,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden'
  }
}, inspectorContent)), React.createElement(RcPageRail, {
  t: t
}), modal);
const PaperCanvas = ({
  children,
  overlay,
  dim,
  toolbarMid = 'Hands · Products spread'
}) => React.createElement("div", {
  style: {
    flex: 1,
    background: t.bg,
    position: 'relative',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    height: '100%'
  }
}, React.createElement("div", {
  style: {
    height: 38,
    flexShrink: 0,
    borderBottom: `1px solid ${t.borderSoft}`,
    background: t.panel,
    display: 'flex',
    alignItems: 'center',
    padding: '0 14px',
    gap: 14,
    color: t.textMute,
    fontSize: 11.5
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 8
  }
}, React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    width: 22,
    height: 22,
    display: 'grid',
    placeItems: 'center',
    borderRadius: 4
  }
}, React.createElement(RcIcon, {
  t: t,
  size: 12,
  d: React.createElement("polyline", {
    points: "15 18 9 12 15 6"
  })
})), React.createElement("span", {
  style: {
    fontFamily: t.mono,
    fontSize: 11
  }
}, "04 / 08"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    width: 22,
    height: 22,
    display: 'grid',
    placeItems: 'center',
    borderRadius: 4
  }
}, React.createElement(RcIcon, {
  t: t,
  size: 12,
  d: React.createElement("polyline", {
    points: "9 18 15 12 9 6"
  })
}))), React.createElement("div", {
  style: {
    flex: 1
  }
}), React.createElement("span", {
  style: {
    fontFamily: t.mono
  }
}, toolbarMid), React.createElement("div", {
  style: {
    flex: 1
  }
}), React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    border: `1px solid ${t.borderSoft}`,
    borderRadius: 5,
    padding: '2px 8px',
    fontFamily: t.mono,
    fontSize: 11
  }
}, React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    color: t.textMute
  }
}, "\u2212"), React.createElement("span", null, "72%"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    color: t.textMute
  }
}, "+"))), React.createElement("div", {
  style: {
    flex: 1,
    display: 'grid',
    placeItems: 'center',
    overflow: 'hidden',
    position: 'relative'
  }
}, React.createElement("div", {
  style: {
    width: 540,
    height: 380,
    background: t.paper,
    position: 'relative',
    boxShadow: '0 14px 40px rgba(60,52,30,0.10), 0 2px 6px rgba(60,52,30,0.06)'
  }
}, children), dim && React.createElement("div", {
  style: {
    position: 'absolute',
    inset: 0,
    background: 'rgba(20,18,14,0.10)',
    pointerEvents: 'none'
  }
}), overlay));
const HandsGrid = ({
  selectAll,
  brokenIdx
}) => React.createElement("div", {
  style: {
    position: 'absolute',
    inset: 0,
    padding: '38px 36px 30px',
    display: 'flex',
    flexDirection: 'column'
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 18
  }
}, React.createElement("div", {
  style: {
    fontFamily: t.serif,
    fontSize: 26,
    fontStyle: 'italic',
    letterSpacing: '-0.02em'
  }
}, "Hands"), React.createElement("div", {
  style: {
    fontFamily: t.mono,
    fontSize: 9.5,
    color: t.textMute,
    textTransform: 'uppercase',
    letterSpacing: '0.1em'
  }
}, "04 \xB7 Spring '26")), React.createElement("div", {
  style: {
    flex: 1,
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gridTemplateRows: 'repeat(2, 1fr)',
    gap: 12
  }
}, RC_PRODUCTS.slice(0, 6).map((p, i) => {
  const sel = selectAll;
  const broken = brokenIdx === i;
  return React.createElement("div", {
    key: p.id,
    style: {
      position: 'relative',
      padding: 2,
      ...(sel ? {
        outline: `2px solid ${t.accent}`,
        outlineOffset: 2
      } : {})
    }
  }, React.createElement("div", {
    style: {
      width: '100%',
      aspectRatio: '1',
      background: p.swatch,
      marginBottom: 6,
      backgroundImage: 'repeating-linear-gradient(135deg, rgba(0,0,0,.04) 0 1px, transparent 1px 6px)'
    }
  }), React.createElement("div", {
    style: {
      fontFamily: t.serif,
      fontSize: 11,
      fontStyle: 'italic',
      ...(broken ? {
        color: '#c43d3d',
        textDecoration: 'underline wavy #c43d3d',
        textDecorationThickness: 1
      } : {})
    }
  }, broken ? '[missing field]' : p.name), React.createElement("div", {
    style: {
      fontFamily: t.mono,
      fontSize: 8.5,
      color: t.textMute,
      marginTop: 1
    }
  }, "$", p.price));
})));
const BatchBindingPopover = () => React.createElement("div", {
  style: {
    position: 'absolute',
    top: 30,
    right: 24,
    width: 360,
    background: t.panel,
    border: `1px solid ${t.border}`,
    borderRadius: 10,
    boxShadow: '0 20px 60px rgba(60,52,30,0.20)',
    overflow: 'hidden',
    zIndex: 10
  }
}, React.createElement("div", {
  style: {
    padding: '14px 16px',
    borderBottom: `1px solid ${t.borderSoft}`
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 8
  }
}, React.createElement("div", {
  style: {
    width: 22,
    height: 22,
    borderRadius: 5,
    background: t.accentSoft,
    display: 'grid',
    placeItems: 'center'
  }
}, React.createElement("svg", {
  width: "13",
  height: "13",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: t.accent,
  strokeWidth: "2",
  strokeLinecap: "round"
}, React.createElement("path", {
  d: "M9 11l3 3L22 4"
}), React.createElement("path", {
  d: "M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"
}))), React.createElement(Caps, {
  t: t
}, "Smart binding")), React.createElement("div", {
  style: {
    fontSize: 14,
    fontWeight: 600,
    marginTop: 4
  }
}, "Bind 6 cards to data"), React.createElement("div", {
  style: {
    fontSize: 11.5,
    color: t.textMute,
    marginTop: 3,
    lineHeight: 1.45
  }
}, "We detected a repeating pattern. Pick how the cards should fill from your Database:")), React.createElement("div", {
  style: {
    padding: '10px 12px',
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
    borderBottom: `1px solid ${t.borderSoft}`
  }
}, [{
  id: 'flow',
  title: 'Auto-flow Hands category',
  sub: 'Each card → next product · 18 available',
  sel: true,
  badge: 'Recommended'
}, {
  id: 'same',
  title: 'All cards → same product',
  sub: 'Pick one product · Cedar Mist'
}, {
  id: 'manual',
  title: 'Manual per card',
  sub: 'Drag products one by one'
}].map(o => React.createElement("div", {
  key: o.id,
  style: {
    padding: '10px 12px',
    borderRadius: 7,
    background: o.sel ? t.accentSoft : t.panel,
    border: `1px solid ${o.sel ? t.accent : t.borderSoft}`,
    cursor: 'pointer',
    display: 'flex',
    gap: 10,
    alignItems: 'flex-start'
  }
}, React.createElement("div", {
  style: {
    width: 14,
    height: 14,
    borderRadius: 999,
    marginTop: 1,
    border: `1.5px solid ${o.sel ? t.accent : t.border}`,
    background: o.sel ? t.accent : t.panel,
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0
  }
}, o.sel && React.createElement("div", {
  style: {
    width: 5,
    height: 5,
    borderRadius: 999,
    background: '#fff'
  }
})), React.createElement("div", {
  style: {
    flex: 1,
    minWidth: 0
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 6
  }
}, React.createElement("div", {
  style: {
    fontSize: 12.5,
    fontWeight: 500,
    color: t.text
  }
}, o.title), o.badge && React.createElement(Pill, {
  t: t,
  tone: "accent",
  style: {
    fontSize: 9
  }
}, o.badge)), React.createElement("div", {
  style: {
    fontSize: 11,
    color: t.textMute,
    marginTop: 2
  }
}, o.sub))))), React.createElement("div", {
  style: {
    padding: '12px 14px',
    borderBottom: `1px solid ${t.borderSoft}`
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8
  }
}, React.createElement(Caps, {
  t: t
}, "Field mapping"), React.createElement(Pill, {
  t: t,
  tone: "ok",
  style: {
    fontSize: 9
  }
}, "auto-detected")), React.createElement("div", {
  style: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4
  }
}, [{
  el: 'Image',
  field: 'product.image_primary',
  bound: true
}, {
  el: 'Title',
  field: 'product.name',
  bound: true
}, {
  el: 'Price',
  field: 'product.price · $0.00',
  bound: true
}, {
  el: 'Subtitle',
  field: 'leave empty',
  bound: false
}].map(m => React.createElement("div", {
  key: m.el,
  style: {
    display: 'grid',
    gridTemplateColumns: '70px 16px 1fr',
    gap: 8,
    alignItems: 'center',
    padding: '4px 0'
  }
}, React.createElement("div", {
  style: {
    fontSize: 11,
    color: t.text
  }
}, m.el), React.createElement("div", {
  style: {
    display: 'grid',
    placeItems: 'center',
    color: t.textDim,
    fontFamily: t.mono,
    fontSize: 11
  }
}, "\u2192"), React.createElement("div", {
  style: {
    fontSize: 10.5,
    fontFamily: t.mono,
    padding: '3px 7px',
    borderRadius: 4,
    background: m.bound ? t.accentSoft : t.panelMute,
    color: m.bound ? t.accent : t.textMute,
    display: 'inline-flex',
    alignSelf: 'flex-start'
  }
}, m.field))))), React.createElement("div", {
  style: {
    padding: '12px 14px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8
  }
}, React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11.5,
    color: t.textMute
  }
}, "Customize mapping"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 12.5,
    color: '#fff',
    background: t.accent,
    padding: '7px 16px',
    borderRadius: 6,
    fontWeight: 500
  }
}, "Bind 6 cards")));
const BatchBindingInspector = () => React.createElement(React.Fragment, null, React.createElement("div", {
  style: {
    padding: '14px 16px',
    borderBottom: `1px solid ${t.borderSoft}`
  }
}, React.createElement(Caps, {
  t: t
}, "Multi-select"), React.createElement("div", {
  style: {
    fontSize: 14,
    fontWeight: 600,
    marginTop: 2
  }
}, "6 product cards")), React.createElement(InspectorGroup, {
  t: t,
  title: "Pattern detected"
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '10px 11px',
    background: t.accentSoft,
    borderRadius: 6,
    border: `1px solid ${t.accent}`
  }
}, React.createElement(RcIcon, {
  t: t,
  c: t.accent,
  size: 14,
  d: React.createElement(React.Fragment, null, React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "10"
  }), React.createElement("path", {
    d: "M12 6v6l4 2"
  }))
}), React.createElement("div", {
  style: {
    flex: 1
  }
}, React.createElement("div", {
  style: {
    fontSize: 11,
    color: t.accent,
    fontWeight: 500
  }
}, "Repeating structure"), React.createElement("div", {
  style: {
    fontSize: 10.5,
    color: t.textMute,
    marginTop: 2
  }
}, "Image + Title + Price, 6\xD7")))), React.createElement(InspectorGroup, {
  t: t,
  title: "Source"
}, React.createElement(InspectorRow, {
  t: t,
  label: "From"
}, React.createElement(InspValue, {
  t: t,
  mono: true
}, "Hands \xB7 18")), React.createElement(InspectorRow, {
  t: t,
  label: "Order"
}, React.createElement(Segmented, {
  t: t,
  options: ['Manual', 'Name', 'Newest'],
  value: "Manual"
})), React.createElement(InspectorRow, {
  t: t,
  label: "Overflow"
}, React.createElement(Segmented, {
  t: t,
  options: ['Next page', 'Hide', 'Compact'],
  value: "Next page",
  compact: true
}))), React.createElement(InspectorGroup, {
  t: t,
  title: "Help"
}, React.createElement("div", {
  style: {
    fontSize: 11,
    color: t.textMute,
    lineHeight: 1.5
  }
}, "Smart bindings update automatically when products change in the Database. You can ", React.createElement("span", {
  style: {
    color: t.accent,
    cursor: 'pointer'
  }
}, "freeze individual cards"), " if you want them to stay fixed.")));
const ScrBindBatch = () => React.createElement(BindShell, {
  tab: "content",
  canvasContent: React.createElement(PaperCanvas, {
    overlay: React.createElement(BatchBindingPopover, null)
  }, React.createElement(HandsGrid, {
    selectAll: true
  })),
  inspectorContent: React.createElement(BatchBindingInspector, null)
});
const HeroProductPage = ({
  priceSel
}) => React.createElement("div", {
  style: {
    position: 'absolute',
    inset: 0,
    padding: '40px 44px',
    display: 'flex',
    gap: 28
  }
}, React.createElement("div", {
  style: {
    width: 230,
    height: 300,
    background: '#c9a380',
    backgroundImage: 'repeating-linear-gradient(135deg, rgba(0,0,0,.04) 0 1px, transparent 1px 6px)',
    flexShrink: 0
  }
}), React.createElement("div", {
  style: {
    flex: 1,
    paddingTop: 30,
    display: 'flex',
    flexDirection: 'column',
    gap: 14
  }
}, React.createElement(Caps, {
  t: t,
  style: {
    fontSize: 9.5
  }
}, "Hands \xB7 No. 04"), React.createElement("div", {
  style: {
    fontFamily: t.serif,
    fontSize: 36,
    fontStyle: 'italic',
    lineHeight: 1,
    letterSpacing: '-0.02em'
  }
}, "Cedar Mist"), React.createElement("div", {
  style: {
    fontSize: 10.5,
    color: t.textMute,
    lineHeight: 1.55,
    maxWidth: 230
  }
}, "Forest air after light rain. A hand soap that smells like the path home from the studio."), React.createElement("div", {
  style: {
    position: 'relative',
    marginTop: 12,
    display: 'inline-flex',
    alignItems: 'baseline',
    gap: 10,
    outline: priceSel ? `2px dashed ${t.accent}` : 'none',
    outlineOffset: 4,
    padding: '2px 0'
  }
}, React.createElement("div", {
  style: {
    fontFamily: t.serif,
    fontSize: 24,
    fontStyle: 'italic',
    color: t.text
  }
}, "$19.20"), React.createElement("div", {
  style: {
    fontFamily: t.mono,
    fontSize: 11,
    color: t.textMute,
    textDecoration: 'line-through'
  }
}, "$24.00"), React.createElement(Pill, {
  t: t,
  tone: "accent",
  style: {
    fontSize: 9
  }
}, "20% off"), priceSel && React.createElement("div", {
  style: {
    position: 'absolute',
    top: -22,
    left: -2,
    background: t.accent,
    color: '#fff',
    fontSize: 9.5,
    fontFamily: t.mono,
    padding: '2px 7px',
    borderRadius: 3,
    display: 'flex',
    alignItems: 'center',
    gap: 5
  }
}, React.createElement("svg", {
  width: "9",
  height: "9",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "#fff",
  strokeWidth: "2.5"
}, React.createElement("path", {
  d: "M12 2v6m0 8v6M2 12h6m8 0h6"
})), "Computed"))));
const ComputedFieldEditor = () => React.createElement("div", {
  style: {
    position: 'absolute',
    top: 200,
    right: 56,
    width: 360,
    background: t.panel,
    border: `1px solid ${t.border}`,
    borderRadius: 10,
    boxShadow: '0 20px 60px rgba(60,52,30,0.20)',
    overflow: 'hidden',
    zIndex: 10
  }
}, React.createElement("div", {
  style: {
    padding: '12px 14px',
    borderBottom: `1px solid ${t.borderSoft}`
  }
}, React.createElement(Caps, {
  t: t
}, "Computed field"), React.createElement("div", {
  style: {
    fontSize: 13,
    fontWeight: 600,
    marginTop: 2
  }
}, "Sale price formula")), React.createElement("div", {
  style: {
    padding: '14px',
    borderBottom: `1px solid ${t.borderSoft}`
  }
}, React.createElement(Caps, {
  t: t,
  style: {
    marginBottom: 6
  }
}, "Expression"), React.createElement("div", {
  style: {
    background: t.panelMute,
    border: `1px solid ${t.borderSoft}`,
    borderRadius: 7,
    padding: '10px 10px',
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
    minHeight: 32
  }
}, React.createElement("span", {
  style: {
    fontSize: 11.5,
    fontFamily: t.mono,
    background: t.accentSoft,
    padding: '3px 7px',
    borderRadius: 4,
    border: `1px solid ${t.accent}`,
    color: t.accent
  }
}, "product.price"), React.createElement("span", {
  style: {
    fontFamily: t.mono,
    color: t.textMute,
    fontSize: 13
  }
}, "\xD7"), React.createElement("span", {
  style: {
    fontSize: 11.5,
    fontFamily: t.mono,
    color: t.text,
    background: t.panel,
    padding: '3px 7px',
    borderRadius: 4,
    border: `1px solid ${t.border}`
  }
}, "0.8"), React.createElement("span", {
  style: {
    width: 1,
    height: 14,
    background: t.accent,
    marginLeft: 2,
    animation: 'blink 1s infinite'
  }
})), React.createElement("div", {
  style: {
    display: 'flex',
    gap: 6,
    marginTop: 8
  }
}, ['Field', 'Number', '+', '−', '×', '÷', 'fn'].map(b => React.createElement("button", {
  key: b,
  style: {
    all: 'unset',
    cursor: 'pointer',
    padding: '4px 9px',
    borderRadius: 5,
    background: t.panel,
    border: `1px solid ${t.borderSoft}`,
    fontSize: 11,
    fontFamily: t.mono,
    color: t.textMute
  }
}, b)))), React.createElement("div", {
  style: {
    padding: '12px 14px',
    borderBottom: `1px solid ${t.borderSoft}`
  }
}, React.createElement(InspectorRow, {
  t: t,
  label: "Format"
}, React.createElement(InspValue, {
  t: t,
  mono: true
}, "$0.00"))), React.createElement("div", {
  style: {
    padding: '12px 14px',
    background: t.panelMute,
    borderBottom: `1px solid ${t.borderSoft}`
  }
}, React.createElement(Caps, {
  t: t,
  style: {
    marginBottom: 8
  }
}, "Preview \xB7 this product"), React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 10
  }
}, React.createElement("div", {
  style: {
    fontFamily: t.mono,
    fontSize: 12,
    color: t.textMute
  }
}, "$24.00"), React.createElement(RcIcon, {
  t: t,
  size: 12,
  d: React.createElement(React.Fragment, null, React.createElement("path", {
    d: "M5 12h14"
  }), React.createElement("path", {
    d: "M13 5l7 7-7 7"
  }))
}), React.createElement("div", {
  style: {
    fontFamily: t.serif,
    fontStyle: 'italic',
    fontSize: 18,
    color: t.text
  }
}, "$19.20"))), React.createElement("div", {
  style: {
    padding: '10px 14px',
    display: 'flex',
    alignItems: 'center',
    gap: 8
  }
}, React.createElement(Checkbox, {
  checked: true,
  t: t
}), React.createElement("div", {
  style: {
    flex: 1,
    fontSize: 11.5
  }
}, "Save as workspace field", React.createElement("div", {
  style: {
    fontSize: 10.5,
    color: t.textMute,
    marginTop: 1
  }
}, "Other catalogs can reuse ", React.createElement("span", {
  style: {
    fontFamily: t.mono
  }
}, "product.sale_price")))), React.createElement("div", {
  style: {
    padding: '10px 14px',
    borderTop: `1px solid ${t.borderSoft}`,
    display: 'flex',
    justifyContent: 'space-between'
  }
}, React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11.5,
    color: t.textMute
  }
}, "Cancel"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 12.5,
    color: '#fff',
    background: t.accent,
    padding: '7px 16px',
    borderRadius: 6,
    fontWeight: 500
  }
}, "Save formula")));
const ComputedInspector = () => React.createElement(React.Fragment, null, React.createElement("div", {
  style: {
    padding: '14px 16px',
    borderBottom: `1px solid ${t.borderSoft}`
  }
}, React.createElement(Caps, {
  t: t
}, "Free element \xB7 price"), React.createElement("div", {
  style: {
    fontSize: 14,
    fontWeight: 600,
    marginTop: 2
  }
}, "Sale price")), React.createElement(InspectorGroup, {
  t: t,
  title: "Binding"
}, React.createElement("div", {
  style: {
    padding: '10px 11px',
    background: t.accentSoft,
    border: `1px solid ${t.accent}`,
    borderRadius: 6
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 6
  }
}, React.createElement(RcIcon, {
  t: t,
  c: t.accent,
  size: 12,
  d: React.createElement(React.Fragment, null, React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "9"
  }), React.createElement("path", {
    d: "M8 12h8M12 8v8"
  }))
}), React.createElement(Caps, {
  t: t,
  color: t.accent
}, "Computed")), React.createElement("div", {
  style: {
    fontSize: 11.5,
    fontFamily: t.mono,
    color: t.text,
    marginTop: 6,
    lineHeight: 1.35
  }
}, "product.price \xD7 0.8"), React.createElement("div", {
  style: {
    fontSize: 10.5,
    color: t.textMute,
    marginTop: 4,
    fontStyle: 'italic'
  }
}, "= $19.20 (live)"))), React.createElement(InspectorGroup, {
  t: t,
  title: "Visible per product"
}, React.createElement("div", {
  style: {
    fontSize: 11,
    color: t.textMute,
    lineHeight: 1.5
  }
}, "Updates every time ", React.createElement("span", {
  style: {
    fontFamily: t.mono,
    color: t.text
  }
}, "product.price"), " changes in Database."), React.createElement(InspectorRow, {
  t: t,
  label: "When 0"
}, React.createElement(Segmented, {
  t: t,
  options: ['Hide', 'Show $0', '—'],
  value: "Hide",
  compact: true
}))), React.createElement(InspectorGroup, {
  t: t,
  title: "Used in"
}, React.createElement("div", {
  style: {
    fontSize: 11,
    color: t.textMute,
    lineHeight: 1.55
  }
}, React.createElement("span", {
  style: {
    fontFamily: t.mono,
    color: t.text
  }
}, "product.sale_price"), React.createElement("br", null), "is referenced in ", React.createElement("span", {
  style: {
    color: t.text,
    fontWeight: 500
  }
}, "3 places"), " in this catalog.")));
const ScrBindComputed = () => React.createElement(BindShell, {
  tab: "content",
  canvasContent: React.createElement(PaperCanvas, {
    overlay: React.createElement(ComputedFieldEditor, null),
    toolbarMid: "Cedar Mist \xB7 Feature spread"
  }, React.createElement(HeroProductPage, {
    priceSel: true
  })),
  inspectorContent: React.createElement(ComputedInspector, null)
});
const DriftBanner = () => React.createElement("div", {
  style: {
    flexShrink: 0,
    padding: '12px 18px',
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    background: '#fdf4d7',
    borderBottom: `1px solid ${t.borderSoft}`
  }
}, React.createElement("div", {
  style: {
    width: 28,
    height: 28,
    borderRadius: 6,
    background: '#f0d36a',
    display: 'grid',
    placeItems: 'center'
  }
}, React.createElement("svg", {
  width: "14",
  height: "14",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "#8a6f10",
  strokeWidth: "2",
  strokeLinecap: "round",
  strokeLinejoin: "round"
}, React.createElement("path", {
  d: "M12 9v4M12 17h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"
}))), React.createElement("div", {
  style: {
    flex: 1
  }
}, React.createElement("div", {
  style: {
    fontSize: 12.5,
    fontWeight: 600,
    color: '#5a4708'
  }
}, "Database updated \xB7 12 changes affect this catalog"), React.createElement("div", {
  style: {
    fontSize: 11,
    color: '#8a6f10',
    marginTop: 2
  }
}, "3 prices, 2 names, 7 descriptions changed since you last edited.")), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11.5,
    color: '#5a4708',
    padding: '6px 12px'
  }
}, "Dismiss"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 12,
    fontWeight: 500,
    color: '#fff',
    background: '#7a5d0d',
    padding: '7px 14px',
    borderRadius: 6
  }
}, "Review 12 changes \u2192"));
const DriftDrawer = () => React.createElement("div", {
  style: {
    position: 'absolute',
    top: 24,
    right: 24,
    bottom: 24,
    width: 460,
    background: t.panel,
    border: `1px solid ${t.border}`,
    borderRadius: 10,
    boxShadow: '0 20px 60px rgba(60,52,30,0.20)',
    overflow: 'hidden',
    zIndex: 10,
    display: 'flex',
    flexDirection: 'column'
  }
}, React.createElement("div", {
  style: {
    padding: '14px 18px',
    borderBottom: `1px solid ${t.borderSoft}`,
    display: 'flex',
    alignItems: 'flex-start'
  }
}, React.createElement("div", {
  style: {
    flex: 1
  }
}, React.createElement(Caps, {
  t: t
}, "Data drift"), React.createElement("div", {
  style: {
    fontSize: 16,
    fontWeight: 600,
    marginTop: 2
  }
}, "Review 12 changes"), React.createElement("div", {
  style: {
    fontSize: 11.5,
    color: t.textMute,
    marginTop: 3
  }
}, "From Database, last 4 days")), React.createElement("div", {
  style: {
    display: 'flex',
    gap: 6,
    alignItems: 'center'
  }
}, React.createElement(Pill, {
  t: t,
  tone: "ok"
}, "8 accepted"), React.createElement(Pill, {
  t: t,
  tone: "mute"
}, "4 pending"))), React.createElement("div", {
  style: {
    padding: '10px 18px',
    display: 'flex',
    gap: 6,
    borderBottom: `1px solid ${t.borderSoft}`,
    fontSize: 11
  }
}, ['All 12', 'Prices 3', 'Names 2', 'Descriptions 7'].map((c, i) => React.createElement("span", {
  key: c,
  style: {
    padding: '4px 10px',
    borderRadius: 4,
    fontFamily: t.mono,
    cursor: 'pointer',
    background: i === 0 ? t.text : t.panelMute,
    color: i === 0 ? t.panel : t.textMute
  }
}, c))), React.createElement("div", {
  style: {
    flex: 1,
    overflow: 'auto'
  }
}, [{
  type: 'price',
  name: 'Cedar Mist',
  field: 'price',
  old: '$24.00',
  neu: '$26.00',
  refs: 3,
  status: 'pending'
}, {
  type: 'price',
  name: 'Lavender Salt',
  field: 'price',
  old: '$32.00',
  neu: '$34.00',
  refs: 2,
  status: 'pending'
}, {
  type: 'name',
  name: 'Sage No. 3',
  field: 'name',
  old: 'Sage No.3',
  neu: 'Sage No. 3',
  refs: 4,
  status: 'accepted'
}, {
  type: 'desc',
  name: 'Oat Milk Bar',
  field: 'description',
  old: 'A creamy bar of…',
  neu: 'Made with rolled oats and unrefined…',
  refs: 1,
  status: 'accepted'
}, {
  type: 'price',
  name: 'Wild Iris',
  field: 'price',
  old: '$36.00',
  neu: '$38.00',
  refs: 1,
  status: 'pending'
}].map(d => React.createElement("div", {
  key: d.name,
  style: {
    padding: '12px 18px',
    borderBottom: `1px solid ${t.borderSoft}`
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 8
  }
}, React.createElement("div", {
  style: {
    fontSize: 12.5,
    fontFamily: t.serif,
    fontStyle: 'italic'
  }
}, d.name), React.createElement(Caps, {
  t: t
}, d.field)), d.status === 'accepted' ? React.createElement(Pill, {
  t: t,
  tone: "ok",
  style: {
    fontSize: 9
  }
}, "accepted") : React.createElement(Pill, {
  t: t,
  style: {
    fontSize: 9
  }
}, "pending")), React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    fontSize: 11.5,
    fontFamily: t.mono,
    marginBottom: 8
  }
}, React.createElement("span", {
  style: {
    padding: '3px 7px',
    borderRadius: 4,
    background: '#fceaea',
    color: '#9a3a3a',
    textDecoration: 'line-through'
  }
}, d.old), React.createElement(RcIcon, {
  t: t,
  size: 11,
  d: React.createElement(React.Fragment, null, React.createElement("path", {
    d: "M5 12h14"
  }), React.createElement("path", {
    d: "M13 5l7 7-7 7"
  }))
}), React.createElement("span", {
  style: {
    padding: '3px 7px',
    borderRadius: 4,
    background: '#eaf5ec',
    color: '#2d6c3d',
    fontWeight: 500
  }
}, d.neu), React.createElement("div", {
  style: {
    flex: 1
  }
}), React.createElement("span", {
  style: {
    fontSize: 10,
    color: t.textDim
  }
}, d.refs, " bindings")), d.status === 'pending' && React.createElement("div", {
  style: {
    display: 'flex',
    gap: 6
  }
}, React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11,
    padding: '5px 10px',
    background: t.accent,
    color: '#fff',
    borderRadius: 5,
    fontWeight: 500
  }
}, "Accept"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11,
    padding: '5px 10px',
    background: t.panel,
    color: t.text,
    border: `1px solid ${t.border}`,
    borderRadius: 5
  }
}, "Snapshot"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11,
    padding: '5px 10px',
    color: t.textMute
  }
}, "Keep current"))))), React.createElement("div", {
  style: {
    padding: '12px 18px',
    borderTop: `1px solid ${t.borderSoft}`,
    display: 'flex',
    alignItems: 'center',
    gap: 8
  }
}, React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11.5,
    color: t.textMute
  }
}, "Snapshot all"), React.createElement("div", {
  style: {
    flex: 1
  }
}), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 12,
    color: t.text,
    padding: '7px 14px',
    border: `1px solid ${t.border}`,
    borderRadius: 6
  }
}, "Close"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 12,
    color: '#fff',
    background: t.accent,
    padding: '7px 14px',
    borderRadius: 6,
    fontWeight: 500
  }
}, "Accept all 4")));
const DriftInspector = () => React.createElement(React.Fragment, null, React.createElement("div", {
  style: {
    padding: '14px 16px',
    borderBottom: `1px solid ${t.borderSoft}`
  }
}, React.createElement(Caps, {
  t: t
}, "Page \xB7 Products spread"), React.createElement("div", {
  style: {
    fontSize: 14,
    fontWeight: 600,
    marginTop: 2
  }
}, "Hands \xB7 Page 04")), React.createElement(InspectorGroup, {
  t: t,
  title: "This page is affected"
}, React.createElement("div", {
  style: {
    fontSize: 11,
    color: t.textMute,
    lineHeight: 1.5
  }
}, React.createElement("span", {
  style: {
    color: t.text,
    fontWeight: 500
  }
}, "3 bindings"), " on this page reference fields that just changed."), React.createElement("div", {
  style: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    marginTop: 6
  }
}, [{
  p: 'Cedar Mist',
  f: 'price'
}, {
  p: 'Lavender Salt',
  f: 'price'
}, {
  p: 'Sage No. 3',
  f: 'name'
}].map(x => React.createElement("div", {
  key: x.p + x.f,
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 11
  }
}, React.createElement("div", {
  style: {
    width: 6,
    height: 6,
    borderRadius: 999,
    background: t.warn
  }
}), React.createElement("span", {
  style: {
    fontStyle: 'italic',
    fontFamily: t.serif
  }
}, x.p), React.createElement(Caps, {
  t: t
}, x.f))))), React.createElement(InspectorGroup, {
  t: t,
  title: "Catalog policy"
}, React.createElement(InspectorRow, {
  t: t,
  label: "Default"
}, React.createElement(Segmented, {
  t: t,
  options: ['Live', 'Notify', 'Frozen'],
  value: "Notify"
})), React.createElement("div", {
  style: {
    fontSize: 10.5,
    color: t.textMute,
    lineHeight: 1.45
  }
}, "Notify means changes pause until you review. Live applies them silently. Frozen never applies.")));
const ScrBindDrift = () => React.createElement(BindShell, {
  tab: "pages",
  banner: React.createElement(DriftBanner, null),
  canvasContent: React.createElement(PaperCanvas, {
    dim: true
  }, React.createElement(HandsGrid, null), React.createElement(DriftDrawer, null)),
  inspectorContent: React.createElement(DriftInspector, null)
});
const BrokenBindingChip = () => React.createElement("div", {
  style: {
    position: 'absolute',
    top: 158,
    left: 60,
    background: t.panel,
    border: `1px solid #e6b9b9`,
    borderRadius: 8,
    padding: '10px 12px',
    width: 240,
    boxShadow: '0 8px 24px rgba(60,52,30,0.14)',
    zIndex: 8
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6
  }
}, React.createElement("svg", {
  width: "14",
  height: "14",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "#c43d3d",
  strokeWidth: "2"
}, React.createElement("circle", {
  cx: "12",
  cy: "12",
  r: "9"
}), React.createElement("line", {
  x1: "12",
  y1: "8",
  x2: "12",
  y2: "13"
}), React.createElement("line", {
  x1: "12",
  y1: "16",
  x2: "12.01",
  y2: "16"
})), React.createElement(Caps, {
  t: t,
  color: "#c43d3d"
}, "Broken binding")), React.createElement("div", {
  style: {
    fontSize: 11,
    color: t.text,
    lineHeight: 1.45
  }
}, "Field ", React.createElement("span", {
  style: {
    fontFamily: t.mono,
    background: '#fceaea',
    padding: '1px 5px',
    borderRadius: 3,
    color: '#9a3a3a'
  }
}, "product[2].name"), " was removed from Database."), React.createElement("div", {
  style: {
    display: 'flex',
    gap: 6,
    marginTop: 10,
    flexWrap: 'wrap'
  }
}, React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11,
    padding: '5px 9px',
    background: t.accent,
    color: '#fff',
    borderRadius: 5,
    fontWeight: 500
  }
}, "Bind to\u2026"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11,
    padding: '5px 9px',
    background: t.panel,
    color: t.text,
    border: `1px solid ${t.border}`,
    borderRadius: 5
  }
}, "Make static"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11,
    padding: '5px 9px',
    color: t.textMute
  }
}, "Remove")));
const LifecycleInspector = () => {
  const state = (icon, color, label, desc, sel) => React.createElement("div", {
    style: {
      padding: '10px 11px',
      borderRadius: 7,
      background: sel ? t.accentSoft : t.panel,
      border: `1px solid ${sel ? t.accent : t.borderSoft}`,
      cursor: 'pointer',
      display: 'flex',
      gap: 9,
      alignItems: 'flex-start'
    }
  }, React.createElement("div", {
    style: {
      width: 24,
      height: 24,
      borderRadius: 5,
      background: sel ? t.accent : t.panelMute,
      display: 'grid',
      placeItems: 'center',
      flexShrink: 0
    }
  }, icon(sel ? '#fff' : color)), React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, React.createElement("div", {
    style: {
      fontSize: 12,
      fontWeight: 500,
      color: t.text
    }
  }, label), React.createElement("div", {
    style: {
      fontSize: 10.5,
      color: t.textMute,
      marginTop: 2,
      lineHeight: 1.45
    }
  }, desc)));
  return React.createElement(React.Fragment, null, React.createElement("div", {
    style: {
      padding: '14px 16px',
      borderBottom: `1px solid ${t.borderSoft}`
    }
  }, React.createElement(Caps, {
    t: t
  }, "Free element \xB7 title"), React.createElement("div", {
    style: {
      fontSize: 14,
      fontWeight: 600,
      marginTop: 2,
      fontFamily: t.serif,
      fontStyle: 'italic'
    }
  }, "Cedar Mist"), React.createElement("div", {
    style: {
      marginTop: 8
    }
  }, React.createElement(Pill, {
    t: t,
    tone: "accent"
  }, React.createElement("svg", {
    width: "9",
    height: "9",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: t.accent,
    strokeWidth: "2.5"
  }, React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "10"
  }), React.createElement("path", {
    d: "M9 12l2 2 4-4"
  })), React.createElement("span", {
    style: {
      marginLeft: 2
    }
  }, "Bound \xB7 live"))), React.createElement("div", {
    style: {
      fontSize: 10.5,
      fontFamily: t.mono,
      color: t.textMute,
      marginTop: 8,
      padding: '5px 7px',
      background: t.panelMute,
      borderRadius: 4,
      wordBreak: 'break-all'
    }
  }, "product[0].name")), React.createElement(InspectorGroup, {
    t: t,
    title: "Lifecycle"
  }, React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 6
    }
  }, state(c => React.createElement("svg", {
    width: "13",
    height: "13",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: c,
    strokeWidth: "2"
  }, React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "9"
  }), React.createElement("path", {
    d: "M9 12l2 2 4-4"
  })), t.accent, 'Live (current)', 'Text updates whenever the Database changes.', true), state(c => React.createElement("svg", {
    width: "13",
    height: "13",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: c,
    strokeWidth: "2"
  }, React.createElement("path", {
    d: "M12 2v20M2 12h20M5 5l14 14M19 5L5 19"
  })), '#3d83c4', 'Freeze', 'Keep the binding but stop auto-updating. Manual sync only.'), state(c => React.createElement("svg", {
    width: "13",
    height: "13",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: c,
    strokeWidth: "2",
    strokeLinecap: "round"
  }, React.createElement("path", {
    d: "M9 11v4M15 9v4M9 7h6a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM3 9h2M3 15h2M19 9h2M19 15h2"
  })), '#888070', 'Unbind', 'Keep "Cedar Mist" as static text. No future updates.'), state(c => React.createElement("svg", {
    width: "13",
    height: "13",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: c,
    strokeWidth: "2"
  }, React.createElement("polyline", {
    points: "23 4 23 10 17 10"
  }), React.createElement("polyline", {
    points: "1 20 1 14 7 14"
  }), React.createElement("path", {
    d: "M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"
  })), '#888070', 'Re-bind to…', 'Pick a different field from the Database.'))));
};
const ScrBindLifecycle = () => React.createElement(BindShell, {
  tab: "content",
  canvasContent: React.createElement(PaperCanvas, {
    toolbarMid: "Hands \xB7 Products spread \xB7 1 broken"
  }, React.createElement(HandsGrid, {
    brokenIdx: 2
  }), React.createElement(BrokenBindingChip, null)),
  inspectorContent: React.createElement(LifecycleInspector, null)
});
Object.assign(window, {
  ScrBindBatch,
  ScrBindComputed,
  ScrBindDrift,
  ScrBindLifecycle
});
})();

/* === variants/scr-onboarding.jsx === */
(function(){
const onbT = rcLT;
const ObTopBar = ({
  step
}) => React.createElement("div", {
  style: {
    height: 56,
    flexShrink: 0,
    background: onbT.panel,
    borderBottom: `1px solid ${onbT.border}`,
    display: 'flex',
    alignItems: 'center',
    padding: '0 20px',
    gap: 18,
    fontFamily: onbT.font
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 9
  }
}, React.createElement("div", {
  style: {
    width: 22,
    height: 22,
    background: onbT.text,
    borderRadius: 5,
    position: 'relative'
  }
}, React.createElement("div", {
  style: {
    position: 'absolute',
    inset: 5,
    background: onbT.accent,
    borderRadius: 1
  }
})), React.createElement("div", {
  style: {
    fontSize: 14,
    fontWeight: 600,
    letterSpacing: '-0.01em'
  }
}, "Produlog")), React.createElement("div", {
  style: {
    flex: 1,
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10
  }
}, ['Source', 'Map', 'Review', 'Template', 'Done'].map((label, i) => React.createElement("div", {
  key: label,
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 10
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 7
  }
}, React.createElement("div", {
  style: {
    width: 18,
    height: 18,
    borderRadius: 999,
    border: `1.5px solid ${i <= step ? onbT.accent : onbT.border}`,
    background: i < step ? onbT.accent : i === step ? onbT.panel : 'transparent',
    display: 'grid',
    placeItems: 'center',
    color: i === step ? onbT.accent : '#fff',
    fontSize: 9.5,
    fontWeight: 600,
    fontFamily: onbT.mono
  }
}, i < step ? '✓' : i === step ? i + 1 : i + 1), React.createElement("div", {
  style: {
    fontSize: 11.5,
    color: i === step ? onbT.text : onbT.textMute,
    fontWeight: i === step ? 500 : 400
  }
}, label)), i < 4 && React.createElement("div", {
  style: {
    width: 24,
    height: 1,
    background: i < step ? onbT.accent : onbT.borderSoft
  }
})))), React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 10
  }
}, React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11.5,
    color: onbT.textMute
  }
}, "Save & exit"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11.5,
    color: onbT.text,
    padding: '6px 12px',
    border: `1px solid ${onbT.border}`,
    borderRadius: 6
  }
}, "Need help?")));
const ObWrap = ({
  step,
  children
}) => React.createElement("div", {
  style: {
    width: '100%',
    height: '100%',
    background: onbT.bg,
    color: onbT.text,
    fontFamily: onbT.font,
    display: 'flex',
    flexDirection: 'column'
  }
}, React.createElement(ObTopBar, {
  step: step
}), React.createElement("div", {
  style: {
    flex: 1,
    overflow: 'auto',
    display: 'flex',
    justifyContent: 'center'
  }
}, React.createElement("div", {
  style: {
    width: '100%',
    maxWidth: 1080,
    padding: '40px 32px'
  }
}, children)));
const ObHeading = ({
  pre,
  title,
  sub
}) => React.createElement("div", {
  style: {
    marginBottom: 28
  }
}, pre && React.createElement(Caps, {
  t: onbT
}, pre), React.createElement("div", {
  style: {
    fontFamily: onbT.serif,
    fontSize: 38,
    fontStyle: 'italic',
    letterSpacing: '-0.025em',
    marginTop: 6,
    color: onbT.text,
    lineHeight: 1.1
  }
}, title), sub && React.createElement("div", {
  style: {
    fontSize: 14,
    color: onbT.textMute,
    marginTop: 10,
    lineHeight: 1.55,
    maxWidth: 560
  }
}, sub));
const SourceCard = ({
  icon,
  label,
  sub,
  accent,
  time,
  primary
}) => React.createElement("div", {
  style: {
    background: onbT.panel,
    border: primary ? `1.5px solid ${onbT.accent}` : `1px solid ${onbT.border}`,
    borderRadius: 10,
    padding: 18,
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    height: 178,
    position: 'relative',
    boxShadow: primary ? `0 8px 24px rgba(124, 92, 255, 0.10)` : 'none'
  }
}, primary && React.createElement("div", {
  style: {
    position: 'absolute',
    top: -10,
    left: 14,
    background: onbT.accent,
    color: '#fff',
    fontSize: 9.5,
    fontFamily: onbT.mono,
    padding: '3px 8px',
    borderRadius: 4,
    letterSpacing: '0.04em'
  }
}, "FASTEST"), React.createElement("div", {
  style: {
    width: 40,
    height: 40,
    borderRadius: 8,
    background: accent || onbT.panelMute,
    display: 'grid',
    placeItems: 'center'
  }
}, icon), React.createElement("div", null, React.createElement("div", {
  style: {
    fontSize: 14.5,
    fontWeight: 600,
    color: onbT.text
  }
}, label), React.createElement("div", {
  style: {
    fontSize: 11.5,
    color: onbT.textMute,
    marginTop: 3,
    lineHeight: 1.45
  }
}, sub)), React.createElement("div", {
  style: {
    marginTop: 'auto',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    fontSize: 10.5,
    fontFamily: onbT.mono,
    color: onbT.textDim
  }
}, React.createElement("span", null, "~ ", time), React.createElement("span", {
  style: {
    color: onbT.text
  }
}, "\u2192")));
const ScrObSource = () => React.createElement(ObWrap, {
  step: 0
}, React.createElement(ObHeading, {
  pre: "Welcome to Produlog \xB7 Atelier Studio",
  title: "Where are your products today?",
  sub: "Bring them in once. Produlog keeps your data, images, and brand in sync \u2014 so every catalog you make stays current automatically."
}), React.createElement("div", {
  style: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: 14,
    marginBottom: 24
  }
}, React.createElement(SourceCard, {
  primary: true,
  time: "2 min",
  accent: "#e8f0e8",
  label: "CSV or Excel",
  sub: "Drop a spreadsheet \u2014 even messy. Smart column matching figures out the rest.",
  icon: React.createElement("svg", {
    width: "22",
    height: "22",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "#3a8a4a",
    strokeWidth: "1.8",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }, React.createElement("path", {
    d: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"
  }), React.createElement("polyline", {
    points: "14 2 14 8 20 8"
  }), React.createElement("path", {
    d: "M9 13h6M9 17h6M9 9h2"
  }))
}), React.createElement(SourceCard, {
  time: "3 min",
  accent: "#e6f0e6",
  label: "Shopify",
  sub: "Connect your store. Products and images come over automatically.",
  icon: React.createElement("div", {
    style: {
      width: 24,
      height: 24,
      borderRadius: 5,
      background: '#7ab55c',
      display: 'grid',
      placeItems: 'center',
      color: '#fff',
      fontWeight: 700,
      fontSize: 14,
      fontFamily: onbT.serif
    }
  }, "S")
}), React.createElement(SourceCard, {
  time: "3 min",
  accent: "#f0eae3",
  label: "Squarespace",
  sub: "Pull product catalog directly from your Squarespace commerce site.",
  icon: React.createElement("div", {
    style: {
      width: 24,
      height: 24,
      borderRadius: 5,
      background: '#222',
      display: 'grid',
      placeItems: 'center',
      color: '#fff',
      fontSize: 11,
      fontFamily: onbT.mono,
      fontWeight: 600
    }
  }, "Sq")
})), React.createElement("div", {
  style: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: 14,
    marginBottom: 28
  }
}, React.createElement(SourceCard, {
  time: "3 min",
  accent: "#f7e4d6",
  label: "Etsy",
  sub: "Connect your shop and import listings.",
  icon: React.createElement("div", {
    style: {
      width: 24,
      height: 24,
      borderRadius: 5,
      background: '#f1641e',
      display: 'grid',
      placeItems: 'center',
      color: '#fff',
      fontWeight: 700,
      fontSize: 13,
      fontFamily: onbT.serif
    }
  }, "E")
}), React.createElement(SourceCard, {
  time: "3 min",
  accent: "#e8e8f3",
  label: "WooCommerce",
  sub: "Pull from your WordPress store.",
  icon: React.createElement("div", {
    style: {
      width: 24,
      height: 24,
      borderRadius: 5,
      background: '#7f54b3',
      display: 'grid',
      placeItems: 'center',
      color: '#fff',
      fontWeight: 700,
      fontSize: 12
    }
  }, "W")
}), React.createElement(SourceCard, {
  time: "3 min",
  accent: "#dfe9f7",
  label: "Airtable",
  sub: "Link a base. Two-way sync.",
  icon: React.createElement("div", {
    style: {
      width: 24,
      height: 24,
      borderRadius: 5,
      background: '#ffbf00',
      display: 'grid',
      placeItems: 'center',
      color: '#000',
      fontWeight: 700,
      fontSize: 11
    }
  }, "At")
}), React.createElement(SourceCard, {
  time: "20 min",
  accent: onbT.panelMute,
  label: "Start blank",
  sub: "Add products one by one. Best for under 10 items.",
  icon: React.createElement("svg", {
    width: "22",
    height: "22",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: onbT.textMute,
    strokeWidth: "1.8",
    strokeLinecap: "round"
  }, React.createElement("path", {
    d: "M12 5v14M5 12h14"
  }))
})), React.createElement("div", {
  style: {
    padding: '14px 18px',
    background: onbT.accentSoft,
    borderRadius: 8,
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    fontSize: 12.5,
    color: onbT.text
  }
}, React.createElement("svg", {
  width: "18",
  height: "18",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: onbT.accent,
  strokeWidth: "2"
}, React.createElement("path", {
  d: "M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"
}), React.createElement("polyline", {
  points: "3.27 6.96 12 12.01 20.73 6.96"
}), React.createElement("line", {
  x1: "12",
  y1: "22.08",
  x2: "12",
  y2: "12"
})), React.createElement("div", {
  style: {
    flex: 1
  }
}, React.createElement("strong", null, "Multiple sources? No problem."), " You can add a second source any time. Produlog dedupes by SKU.")));
const CsvCell = ({
  children,
  w,
  dim,
  mono,
  accent
}) => React.createElement("div", {
  style: {
    padding: '7px 10px',
    width: w,
    flexShrink: 0,
    fontSize: 11,
    fontFamily: mono ? onbT.mono : onbT.font,
    color: accent ? onbT.accent : dim ? onbT.textDim : onbT.text,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap'
  }
}, children);
const CsvHeader = ({
  children,
  w,
  mapped,
  conf
}) => React.createElement("div", {
  style: {
    width: w,
    padding: '8px 10px',
    background: onbT.panelMute,
    borderRight: `1px solid ${onbT.borderSoft}`,
    flexShrink: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: 4
  }
}, React.createElement("div", {
  style: {
    fontSize: 10,
    fontFamily: onbT.mono,
    color: onbT.textMute,
    textTransform: 'uppercase',
    letterSpacing: '0.05em'
  }
}, children), mapped && React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    padding: '3px 6px',
    background: conf === 'high' ? '#eaf5ec' : conf === 'med' ? '#fdf4d7' : '#fceaea',
    color: conf === 'high' ? '#2d6c3d' : conf === 'med' ? '#8a6f10' : '#9a3a3a',
    borderRadius: 4,
    fontSize: 10,
    fontFamily: onbT.mono
  }
}, React.createElement("span", {
  style: {
    width: 5,
    height: 5,
    borderRadius: 999,
    background: conf === 'high' ? '#3a8a4a' : conf === 'med' ? '#c8941f' : '#c43d3d'
  }
}), "\u2192 ", mapped));
const ScrObMap = () => {
  const cols = [{
    src: 'product_name',
    w: 130,
    mapped: 'product.name',
    conf: 'high'
  }, {
    src: 'sku_code',
    w: 100,
    mapped: 'product.sku',
    conf: 'high'
  }, {
    src: 'list_price_usd',
    w: 110,
    mapped: 'product.price',
    conf: 'high'
  }, {
    src: 'category',
    w: 90,
    mapped: 'product.category',
    conf: 'high'
  }, {
    src: 'short_desc',
    w: 180,
    mapped: 'product.description',
    conf: 'med'
  }, {
    src: 'inventory',
    w: 80,
    mapped: null,
    conf: null
  }, {
    src: 'img_url_1',
    w: 140,
    mapped: 'product.image_primary',
    conf: 'high'
  }];
  const rows = [['Cedar Mist', 'HND-0421', '24.00', 'Hands', 'Forest air after rain — a hand soap…', '128', 'cdn.atelier.../cedar-mist-01.jpg'], ['Lavender Salt', 'BDY-0203', '32.00', 'Body', 'Coarse bath salts steeped in lavender oil.', '64', 'cdn.atelier.../lav-salt-01.jpg'], ['Sage No. 3', 'HND-0418', '28.00', 'Hands', 'Bright kitchen herb soap.', '212', 'cdn.atelier.../sage-no3-01.jpg'], ['Oat Milk Bar', 'BDY-0301', '14.00', 'Body', 'Creamy bar with rolled oats.', '450', 'cdn.atelier.../oat-bar-01.jpg'], ['Wild Iris', 'HAR-0107', '36.00', 'Hair', 'Dry shampoo with iris.', '88', 'cdn.atelier.../wild-iris-01.jpg']];
  return React.createElement(ObWrap, {
    step: 1
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      marginBottom: 22,
      gap: 24
    }
  }, React.createElement("div", null, React.createElement(Caps, {
    t: onbT
  }, "products.csv \xB7 312 rows \xB7 7 columns"), React.createElement("div", {
    style: {
      fontFamily: onbT.serif,
      fontSize: 30,
      fontStyle: 'italic',
      letterSpacing: '-0.02em',
      marginTop: 4,
      color: onbT.text
    }
  }, "We figured out 6 of 7 columns"), React.createElement("div", {
    style: {
      fontSize: 13,
      color: onbT.textMute,
      marginTop: 6,
      maxWidth: 520,
      lineHeight: 1.5
    }
  }, "Glance through. Drag a column header to remap it, or leave the unmapped one as-is \u2014 you can add it as a custom field later.")), React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 6,
      alignItems: 'flex-end',
      flexShrink: 0
    }
  }, React.createElement(Pill, {
    t: onbT,
    tone: "ok"
  }, React.createElement("span", {
    style: {
      width: 6,
      height: 6,
      borderRadius: 999,
      background: '#3a8a4a'
    }
  }), " 6 high confidence"), React.createElement(Pill, {
    t: onbT
  }, React.createElement("span", {
    style: {
      width: 6,
      height: 6,
      borderRadius: 999,
      background: '#c8941f'
    }
  }), " 1 medium"), React.createElement(Pill, {
    t: onbT
  }, React.createElement("span", {
    style: {
      width: 6,
      height: 6,
      borderRadius: 999,
      background: onbT.textDim
    }
  }), " 1 unmapped"))), React.createElement("div", {
    style: {
      background: onbT.panel,
      border: `1px solid ${onbT.border}`,
      borderRadius: 8,
      overflow: 'hidden',
      marginBottom: 18
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      borderBottom: `1px solid ${onbT.border}`
    }
  }, cols.map(c => React.createElement(CsvHeader, {
    key: c.src,
    w: c.w,
    mapped: c.mapped,
    conf: c.conf
  }, c.src))), rows.map((row, i) => React.createElement("div", {
    key: i,
    style: {
      display: 'flex',
      borderBottom: i < rows.length - 1 ? `1px solid ${onbT.borderSoft}` : 'none'
    }
  }, row.map((val, j) => React.createElement(CsvCell, {
    key: j,
    w: cols[j].w,
    mono: j === 1 || j === 6,
    dim: cols[j].mapped == null
  }, val)))), React.createElement("div", {
    style: {
      padding: '8px 10px',
      fontSize: 10.5,
      color: onbT.textDim,
      fontFamily: onbT.mono,
      background: onbT.panelMute,
      textAlign: 'center'
    }
  }, "\u2026 307 more rows")), React.createElement("div", {
    style: {
      display: 'flex',
      gap: 14,
      padding: '14px 16px',
      background: onbT.panel,
      border: `1px solid ${onbT.borderSoft}`,
      borderRadius: 8,
      marginBottom: 20
    }
  }, React.createElement("div", {
    style: {
      width: 28,
      height: 28,
      borderRadius: 6,
      background: onbT.panelMute,
      display: 'grid',
      placeItems: 'center',
      flexShrink: 0
    }
  }, React.createElement("svg", {
    width: "14",
    height: "14",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: onbT.textMute,
    strokeWidth: "2"
  }, React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "9"
  }), React.createElement("line", {
    x1: "12",
    y1: "8",
    x2: "12",
    y2: "12"
  }), React.createElement("line", {
    x1: "12",
    y1: "16",
    x2: "12.01",
    y2: "16"
  }))), React.createElement("div", {
    style: {
      flex: 1
    }
  }, React.createElement("div", {
    style: {
      fontSize: 12.5,
      fontWeight: 600
    }
  }, "What should we do with ", React.createElement("span", {
    style: {
      fontFamily: onbT.mono
    }
  }, "inventory"), "?"), React.createElement("div", {
    style: {
      fontSize: 11.5,
      color: onbT.textMute,
      marginTop: 4
    }
  }, "It looks like stock levels. Catalogs don't usually show inventory, but you can keep it as a custom field for filtering (\"only show in-stock\").")), React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8,
      alignItems: 'center'
    }
  }, React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      fontSize: 11.5,
      padding: '5px 10px',
      border: `1px solid ${onbT.border}`,
      borderRadius: 5
    }
  }, "Skip"), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      fontSize: 11.5,
      padding: '5px 10px',
      background: onbT.text,
      color: onbT.panel,
      borderRadius: 5
    }
  }, "Keep as custom"))), React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between'
    }
  }, React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      fontSize: 12,
      color: onbT.textMute
    }
  }, "\u2190 Back"), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      fontSize: 13,
      fontWeight: 500,
      color: '#fff',
      background: onbT.accent,
      padding: '10px 22px',
      borderRadius: 7
    }
  }, "Continue \xB7 Import 312 products \u2192")));
};
const CategoryCard = ({
  name,
  count,
  hue,
  sample
}) => React.createElement("div", {
  style: {
    background: onbT.panel,
    border: `1px solid ${onbT.border}`,
    borderRadius: 10,
    padding: 16,
    display: 'flex',
    flexDirection: 'column',
    gap: 12
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between'
  }
}, React.createElement("div", {
  style: {
    fontFamily: onbT.serif,
    fontSize: 18,
    fontStyle: 'italic'
  }
}, name), React.createElement("div", {
  style: {
    fontFamily: onbT.mono,
    fontSize: 11,
    color: onbT.textMute
  }
}, count, " products")), React.createElement("div", {
  style: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: 4
  }
}, Array.from({
  length: 8
}).map((_, i) => React.createElement("div", {
  key: i,
  style: {
    aspectRatio: '1',
    background: `oklch(${0.78 - i % 3 * 0.04} 0.06 ${hue + i * 8})`,
    backgroundImage: 'repeating-linear-gradient(135deg, rgba(0,0,0,.04) 0 1px, transparent 1px 6px)'
  }
}))), React.createElement("div", {
  style: {
    fontSize: 10.5,
    color: onbT.textMute,
    fontFamily: onbT.mono
  }
}, sample));
const Stat = ({
  value,
  label,
  accent
}) => React.createElement("div", {
  style: {
    flex: 1,
    padding: '14px 18px',
    background: onbT.panel,
    border: `1px solid ${onbT.border}`,
    borderRadius: 8
  }
}, React.createElement("div", {
  style: {
    fontFamily: onbT.serif,
    fontSize: 32,
    fontStyle: 'italic',
    letterSpacing: '-0.02em',
    color: accent || onbT.text,
    lineHeight: 1
  }
}, value), React.createElement("div", {
  style: {
    fontSize: 11,
    color: onbT.textMute,
    marginTop: 6,
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
    fontFamily: onbT.mono
  }
}, label));
const ScrObReview = () => React.createElement(ObWrap, {
  step: 2
}, React.createElement("div", {
  style: {
    marginBottom: 26
  }
}, React.createElement(Caps, {
  t: onbT
}, "Import complete \xB7 4 seconds"), React.createElement("div", {
  style: {
    fontFamily: onbT.serif,
    fontSize: 42,
    fontStyle: 'italic',
    letterSpacing: '-0.025em',
    marginTop: 6,
    color: onbT.text,
    lineHeight: 1.05
  }
}, "Looking good, Mira."), React.createElement("div", {
  style: {
    fontSize: 14,
    color: onbT.textMute,
    marginTop: 10,
    maxWidth: 600,
    lineHeight: 1.55
  }
}, "We found ", React.createElement("strong", {
  style: {
    color: onbT.text
  }
}, "312 products across 4 categories"), ". Images are linked, prices are clean. Here's a snapshot of your workspace.")), React.createElement("div", {
  style: {
    display: 'flex',
    gap: 12,
    marginBottom: 22
  }
}, React.createElement(Stat, {
  value: "312",
  label: "Products"
}), React.createElement(Stat, {
  value: "4",
  label: "Categories"
}), React.createElement(Stat, {
  value: "287",
  label: "Images linked"
}), React.createElement(Stat, {
  value: "25",
  accent: onbT.warn,
  label: "Missing images"
})), React.createElement(Caps, {
  t: onbT,
  style: {
    marginBottom: 12
  }
}, "Categories"), React.createElement("div", {
  style: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: 12,
    marginBottom: 22
  }
}, React.createElement(CategoryCard, {
  name: "Hands",
  count: 47,
  hue: 30,
  sample: "Cedar Mist, Sage No. 3, \u2026"
}), React.createElement(CategoryCard, {
  name: "Body",
  count: 89,
  hue: 280,
  sample: "Lavender Salt, Oat Bar, \u2026"
}), React.createElement(CategoryCard, {
  name: "Hair",
  count: 31,
  hue: 260,
  sample: "Wild Iris, Birch Tonic, \u2026"
}), React.createElement(CategoryCard, {
  name: "Home",
  count: 145,
  hue: 130,
  sample: "Linden Candle, Pine Spray, \u2026"
})), React.createElement("div", {
  style: {
    padding: '16px 20px',
    background: '#fdf6e3',
    borderRadius: 10,
    display: 'flex',
    alignItems: 'flex-start',
    gap: 14,
    marginBottom: 26
  }
}, React.createElement("div", {
  style: {
    width: 32,
    height: 32,
    borderRadius: 7,
    background: '#f0d36a',
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0
  }
}, React.createElement("svg", {
  width: "16",
  height: "16",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "#8a6f10",
  strokeWidth: "2",
  strokeLinecap: "round"
}, React.createElement("circle", {
  cx: "12",
  cy: "12",
  r: "10"
}), React.createElement("path", {
  d: "M12 16v-4M12 8h.01"
}))), React.createElement("div", {
  style: {
    flex: 1
  }
}, React.createElement("div", {
  style: {
    fontSize: 13,
    fontWeight: 600,
    color: '#5a4708'
  }
}, "25 products are missing photos"), React.createElement("div", {
  style: {
    fontSize: 11.5,
    color: '#7a5d0d',
    marginTop: 4,
    lineHeight: 1.5
  }
}, "We can use placeholders for now, or you can ", React.createElement("strong", null, "upload a phone photo of each product"), " and Produlog's AI will clean them into studio shots. Either way \u2014 let's get your first catalog up first.")), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11.5,
    color: '#5a4708',
    padding: '6px 10px',
    flexShrink: 0
  }
}, "I'll do this later")), React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between'
  }
}, React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 12,
    color: onbT.textMute
  }
}, "\u2190 Back"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 14,
    fontWeight: 500,
    color: '#fff',
    background: onbT.accent,
    padding: '12px 26px',
    borderRadius: 7
  }
}, "Pick a template \u2192")));
const TplPreview = ({
  kind,
  hue = 30
}) => {
  const paper = onbT.paper;
  if (kind === 'editorial') {
    return React.createElement("svg", {
      viewBox: "0 0 200 130",
      style: {
        width: '100%',
        display: 'block'
      }
    }, React.createElement("rect", {
      width: "200",
      height: "130",
      fill: paper
    }), React.createElement("rect", {
      x: "10",
      y: "10",
      width: "84",
      height: "110",
      fill: `oklch(0.78 0.06 ${hue})`
    }), React.createElement("text", {
      x: "104",
      y: "32",
      fontFamily: "Georgia",
      fontStyle: "italic",
      fontSize: "12",
      fill: onbT.text
    }, "Cedar Mist"), React.createElement("line", {
      x1: "104",
      y1: "40",
      x2: "186",
      y2: "40",
      stroke: onbT.textDim,
      strokeWidth: "0.5"
    }), React.createElement("text", {
      x: "104",
      y: "52",
      fontFamily: "monospace",
      fontSize: "6",
      fill: onbT.textMute
    }, "HANDS \xB7 $24"), React.createElement("rect", {
      x: "104",
      y: "62",
      width: "82",
      height: "2",
      fill: onbT.textDim,
      opacity: "0.5"
    }), React.createElement("rect", {
      x: "104",
      y: "68",
      width: "76",
      height: "2",
      fill: onbT.textDim,
      opacity: "0.5"
    }), React.createElement("rect", {
      x: "104",
      y: "74",
      width: "68",
      height: "2",
      fill: onbT.textDim,
      opacity: "0.5"
    }));
  }
  if (kind === 'grid') {
    return React.createElement("svg", {
      viewBox: "0 0 200 130",
      style: {
        width: '100%',
        display: 'block'
      }
    }, React.createElement("rect", {
      width: "200",
      height: "130",
      fill: paper
    }), Array.from({
      length: 6
    }).map((_, i) => {
      const x = 12 + i % 3 * 60;
      const y = 14 + Math.floor(i / 3) * 56;
      return React.createElement("g", {
        key: i
      }, React.createElement("rect", {
        x: x,
        y: y,
        width: "50",
        height: "36",
        fill: `oklch(0.78 0.06 ${hue + i * 20})`
      }), React.createElement("text", {
        x: x,
        y: y + 46,
        fontFamily: "Georgia",
        fontStyle: "italic",
        fontSize: "5",
        fill: onbT.text
      }, "Cedar Mist"), React.createElement("text", {
        x: x,
        y: y + 52,
        fontFamily: "monospace",
        fontSize: "4",
        fill: onbT.textMute
      }, "$24"));
    }));
  }
  if (kind === 'lookbook') {
    return React.createElement("svg", {
      viewBox: "0 0 200 130",
      style: {
        width: '100%',
        display: 'block'
      }
    }, React.createElement("rect", {
      width: "200",
      height: "130",
      fill: `oklch(0.72 0.07 ${hue})`
    }), React.createElement("text", {
      x: "14",
      y: "118",
      fontFamily: "Georgia",
      fontStyle: "italic",
      fontSize: "14",
      fill: "#fff"
    }, "Spring '26"), React.createElement("text", {
      x: "14",
      y: "12",
      fontFamily: "monospace",
      fontSize: "5",
      fill: "#fff",
      opacity: "0.7"
    }, "ATELIER"));
  }
  if (kind === 'magazine') {
    return React.createElement("svg", {
      viewBox: "0 0 200 130",
      style: {
        width: '100%',
        display: 'block'
      }
    }, React.createElement("rect", {
      width: "200",
      height: "130",
      fill: paper
    }), React.createElement("rect", {
      width: "100",
      height: "130",
      fill: `oklch(0.76 0.07 ${hue})`
    }), React.createElement("text", {
      x: "108",
      y: "22",
      fontFamily: "Georgia",
      fontStyle: "italic",
      fontSize: "11",
      fill: onbT.text
    }, "The Spring"), React.createElement("text", {
      x: "108",
      y: "34",
      fontFamily: "Georgia",
      fontStyle: "italic",
      fontSize: "11",
      fill: onbT.text
    }, "Edit"), [44, 50, 56, 62, 68, 74, 80, 86].map((y, i) => React.createElement("rect", {
      key: i,
      x: "108",
      y: y,
      width: 70 - i * 3,
      height: "1.5",
      fill: onbT.textDim,
      opacity: "0.6"
    })));
  }
  if (kind === 'wholesale') {
    return React.createElement("svg", {
      viewBox: "0 0 200 130",
      style: {
        width: '100%',
        display: 'block'
      }
    }, React.createElement("rect", {
      width: "200",
      height: "130",
      fill: paper
    }), Array.from({
      length: 12
    }).map((_, i) => {
      const x = 10 + i % 4 * 47;
      const y = 12 + Math.floor(i / 4) * 35;
      return React.createElement("g", {
        key: i
      }, React.createElement("rect", {
        x: x,
        y: y,
        width: "42",
        height: "20",
        fill: `oklch(0.78 0.05 ${hue + i * 12})`
      }), React.createElement("text", {
        x: x,
        y: y + 28,
        fontFamily: "monospace",
        fontSize: "3.5",
        fill: onbT.textMute
      }, "HND-", 421 + i), React.createElement("text", {
        x: x + 24,
        y: y + 28,
        fontFamily: "monospace",
        fontSize: "3.5",
        fill: onbT.text
      }, "$", 24 + i));
    }));
  }
  return null;
};
const TplCard = ({
  name,
  kind,
  hue,
  pages,
  sel,
  badge
}) => React.createElement("div", {
  style: {
    background: onbT.panel,
    border: sel ? `2px solid ${onbT.accent}` : `1px solid ${onbT.border}`,
    borderRadius: 10,
    padding: sel ? 7 : 8,
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    boxShadow: sel ? `0 12px 30px rgba(124, 92, 255, 0.16)` : 'none',
    position: 'relative'
  }
}, badge && React.createElement("div", {
  style: {
    position: 'absolute',
    top: -8,
    right: 10,
    background: onbT.text,
    color: onbT.panel,
    fontSize: 9,
    fontFamily: onbT.mono,
    padding: '2px 7px',
    borderRadius: 3,
    letterSpacing: '0.04em'
  }
}, badge), React.createElement("div", {
  style: {
    borderRadius: 5,
    overflow: 'hidden',
    border: `1px solid ${onbT.borderSoft}`
  }
}, React.createElement(TplPreview, {
  kind: kind,
  hue: hue
})), React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '8px 4px 2px'
  }
}, React.createElement("div", null, React.createElement("div", {
  style: {
    fontSize: 12.5,
    fontWeight: 500,
    fontFamily: onbT.serif,
    fontStyle: 'italic'
  }
}, name), React.createElement("div", {
  style: {
    fontSize: 10,
    color: onbT.textMute,
    fontFamily: onbT.mono,
    marginTop: 1
  }
}, pages, " pages")), sel && React.createElement("div", {
  style: {
    width: 18,
    height: 18,
    borderRadius: 999,
    background: onbT.accent,
    display: 'grid',
    placeItems: 'center'
  }
}, React.createElement("svg", {
  width: "10",
  height: "10",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "#fff",
  strokeWidth: "3.5"
}, React.createElement("polyline", {
  points: "20 6 9 17 4 12"
})))));
const ScrObTemplate = () => React.createElement(ObWrap, {
  step: 3
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 24,
    marginBottom: 26
  }
}, React.createElement("div", null, React.createElement(Caps, {
  t: onbT
}, "Pick a template"), React.createElement("div", {
  style: {
    fontFamily: onbT.serif,
    fontSize: 34,
    fontStyle: 'italic',
    letterSpacing: '-0.025em',
    marginTop: 4,
    color: onbT.text
  }
}, "Previewed with your products."), React.createElement("div", {
  style: {
    fontSize: 13,
    color: onbT.textMute,
    marginTop: 8,
    maxWidth: 540,
    lineHeight: 1.55
  }
}, "Every preview below shows ", React.createElement("strong", null, "your real catalog"), ", not stock photos. Hover any template to flip through the spreads. You can switch later.")), React.createElement("div", {
  style: {
    display: 'flex',
    gap: 6,
    background: onbT.panel,
    border: `1px solid ${onbT.border}`,
    borderRadius: 7,
    padding: 4
  }
}, ['All 24', 'Recommended 5', 'Beauty', 'Lookbook', 'Wholesale'].map((c, i) => React.createElement("span", {
  key: c,
  style: {
    padding: '6px 11px',
    fontSize: 11,
    fontFamily: onbT.mono,
    background: i === 1 ? onbT.text : 'transparent',
    color: i === 1 ? onbT.panel : onbT.textMute,
    borderRadius: 4,
    cursor: 'pointer'
  }
}, c)))), React.createElement("div", {
  style: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: 14,
    marginBottom: 24
  }
}, React.createElement(TplCard, {
  name: "Editorial",
  kind: "editorial",
  hue: 30,
  pages: 16,
  sel: true,
  badge: "MATCH FOR ATELIER"
}), React.createElement(TplCard, {
  name: "Studio Grid",
  kind: "grid",
  hue: 30,
  pages: 12
}), React.createElement(TplCard, {
  name: "Lookbook",
  kind: "lookbook",
  hue: 280,
  pages: 20
}), React.createElement(TplCard, {
  name: "The Edit",
  kind: "magazine",
  hue: 130,
  pages: 24
}), React.createElement(TplCard, {
  name: "Wholesale",
  kind: "wholesale",
  hue: 30,
  pages: 8
}), React.createElement(TplCard, {
  name: "Catalogue No. 1",
  kind: "editorial",
  hue: 210,
  pages: 18
}), React.createElement(TplCard, {
  name: "Postcard set",
  kind: "grid",
  hue: 50,
  pages: 6
}), React.createElement(TplCard, {
  name: "Indigo zine",
  kind: "magazine",
  hue: 250,
  pages: 32
})), React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 16,
    padding: '14px 18px',
    background: onbT.panel,
    border: `1px solid ${onbT.border}`,
    borderRadius: 8,
    marginBottom: 22
  }
}, React.createElement("div", {
  style: {
    width: 70,
    height: 50,
    borderRadius: 4,
    overflow: 'hidden',
    border: `1px solid ${onbT.borderSoft}`,
    flexShrink: 0
  }
}, React.createElement(TplPreview, {
  kind: "editorial",
  hue: 30
})), React.createElement("div", {
  style: {
    flex: 1
  }
}, React.createElement("div", {
  style: {
    fontSize: 13,
    fontWeight: 500
  }
}, "Editorial \xB7 PT Serif + Geist \xB7 16 pages"), React.createElement("div", {
  style: {
    fontSize: 11.5,
    color: onbT.textMute,
    marginTop: 3,
    lineHeight: 1.5
  }
}, "Cover \xB7 Letter from founder \xB7 4 category openers \xB7 8 product spreads \xB7 Index \xB7 Back cover. Recommended for boutique skincare & beauty with strong photography.")), React.createElement("div", {
  style: {
    display: 'flex',
    gap: 8
  }
}, React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11.5,
    padding: '7px 12px',
    border: `1px solid ${onbT.border}`,
    borderRadius: 5
  }
}, "Preview full"))), React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between'
  }
}, React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 12,
    color: onbT.textMute
  }
}, "\u2190 Back"), React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 12
  }
}, React.createElement("div", {
  style: {
    fontSize: 11,
    color: onbT.textMute
  }
}, "Building your catalog takes ~ 8 seconds"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 14,
    fontWeight: 500,
    color: '#fff',
    background: onbT.accent,
    padding: '12px 26px',
    borderRadius: 7
  }
}, "Build my catalog \u2192"))));
const VoilaToast = () => React.createElement("div", {
  style: {
    position: 'absolute',
    top: 70,
    left: '50%',
    transform: 'translateX(-50%)',
    background: onbT.panel,
    border: `1px solid ${onbT.border}`,
    borderRadius: 10,
    boxShadow: '0 16px 50px rgba(60,52,30,0.18)',
    padding: '14px 20px',
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    zIndex: 20,
    maxWidth: 560
  }
}, React.createElement("div", {
  style: {
    width: 36,
    height: 36,
    borderRadius: 8,
    background: onbT.accent,
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0
  }
}, React.createElement("svg", {
  width: "18",
  height: "18",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "#fff",
  strokeWidth: "2.5",
  strokeLinecap: "round",
  strokeLinejoin: "round"
}, React.createElement("polyline", {
  points: "20 6 9 17 4 12"
}))), React.createElement("div", {
  style: {
    flex: 1
  }
}, React.createElement("div", {
  style: {
    fontSize: 13.5,
    fontWeight: 600,
    color: onbT.text
  }
}, "Voil\xE0 \xB7 your first catalog is ready"), React.createElement("div", {
  style: {
    fontSize: 11.5,
    color: onbT.textMute,
    marginTop: 3,
    lineHeight: 1.5
  }
}, "16 pages, 312 products, ready to print. Edit anything \u2014 it stays bound to your data.")), React.createElement("div", {
  style: {
    display: 'flex',
    gap: 8
  }
}, React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11.5,
    padding: '6px 11px',
    border: `1px solid ${onbT.border}`,
    borderRadius: 5
  }
}, "Take a tour"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11.5,
    padding: '6px 11px',
    background: onbT.text,
    color: onbT.panel,
    borderRadius: 5
  }
}, "Start editing")));
const VoilaPagesPanel = () => React.createElement("div", {
  style: {
    padding: '14px 16px'
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8
  }
}, React.createElement("div", null, React.createElement(Caps, {
  t: onbT
}, "Catalog"), React.createElement("div", {
  style: {
    fontSize: 13,
    fontWeight: 600,
    marginTop: 1,
    fontFamily: onbT.serif,
    fontStyle: 'italic'
  }
}, "Spring '26")), React.createElement(Pill, {
  t: onbT,
  tone: "accent"
}, "just built")), React.createElement("div", {
  style: {
    fontSize: 11,
    color: onbT.textMute,
    marginBottom: 14,
    lineHeight: 1.5
  }
}, "16 pages \xB7 312 products \xB7 Editorial template"), [{
  n: '01',
  label: 'Cover',
  hue: 30,
  kind: 'cover'
}, {
  n: '02',
  label: 'From Mira',
  hue: 30,
  kind: 'letter'
}, {
  n: '03',
  label: 'Hands · intro',
  hue: 110,
  kind: 'cat'
}, {
  n: '04',
  label: 'Hands · products',
  hue: 30,
  active: true,
  kind: 'grid'
}, {
  n: '05',
  label: 'Hands · products',
  hue: 30,
  kind: 'grid'
}, {
  n: '06',
  label: 'Body · intro',
  hue: 280,
  kind: 'cat'
}, {
  n: '07',
  label: 'Body · products',
  hue: 280,
  kind: 'grid'
}, {
  n: '08',
  label: 'Body · products',
  hue: 280,
  kind: 'grid'
}].map(p => React.createElement("div", {
  key: p.n,
  style: {
    padding: '7px 9px',
    borderRadius: 5,
    marginBottom: 2,
    background: p.active ? onbT.panelMute : 'transparent',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    cursor: 'pointer',
    border: p.active ? `1px solid ${onbT.borderSoft}` : '1px solid transparent'
  }
}, React.createElement("div", {
  style: {
    fontSize: 10,
    fontFamily: onbT.mono,
    color: onbT.textDim,
    width: 16
  }
}, p.n), React.createElement("div", {
  style: {
    width: 18,
    height: 24,
    background: p.kind === 'cover' ? onbT.bg : p.kind === 'cat' ? `oklch(0.78 0.05 ${p.hue})` : onbT.paper,
    border: `1px solid ${onbT.borderSoft}`,
    flexShrink: 0
  }
}), React.createElement("div", {
  style: {
    flex: 1,
    fontSize: 11.5
  }
}, p.label), p.active && React.createElement("div", {
  style: {
    width: 5,
    height: 5,
    borderRadius: 999,
    background: onbT.accent
  }
}))));
const VoilaCanvas = () => React.createElement("div", {
  style: {
    flex: 1,
    background: onbT.bg,
    position: 'relative',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column'
  }
}, React.createElement("div", {
  style: {
    height: 38,
    flexShrink: 0,
    borderBottom: `1px solid ${onbT.borderSoft}`,
    background: onbT.panel,
    display: 'flex',
    alignItems: 'center',
    padding: '0 14px',
    gap: 14,
    color: onbT.textMute,
    fontSize: 11.5
  }
}, React.createElement("span", {
  style: {
    fontFamily: onbT.mono,
    fontSize: 11
  }
}, "04 / 16 \xB7 Hands \xB7 products"), React.createElement("div", {
  style: {
    flex: 1
  }
}), React.createElement("span", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 5,
    color: '#3a8a4a',
    fontSize: 11
  }
}, React.createElement("span", {
  style: {
    width: 6,
    height: 6,
    borderRadius: 999,
    background: '#3a8a4a'
  }
}), "All synced")), React.createElement("div", {
  style: {
    flex: 1,
    display: 'grid',
    placeItems: 'center',
    overflow: 'hidden'
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    boxShadow: '0 18px 50px rgba(60,52,30,0.14)'
  }
}, React.createElement("div", {
  style: {
    width: 280,
    height: 380,
    background: `oklch(0.78 0.06 30)`,
    position: 'relative',
    overflow: 'hidden'
  }
}, React.createElement("div", {
  style: {
    position: 'absolute',
    inset: '20% 18% 30% 14%',
    background: '#c9a380',
    backgroundImage: 'repeating-linear-gradient(135deg, rgba(0,0,0,.04) 0 1px, transparent 1px 6px)'
  }
}), React.createElement("div", {
  style: {
    position: 'absolute',
    bottom: 30,
    left: 24,
    right: 24
  }
}, React.createElement("div", {
  style: {
    fontSize: 8,
    fontFamily: onbT.mono,
    color: '#fff',
    opacity: 0.6,
    letterSpacing: '0.1em',
    textTransform: 'uppercase'
  }
}, "Chapter Two"), React.createElement("div", {
  style: {
    fontFamily: onbT.serif,
    fontSize: 32,
    fontStyle: 'italic',
    color: '#fff',
    marginTop: 6,
    lineHeight: 1
  }
}, "Hands"), React.createElement("div", {
  style: {
    fontSize: 9.5,
    color: '#fff',
    opacity: 0.85,
    marginTop: 12,
    lineHeight: 1.55
  }
}, "Forty-seven small rituals, in oat, salt, sage and cedar. The objects you reach for fifty times a day."))), React.createElement("div", {
  style: {
    width: 280,
    height: 380,
    background: onbT.paper,
    padding: '32px 26px',
    display: 'flex',
    flexDirection: 'column'
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 16
  }
}, React.createElement("div", {
  style: {
    fontFamily: onbT.serif,
    fontSize: 9,
    fontStyle: 'italic',
    color: onbT.textMute
  }
}, "Hands \xB7 selected"), React.createElement("div", {
  style: {
    fontFamily: onbT.mono,
    fontSize: 7,
    color: onbT.textDim,
    letterSpacing: '0.1em'
  }
}, "04")), React.createElement("div", {
  style: {
    flex: 1,
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gridTemplateRows: 'repeat(3, 1fr)',
    gap: 10
  }
}, RC_PRODUCTS.slice(0, 6).map(p => React.createElement("div", {
  key: p.id
}, React.createElement("div", {
  style: {
    width: '100%',
    aspectRatio: '1',
    background: p.swatch,
    backgroundImage: 'repeating-linear-gradient(135deg, rgba(0,0,0,.04) 0 1px, transparent 1px 6px)',
    marginBottom: 4
  }
}), React.createElement("div", {
  style: {
    fontFamily: onbT.serif,
    fontSize: 9,
    fontStyle: 'italic'
  }
}, p.name), React.createElement("div", {
  style: {
    fontFamily: onbT.mono,
    fontSize: 6.5,
    color: onbT.textMute,
    marginTop: 1
  }
}, "$", p.price))))))));
const VoilaInspector = () => React.createElement(React.Fragment, null, React.createElement("div", {
  style: {
    padding: '14px 16px',
    borderBottom: `1px solid ${onbT.borderSoft}`
  }
}, React.createElement(Caps, {
  t: onbT
}, "Catalog"), React.createElement("div", {
  style: {
    fontSize: 14,
    fontWeight: 600,
    marginTop: 2
  }
}, "Spring '26")), React.createElement(InspectorGroup, {
  t: onbT,
  title: "What to do next"
}, React.createElement(Action, {
  n: 1,
  title: "Tweak the cover",
  sub: "Replace the headline image or change the title."
}), React.createElement(Action, {
  n: 2,
  title: "Add a letter from you",
  sub: "Personal note on page 2 makes catalogs feel handmade."
}), React.createElement(Action, {
  n: 3,
  title: "Upload missing photos",
  sub: "25 products without images. We can clean phone shots.",
  badge: "25"
}), React.createElement(Action, {
  n: 4,
  title: "Export PDF",
  sub: "Or send a private preview link to a colleague."
})), React.createElement(InspectorGroup, {
  t: onbT,
  title: "Help"
}, React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11.5,
    color: onbT.text,
    padding: '8px 10px',
    background: onbT.panelMute,
    borderRadius: 6,
    display: 'flex',
    alignItems: 'center',
    gap: 8
  }
}, React.createElement("svg", {
  width: "13",
  height: "13",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: onbT.text,
  strokeWidth: "2"
}, React.createElement("polygon", {
  points: "5 3 19 12 5 21 5 3"
})), "Watch 2-min tour")));
const Action = ({
  n,
  title,
  sub,
  badge
}) => React.createElement("div", {
  style: {
    display: 'flex',
    gap: 10,
    padding: '8px 0',
    cursor: 'pointer'
  }
}, React.createElement("div", {
  style: {
    width: 20,
    height: 20,
    borderRadius: 999,
    background: onbT.accentSoft,
    color: onbT.accent,
    display: 'grid',
    placeItems: 'center',
    fontSize: 10,
    fontWeight: 600,
    fontFamily: onbT.mono,
    flexShrink: 0
  }
}, n), React.createElement("div", {
  style: {
    flex: 1,
    minWidth: 0
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 6
  }
}, React.createElement("div", {
  style: {
    fontSize: 12,
    color: onbT.text,
    fontWeight: 500
  }
}, title), badge && React.createElement(Pill, {
  t: onbT,
  style: {
    fontSize: 9
  }
}, badge)), React.createElement("div", {
  style: {
    fontSize: 10.5,
    color: onbT.textMute,
    marginTop: 2,
    lineHeight: 1.45
  }
}, sub)));
const ScrObVoila = () => React.createElement("div", {
  style: {
    width: '100%',
    height: '100%',
    background: onbT.bg,
    color: onbT.text,
    fontFamily: onbT.font,
    display: 'flex',
    flexDirection: 'column',
    position: 'relative'
  }
}, React.createElement(RcTopBar, {
  t: onbT
}), React.createElement("div", {
  style: {
    flex: 1,
    display: 'flex',
    minHeight: 0
  }
}, React.createElement("div", {
  style: {
    width: 280,
    flexShrink: 0,
    background: onbT.panel,
    borderRight: `1px solid ${onbT.border}`,
    display: 'flex',
    overflow: 'hidden'
  }
}, React.createElement(RcTabRail, {
  active: "pages",
  t: onbT
}), React.createElement("div", {
  style: {
    flex: 1,
    overflow: 'auto'
  }
}, React.createElement(VoilaPagesPanel, null))), React.createElement(VoilaCanvas, null), React.createElement("div", {
  style: {
    width: 280,
    flexShrink: 0,
    background: onbT.panel,
    borderLeft: `1px solid ${onbT.border}`,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden'
  }
}, React.createElement(VoilaInspector, null))), React.createElement(RcPageRail, {
  t: onbT
}), React.createElement(VoilaToast, null));
Object.assign(window, {
  ScrObSource,
  ScrObMap,
  ScrObReview,
  ScrObTemplate,
  ScrObVoila
});
})();

/* === variants/scr-image-library.jsx === */
(function(){
const ilT = rcLT;
const Img = ({
  hue = 30,
  kind = 'product',
  size,
  badge,
  state,
  label,
  sublabel,
  onWhite
}) => {
  const bg = kind === 'lifestyle' ? `oklch(0.72 0.06 ${hue})` : onWhite ? '#fafaf7' : `oklch(0.84 0.05 ${hue})`;
  const obj = `oklch(0.62 0.10 ${hue + 30})`;
  return React.createElement("div", {
    style: {
      width: '100%',
      aspectRatio: size === 'tall' ? '3 / 4' : '1',
      position: 'relative',
      background: bg,
      overflow: 'hidden',
      backgroundImage: kind === 'product' ? 'repeating-linear-gradient(135deg, rgba(0,0,0,.04) 0 1px, transparent 1px 6px)' : 'none'
    }
  }, kind === 'product' && React.createElement("div", {
    style: {
      position: 'absolute',
      inset: '22% 24% 26% 24%',
      background: obj,
      borderRadius: '60% 60% 8% 8% / 30% 30% 8% 8%',
      opacity: 0.95
    }
  }), kind === 'lifestyle' && React.createElement(React.Fragment, null, React.createElement("div", {
    style: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      height: '40%',
      background: `oklch(0.55 0.08 ${hue - 20})`
    }
  }), React.createElement("div", {
    style: {
      position: 'absolute',
      left: '30%',
      bottom: '20%',
      width: 50,
      height: 64,
      background: obj
    }
  })), state && React.createElement("div", {
    style: {
      position: 'absolute',
      top: 6,
      left: 6,
      padding: '2px 6px',
      background: state === 'ai' ? ilT.accent : state === 'new' ? '#3a8a4a' : state === 'missing' ? '#c43d3d' : ilT.text,
      color: '#fff',
      fontSize: 8.5,
      fontFamily: ilT.mono,
      borderRadius: 3,
      letterSpacing: '0.04em'
    }
  }, state === 'ai' ? 'AI · CLEAN' : state === 'new' ? 'NEW' : state === 'missing' ? 'NO IMG' : state), badge && React.createElement("div", {
    style: {
      position: 'absolute',
      top: 6,
      right: 6,
      padding: '2px 5px',
      background: 'rgba(255,255,255,0.92)',
      color: ilT.text,
      fontSize: 8.5,
      fontFamily: ilT.mono,
      borderRadius: 3
    }
  }, badge), label && React.createElement("div", {
    style: {
      position: 'absolute',
      bottom: 6,
      left: 6,
      right: 6,
      fontSize: 9,
      fontFamily: ilT.mono,
      color: '#fff',
      textShadow: '0 1px 2px rgba(0,0,0,0.4)'
    }
  }, label), sublabel && React.createElement("div", {
    style: {
      position: 'absolute',
      bottom: 18,
      left: 6,
      fontSize: 8,
      fontFamily: ilT.mono,
      color: '#fff',
      opacity: 0.85
    }
  }, sublabel));
};
const AssetsPanel = () => React.createElement("div", null, React.createElement("div", {
  style: {
    padding: '14px 16px 8px'
  }
}, React.createElement(Caps, {
  t: ilT
}, "Sources")), React.createElement("div", {
  style: {
    padding: '0 12px 12px',
    borderBottom: `1px solid ${ilT.borderSoft}`
  }
}, [{
  label: 'All images',
  count: 412,
  sel: true
}, {
  label: 'Imported from CSV',
  count: 287,
  icon: 'csv'
}, {
  label: 'Uploaded by you',
  count: 86,
  icon: 'up'
}, {
  label: 'Shopify sync',
  count: 39,
  icon: 'sho'
}].map(s => React.createElement("div", {
  key: s.label,
  style: {
    padding: '7px 9px',
    borderRadius: 5,
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    background: s.sel ? ilT.panelMute : 'transparent',
    cursor: 'pointer',
    border: s.sel ? `1px solid ${ilT.borderSoft}` : '1px solid transparent',
    marginBottom: 1
  }
}, React.createElement("div", {
  style: {
    fontSize: 12,
    flex: 1
  }
}, s.label), React.createElement("span", {
  style: {
    fontSize: 10,
    fontFamily: ilT.mono,
    color: ilT.textDim
  }
}, s.count)))), React.createElement("div", {
  style: {
    padding: '14px 16px 8px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between'
  }
}, React.createElement(Caps, {
  t: ilT
}, "Smart groups"), React.createElement(Pill, {
  t: ilT,
  tone: "accent",
  style: {
    fontSize: 9
  }
}, "auto")), React.createElement("div", {
  style: {
    padding: '0 12px 12px',
    borderBottom: `1px solid ${ilT.borderSoft}`
  }
}, [{
  label: 'By product',
  count: 287,
  k: 'prod'
}, {
  label: 'By category',
  count: 4,
  k: 'cat'
}, {
  label: 'By campaign',
  count: 6,
  k: 'camp',
  sub: 'Spring \'26 + 5 more'
}, {
  label: 'Lifestyle',
  count: 48,
  k: 'life'
}, {
  label: 'Studio',
  count: 280,
  k: 'stud'
}, {
  label: 'Phone photos',
  count: 19,
  k: 'phone',
  warn: true,
  sub: '12 need cleanup'
}].map(g => React.createElement("div", {
  key: g.label,
  style: {
    padding: '7px 9px',
    borderRadius: 5,
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    background: g.k === 'prod' ? ilT.panel : 'transparent',
    cursor: 'pointer',
    marginBottom: 2
  }
}, React.createElement(SmartGroupIcon, {
  kind: g.k
}), React.createElement("div", {
  style: {
    flex: 1,
    minWidth: 0
  }
}, React.createElement("div", {
  style: {
    fontSize: 12,
    color: ilT.text
  }
}, g.label), g.sub && React.createElement("div", {
  style: {
    fontSize: 10,
    color: g.warn ? '#c8941f' : ilT.textDim,
    marginTop: 1
  }
}, g.sub)), React.createElement("span", {
  style: {
    fontSize: 10,
    fontFamily: ilT.mono,
    color: ilT.textDim
  }
}, g.count)))), React.createElement("div", {
  style: {
    padding: '14px 16px 8px'
  }
}, React.createElement(Caps, {
  t: ilT
}, "Tags")), React.createElement("div", {
  style: {
    padding: '0 14px 16px',
    display: 'flex',
    flexWrap: 'wrap',
    gap: 4
  }
}, ['outdoor', 'detail', 'packaging', 'hands', 'flatlay', 'on-model', 'macro'].map(t => React.createElement("span", {
  key: t,
  style: {
    padding: '3px 8px',
    fontSize: 10.5,
    fontFamily: ilT.mono,
    color: ilT.textMute,
    background: ilT.panelMute,
    borderRadius: 3
  }
}, t))), React.createElement("div", {
  style: {
    padding: '14px 16px 8px'
  }
}, React.createElement(Caps, {
  t: ilT
}, "Needs attention")), React.createElement("div", {
  style: {
    padding: '0 12px 16px'
  }
}, React.createElement(NeedsAttn, {
  icon: "missing",
  label: "Missing photos",
  sub: "25 products"
}), React.createElement(NeedsAttn, {
  icon: "quality",
  label: "Low resolution",
  sub: "8 images"
}), React.createElement(NeedsAttn, {
  icon: "phone",
  label: "Phone photos to clean",
  sub: "12 ready"
})));
const SmartGroupIcon = ({
  kind
}) => {
  const c = ilT.textMute;
  const d = {
    prod: React.createElement(React.Fragment, null, React.createElement("rect", {
      x: "4",
      y: "4",
      width: "16",
      height: "16",
      rx: "1"
    }), React.createElement("path", {
      d: "M4 13l4-4 5 5 3-3 4 4"
    })),
    cat: React.createElement(React.Fragment, null, React.createElement("path", {
      d: "M3 7h18M3 12h18M3 17h18"
    })),
    camp: React.createElement(React.Fragment, null, React.createElement("path", {
      d: "M3 11l18-8-3 18-7-7L3 11z"
    })),
    life: React.createElement(React.Fragment, null, React.createElement("circle", {
      cx: "12",
      cy: "8",
      r: "3"
    }), React.createElement("path", {
      d: "M5 21v-2a7 7 0 0 1 14 0v2"
    })),
    stud: React.createElement(React.Fragment, null, React.createElement("rect", {
      x: "3",
      y: "6",
      width: "18",
      height: "12",
      rx: "1"
    }), React.createElement("circle", {
      cx: "12",
      cy: "12",
      r: "3"
    })),
    phone: React.createElement(React.Fragment, null, React.createElement("rect", {
      x: "7",
      y: "2",
      width: "10",
      height: "20",
      rx: "2"
    }), React.createElement("circle", {
      cx: "12",
      cy: "18",
      r: "1",
      fill: c
    }))
  }[kind];
  return React.createElement("svg", {
    width: "13",
    height: "13",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: c,
    strokeWidth: "1.6",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }, d);
};
const NeedsAttn = ({
  icon,
  label,
  sub
}) => React.createElement("div", {
  style: {
    padding: '7px 9px',
    borderRadius: 5,
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    cursor: 'pointer',
    marginBottom: 1
  }
}, React.createElement("div", {
  style: {
    width: 18,
    height: 18,
    borderRadius: 4,
    background: '#fdf4d7',
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0
  }
}, React.createElement("svg", {
  width: "11",
  height: "11",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "#8a6f10",
  strokeWidth: "2"
}, React.createElement("circle", {
  cx: "12",
  cy: "12",
  r: "9"
}), React.createElement("path", {
  d: "M12 8v4M12 16h.01"
}))), React.createElement("div", {
  style: {
    flex: 1,
    minWidth: 0
  }
}, React.createElement("div", {
  style: {
    fontSize: 11.5
  }
}, label), React.createElement("div", {
  style: {
    fontSize: 10,
    color: ilT.textDim,
    marginTop: 1
  }
}, sub)));
const LibToolbar = ({
  rightExtra
}) => React.createElement("div", {
  style: {
    height: 46,
    flexShrink: 0,
    borderBottom: `1px solid ${ilT.borderSoft}`,
    background: ilT.panel,
    display: 'flex',
    alignItems: 'center',
    padding: '0 18px',
    gap: 12,
    color: ilT.textMute,
    fontSize: 11.5
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '6px 12px',
    background: ilT.panelMute,
    borderRadius: 6,
    minWidth: 240
  }
}, React.createElement(RcIcon, {
  t: ilT,
  size: 12,
  d: React.createElement(React.Fragment, null, React.createElement("circle", {
    cx: "11",
    cy: "11",
    r: "7"
  }), React.createElement("path", {
    d: "m21 21-4.3-4.3"
  }))
}), React.createElement("span", {
  style: {
    fontSize: 11.5
  }
}, "Search 412 images\u2026")), React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 6
  }
}, React.createElement("span", {
  style: {
    fontFamily: ilT.mono,
    fontSize: 10.5
  }
}, "FILTER"), React.createElement(Pill, {
  t: ilT
}, "Hands"), React.createElement(Pill, {
  t: ilT
}, "Studio")), React.createElement("div", {
  style: {
    flex: 1
  }
}), rightExtra, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    border: `1px solid ${ilT.borderSoft}`,
    borderRadius: 5,
    padding: 2
  }
}, ['Grid', 'By product', 'By color'].map((v, i) => React.createElement("div", {
  key: v,
  style: {
    padding: '4px 9px',
    fontSize: 10.5,
    fontFamily: ilT.mono,
    background: i === 1 ? ilT.text : 'transparent',
    color: i === 1 ? ilT.panel : ilT.textMute,
    borderRadius: 3,
    cursor: 'pointer'
  }
}, v))));
const ProductCluster = ({
  name,
  sku,
  hue,
  photoCount,
  primary,
  lifestyle,
  sel
}) => React.createElement("div", {
  style: {
    background: ilT.panel,
    border: sel ? `2px solid ${ilT.accent}` : `1px solid ${ilT.border}`,
    borderRadius: 8,
    padding: sel ? 9 : 10,
    position: 'relative'
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 8
  }
}, React.createElement("div", null, React.createElement("div", {
  style: {
    fontFamily: ilT.serif,
    fontSize: 13,
    fontStyle: 'italic'
  }
}, name), React.createElement("div", {
  style: {
    fontFamily: ilT.mono,
    fontSize: 9.5,
    color: ilT.textDim,
    marginTop: 1
  }
}, sku, " \xB7 ", photoCount, " photos")), React.createElement(Pill, {
  t: ilT,
  tone: "accent",
  style: {
    fontSize: 9
  }
}, primary || 'P1')), React.createElement("div", {
  style: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: 3
  }
}, React.createElement(Img, {
  hue: hue,
  kind: "product",
  badge: "P1"
}), React.createElement(Img, {
  hue: hue + 5,
  kind: "product",
  onWhite: true
}), React.createElement(Img, {
  hue: hue - 10,
  kind: "product",
  badge: "DTL"
}), lifestyle && React.createElement(Img, {
  hue: hue,
  kind: "lifestyle"
}), !lifestyle && React.createElement("div", {
  style: {
    aspectRatio: '1',
    border: `1px dashed ${ilT.border}`,
    display: 'grid',
    placeItems: 'center',
    color: ilT.textDim,
    fontSize: 18
  }
}, "+")));
const ScrLibrary = () => React.createElement("div", {
  style: {
    width: '100%',
    height: '100%',
    background: ilT.bg,
    color: ilT.text,
    fontFamily: ilT.font,
    display: 'flex',
    flexDirection: 'column'
  }
}, React.createElement(RcTopBar, {
  t: ilT
}), React.createElement("div", {
  style: {
    flex: 1,
    display: 'flex',
    minHeight: 0
  }
}, React.createElement("div", {
  style: {
    width: 300,
    flexShrink: 0,
    background: ilT.panel,
    borderRight: `1px solid ${ilT.border}`,
    display: 'flex',
    overflow: 'hidden'
  }
}, React.createElement(RcTabRail, {
  active: "assets",
  t: ilT
}), React.createElement("div", {
  style: {
    flex: 1,
    overflow: 'auto'
  }
}, React.createElement(AssetsPanel, null))), React.createElement("div", {
  style: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    background: ilT.bg
  }
}, React.createElement(LibToolbar, {
  rightExtra: React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6
    }
  }, React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      fontSize: 11,
      padding: '6px 11px',
      border: `1px solid ${ilT.border}`,
      borderRadius: 5,
      color: ilT.text
    }
  }, "+ Upload"), React.createElement("button", {
    style: {
      all: 'unset',
      cursor: 'pointer',
      fontSize: 11,
      padding: '6px 11px',
      background: ilT.accent,
      color: '#fff',
      borderRadius: 5,
      fontWeight: 500
    }
  }, "+ New campaign"))
}), React.createElement("div", {
  style: {
    flex: 1,
    overflow: 'auto',
    padding: 22
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: 18
  }
}, React.createElement("div", null, React.createElement(Caps, {
  t: ilT
}, "Smart groups \xB7 By product"), React.createElement("div", {
  style: {
    fontFamily: ilT.serif,
    fontSize: 24,
    fontStyle: 'italic',
    marginTop: 4
  }
}, "Hands \xB7 47 products")), React.createElement("div", {
  style: {
    fontSize: 11,
    color: ilT.textMute
  }
}, "Showing 6 of 47")), React.createElement("div", {
  style: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: 14
  }
}, React.createElement(ProductCluster, {
  name: "Cedar Mist",
  sku: "HND-0421",
  hue: 30,
  photoCount: 4,
  lifestyle: true,
  sel: true
}), React.createElement(ProductCluster, {
  name: "Sage No. 3",
  sku: "HND-0418",
  hue: 130,
  photoCount: 3,
  lifestyle: true
}), React.createElement(ProductCluster, {
  name: "Tobacco Vetiver",
  sku: "HND-0415",
  hue: 40,
  photoCount: 2
}), React.createElement(ProductCluster, {
  name: "Linden",
  sku: "HND-0411",
  hue: 70,
  photoCount: 3,
  lifestyle: true
}), React.createElement(ProductCluster, {
  name: "Birch",
  sku: "HND-0408",
  hue: 90,
  photoCount: 2
}), React.createElement(ProductCluster, {
  name: "Pine Wash",
  sku: "HND-0405",
  hue: 150,
  photoCount: 3
})))), React.createElement("div", {
  style: {
    width: 280,
    flexShrink: 0,
    background: ilT.panel,
    borderLeft: `1px solid ${ilT.border}`,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'auto'
  }
}, React.createElement("div", {
  style: {
    padding: '14px 16px',
    borderBottom: `1px solid ${ilT.borderSoft}`
  }
}, React.createElement(Caps, {
  t: ilT
}, "How this works"), React.createElement("div", {
  style: {
    fontSize: 12,
    color: ilT.textMute,
    marginTop: 6,
    lineHeight: 1.55
  }
}, "Produlog auto-groups images by SKU, category and tags so they're easy to find when you build catalogs. You stay organized without ever building folders.")), React.createElement(InspectorGroup, {
  t: ilT,
  title: "This view \xB7 Cedar Mist"
}, React.createElement(InspectorRow, {
  t: ilT,
  label: "Primary"
}, React.createElement(InspValue, {
  t: ilT
}, "P1 \xB7 packshot")), React.createElement(InspectorRow, {
  t: ilT,
  label: "Detail"
}, React.createElement(InspValue, {
  t: ilT
}, "DTL \xB7 macro")), React.createElement(InspectorRow, {
  t: ilT,
  label: "Lifestyle"
}, React.createElement(InspValue, {
  t: ilT
}, "1 image")), React.createElement("div", {
  style: {
    display: 'flex',
    gap: 6
  }
}, React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11,
    padding: '6px 10px',
    background: ilT.accentSoft,
    color: ilT.accent,
    borderRadius: 5,
    fontWeight: 500
  }
}, "+ Add to catalog"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11,
    padding: '6px 10px',
    border: `1px solid ${ilT.border}`,
    borderRadius: 5
  }
}, "Edit"))), React.createElement(InspectorGroup, {
  t: ilT,
  title: "AI tools"
}, React.createElement(AiQuickAction, {
  icon: "bg",
  label: "Remove background",
  sub: "287 images ready"
}), React.createElement(AiQuickAction, {
  icon: "scene",
  label: "Change scene",
  sub: "On-model, flatlay, marble\u2026"
}), React.createElement(AiQuickAction, {
  icon: "studio",
  label: "Clean phone photos",
  sub: "12 phone shots pending",
  badge: "12"
}), React.createElement(AiQuickAction, {
  icon: "gen",
  label: "Generate variants",
  sub: "Different angles / colors"
})))), React.createElement(RcPageRail, {
  t: ilT
}));
const AiQuickAction = ({
  icon,
  label,
  sub,
  badge
}) => {
  const c = ilT.accent;
  const d = {
    bg: React.createElement(React.Fragment, null, React.createElement("rect", {
      x: "3",
      y: "3",
      width: "18",
      height: "18",
      rx: "2"
    }), React.createElement("path", {
      d: "m21 15-5-5L5 21"
    }), React.createElement("circle", {
      cx: "9",
      cy: "9",
      r: "2"
    })),
    scene: React.createElement(React.Fragment, null, React.createElement("circle", {
      cx: "12",
      cy: "8",
      r: "3"
    }), React.createElement("path", {
      d: "M5 21v-2a7 7 0 0 1 14 0v2"
    })),
    studio: React.createElement(React.Fragment, null, React.createElement("rect", {
      x: "7",
      y: "2",
      width: "10",
      height: "20",
      rx: "2"
    }), React.createElement("path", {
      d: "M14 4l3 3-3 3M10 14l-3 3 3 3"
    })),
    gen: React.createElement(React.Fragment, null, React.createElement("path", {
      d: "M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4"
    }), React.createElement("circle", {
      cx: "12",
      cy: "12",
      r: "3"
    }))
  }[icon];
  return React.createElement("div", {
    style: {
      display: 'flex',
      gap: 9,
      padding: '6px 0',
      cursor: 'pointer',
      alignItems: 'flex-start'
    }
  }, React.createElement("div", {
    style: {
      width: 24,
      height: 24,
      borderRadius: 5,
      background: ilT.accentSoft,
      display: 'grid',
      placeItems: 'center',
      flexShrink: 0
    }
  }, React.createElement("svg", {
    width: "13",
    height: "13",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: c,
    strokeWidth: "1.8",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }, d)), React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6
    }
  }, React.createElement("div", {
    style: {
      fontSize: 12,
      color: ilT.text
    }
  }, label), badge && React.createElement(Pill, {
    t: ilT,
    tone: "accent",
    style: {
      fontSize: 9
    }
  }, badge)), React.createElement("div", {
    style: {
      fontSize: 10.5,
      color: ilT.textMute,
      marginTop: 2
    }
  }, sub)));
};
const BgEditorCanvas = () => React.createElement("div", {
  style: {
    flex: 1,
    background: ilT.bg,
    display: 'flex',
    flexDirection: 'column',
    position: 'relative',
    overflow: 'hidden'
  }
}, React.createElement(LibToolbar, {
  rightExtra: React.createElement("span", {
    style: {
      fontSize: 11,
      color: ilT.textMute,
      fontFamily: ilT.mono
    }
  }, "HND-0421 \xB7 cedar-mist-04.jpg")
}), React.createElement("div", {
  style: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 30,
    padding: 28,
    position: 'relative'
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    alignItems: 'center'
  }
}, React.createElement(Caps, {
  t: ilT
}, "Before"), React.createElement("div", {
  style: {
    width: 240,
    height: 300,
    boxShadow: '0 12px 30px rgba(60,52,30,0.12)'
  }
}, React.createElement(Img, {
  hue: 30,
  kind: "lifestyle",
  label: "messy bedside table",
  sublabel: "iPhone \xB7 4032\xD73024"
}))), React.createElement("div", {
  style: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 8
  }
}, React.createElement("svg", {
  width: "32",
  height: "32",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: ilT.accent,
  strokeWidth: "2",
  strokeLinecap: "round",
  strokeLinejoin: "round"
}, React.createElement("circle", {
  cx: "12",
  cy: "12",
  r: "10"
}), React.createElement("polyline", {
  points: "12 6 18 12 12 18"
}), React.createElement("line", {
  x1: "6",
  y1: "12",
  x2: "18",
  y2: "12"
})), React.createElement(Caps, {
  t: ilT,
  color: ilT.accent
}, "AI")), React.createElement("div", {
  style: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    alignItems: 'center'
  }
}, React.createElement(Caps, {
  t: ilT
}, "After"), React.createElement("div", {
  style: {
    width: 240,
    height: 300,
    boxShadow: '0 12px 30px rgba(60,52,30,0.12)',
    position: 'relative'
  }
}, React.createElement(Img, {
  hue: 30,
  kind: "product",
  state: "ai",
  onWhite: true
})), React.createElement("div", {
  style: {
    display: 'flex',
    gap: 6
  }
}, React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11,
    padding: '5px 10px',
    border: `1px solid ${ilT.border}`,
    borderRadius: 5
  }
}, "Try again"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11,
    padding: '5px 10px',
    background: ilT.text,
    color: ilT.panel,
    borderRadius: 5
  }
}, "Keep result")))), React.createElement("div", {
  style: {
    flexShrink: 0,
    padding: '10px 22px',
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    background: ilT.panel,
    borderTop: `1px solid ${ilT.borderSoft}`,
    fontSize: 11.5,
    color: ilT.textMute
  }
}, React.createElement("span", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 6
  }
}, React.createElement("span", {
  style: {
    width: 6,
    height: 6,
    borderRadius: 999,
    background: '#3a8a4a'
  }
}), "Generated in 2.4s"), React.createElement("div", {
  style: {
    width: 1,
    height: 14,
    background: ilT.borderSoft
  }
}), React.createElement("span", null, "1 of 100 monthly AI credits used"), React.createElement("div", {
  style: {
    flex: 1
  }
}), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11,
    color: ilT.accent
  }
}, "Apply to all 12 phone photos \u2192")));
const BgEditorInspector = () => React.createElement(React.Fragment, null, React.createElement("div", {
  style: {
    padding: '14px 16px',
    borderBottom: `1px solid ${ilT.borderSoft}`
  }
}, React.createElement(Caps, {
  t: ilT
}, "Cedar Mist"), React.createElement("div", {
  style: {
    fontSize: 14,
    fontWeight: 600,
    marginTop: 2
  }
}, "Background editor")), React.createElement(InspectorGroup, {
  t: ilT,
  title: "Mode"
}, React.createElement(Segmented, {
  t: ilT,
  options: ['Remove', 'Replace', 'Generate'],
  value: "Replace"
})), React.createElement(InspectorGroup, {
  t: ilT,
  title: "Background style"
}, React.createElement("div", {
  style: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: 6
  }
}, [{
  name: 'Studio white',
  hue: 0,
  sat: 0,
  sel: true
}, {
  name: 'Off-white',
  hue: 60,
  sat: 0.02
}, {
  name: 'Concrete',
  hue: 60,
  sat: 0.01
}, {
  name: 'Linen',
  hue: 50,
  sat: 0.04
}, {
  name: 'Brand sand',
  hue: 35,
  sat: 0.05
}, {
  name: 'Ink',
  hue: 0,
  sat: 0,
  dark: true
}].map(b => React.createElement("div", {
  key: b.name,
  style: {
    border: b.sel ? `2px solid ${ilT.accent}` : `1px solid ${ilT.border}`,
    borderRadius: 5,
    padding: b.sel ? 3 : 4,
    cursor: 'pointer'
  }
}, React.createElement("div", {
  style: {
    width: '100%',
    aspectRatio: '1',
    borderRadius: 3,
    background: b.dark ? '#1a1a18' : `oklch(${0.94 - b.sat} ${b.sat} ${b.hue})`,
    backgroundImage: b.name === 'Studio white' ? 'none' : 'repeating-linear-gradient(135deg, rgba(0,0,0,.04) 0 1px, transparent 1px 5px)'
  }
}), React.createElement("div", {
  style: {
    fontSize: 9.5,
    color: ilT.textMute,
    marginTop: 4,
    textAlign: 'center',
    fontFamily: ilT.mono
  }
}, b.name)))), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11,
    color: ilT.accent,
    paddingTop: 4
  }
}, "+ Custom prompt")), React.createElement(InspectorGroup, {
  t: ilT,
  title: "Refinement"
}, React.createElement(InspectorRow, {
  t: ilT,
  label: "Shadow"
}, React.createElement(Segmented, {
  t: ilT,
  options: ['None', 'Soft', 'Hard'],
  value: "Soft",
  compact: true
})), React.createElement(InspectorRow, {
  t: ilT,
  label: "Edge"
}, React.createElement(Segmented, {
  t: ilT,
  options: ['Smooth', 'Hair', 'Detail'],
  value: "Smooth",
  compact: true
})), React.createElement(InspectorRow, {
  t: ilT,
  label: "Position"
}, React.createElement(Segmented, {
  t: ilT,
  options: ['Center', 'Rule of 3', 'Off-center'],
  value: "Center",
  compact: true
}))), React.createElement(InspectorGroup, {
  t: ilT,
  title: "Apply to"
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 8
  }
}, React.createElement(Checkbox, {
  checked: true,
  t: ilT
}), React.createElement("div", {
  style: {
    fontSize: 11.5,
    flex: 1
  }
}, "This image")), React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 8
  }
}, React.createElement(Checkbox, {
  t: ilT
}), React.createElement("div", {
  style: {
    fontSize: 11.5,
    flex: 1
  }
}, "All 3 Cedar Mist photos")), React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 8
  }
}, React.createElement(Checkbox, {
  t: ilT
}), React.createElement("div", {
  style: {
    fontSize: 11.5,
    flex: 1
  }
}, "All 12 phone photos"), React.createElement(Pill, {
  t: ilT,
  tone: "accent",
  style: {
    fontSize: 9
  }
}, "12 credits"))));
const ScrLibBackground = () => React.createElement("div", {
  style: {
    width: '100%',
    height: '100%',
    background: ilT.bg,
    color: ilT.text,
    fontFamily: ilT.font,
    display: 'flex',
    flexDirection: 'column'
  }
}, React.createElement(RcTopBar, {
  t: ilT
}), React.createElement("div", {
  style: {
    flex: 1,
    display: 'flex',
    minHeight: 0
  }
}, React.createElement("div", {
  style: {
    width: 300,
    flexShrink: 0,
    background: ilT.panel,
    borderRight: `1px solid ${ilT.border}`,
    display: 'flex',
    overflow: 'hidden'
  }
}, React.createElement(RcTabRail, {
  active: "assets",
  t: ilT
}), React.createElement("div", {
  style: {
    flex: 1,
    overflow: 'auto'
  }
}, React.createElement(AssetsPanel, null))), React.createElement(BgEditorCanvas, null), React.createElement("div", {
  style: {
    width: 280,
    flexShrink: 0,
    background: ilT.panel,
    borderLeft: `1px solid ${ilT.border}`,
    overflow: 'auto'
  }
}, React.createElement(BgEditorInspector, null))), React.createElement(RcPageRail, {
  t: ilT
}));
const PhonePhotoCanvas = () => React.createElement("div", {
  style: {
    flex: 1,
    background: ilT.bg,
    display: 'flex',
    flexDirection: 'column',
    position: 'relative',
    overflow: 'hidden'
  }
}, React.createElement(LibToolbar, {
  rightExtra: React.createElement("span", {
    style: {
      fontSize: 11,
      color: ilT.textMute,
      fontFamily: ilT.mono
    }
  }, "Phone batch \xB7 12 photos")
}), React.createElement("div", {
  style: {
    padding: '14px 22px 0'
  }
}, React.createElement(Caps, {
  t: ilT,
  style: {
    marginBottom: 8
  }
}, "Your phone photos"), React.createElement("div", {
  style: {
    display: 'flex',
    gap: 8,
    overflow: 'hidden'
  }
}, [280, 30, 130, 60, 200, 90, 250].map((h, i) => React.createElement("div", {
  key: i,
  style: {
    width: 90,
    height: 120,
    position: 'relative',
    border: i === 0 ? `2px solid ${ilT.accent}` : `1px solid ${ilT.border}`,
    padding: i === 0 ? 1 : 2
  }
}, React.createElement(Img, {
  hue: h,
  kind: "lifestyle"
}), i === 0 && React.createElement("div", {
  style: {
    position: 'absolute',
    top: -8,
    right: -8,
    width: 18,
    height: 18,
    borderRadius: 999,
    background: ilT.accent,
    color: '#fff',
    display: 'grid',
    placeItems: 'center',
    fontSize: 9
  }
}, "1"))), React.createElement("div", {
  style: {
    width: 90,
    height: 120,
    border: `1px dashed ${ilT.border}`,
    display: 'grid',
    placeItems: 'center',
    color: ilT.textDim,
    fontSize: 10,
    fontFamily: ilT.mono
  }
}, "+5 more"))), React.createElement("div", {
  style: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '20px 28px',
    position: 'relative'
  }
}, React.createElement("div", {
  style: {
    width: 460,
    height: 320,
    position: 'relative',
    boxShadow: '0 14px 40px rgba(60,52,30,0.14)'
  }
}, React.createElement(Img, {
  hue: 30,
  kind: "product",
  onWhite: true,
  state: "ai"
}), React.createElement("div", {
  style: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: '45%',
    overflow: 'hidden'
  }
}, React.createElement("div", {
  style: {
    width: 460,
    height: 320
  }
}, React.createElement(Img, {
  hue: 30,
  kind: "lifestyle"
}))), React.createElement("div", {
  style: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '45%',
    width: 2,
    background: '#fff',
    boxShadow: '0 0 0 1px rgba(0,0,0,0.15)'
  }
}, React.createElement("div", {
  style: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    width: 32,
    height: 32,
    borderRadius: 999,
    background: '#fff',
    boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
    display: 'grid',
    placeItems: 'center'
  }
}, React.createElement("svg", {
  width: "14",
  height: "14",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: ilT.text,
  strokeWidth: "2"
}, React.createElement("polyline", {
  points: "15 18 9 12 15 6"
}), React.createElement("polyline", {
  points: "9 18 15 12 9 6",
  transform: "translate(-6 0)"
})))), React.createElement("div", {
  style: {
    position: 'absolute',
    top: 12,
    left: 12,
    padding: '3px 8px',
    background: 'rgba(0,0,0,0.5)',
    color: '#fff',
    fontSize: 9.5,
    fontFamily: ilT.mono,
    borderRadius: 3
  }
}, "iPHONE ORIGINAL"), React.createElement("div", {
  style: {
    position: 'absolute',
    top: 12,
    right: 12,
    padding: '3px 8px',
    background: ilT.accent,
    color: '#fff',
    fontSize: 9.5,
    fontFamily: ilT.mono,
    borderRadius: 3
  }
}, "STUDIO \xB7 AI"))), React.createElement("div", {
  style: {
    padding: '0 28px 14px'
  }
}, React.createElement(Caps, {
  t: ilT,
  style: {
    marginBottom: 8
  }
}, "4 variations generated"), React.createElement("div", {
  style: {
    display: 'flex',
    gap: 10
  }
}, [{
  hue: 30,
  style: 'Studio white',
  sel: true,
  onWhite: true
}, {
  hue: 35,
  style: 'Brand sand',
  onWhite: false
}, {
  hue: 200,
  style: 'On marble',
  onWhite: true
}, {
  hue: 270,
  style: 'Lifestyle',
  onWhite: false,
  kind: 'lifestyle'
}].map((v, i) => React.createElement("div", {
  key: i,
  style: {
    width: 120,
    border: v.sel ? `2px solid ${ilT.accent}` : `1px solid ${ilT.border}`,
    padding: v.sel ? 3 : 4,
    background: ilT.panel
  }
}, React.createElement(Img, {
  hue: v.hue,
  kind: v.kind || 'product',
  onWhite: v.onWhite
}), React.createElement("div", {
  style: {
    fontSize: 10,
    color: ilT.textMute,
    padding: '5px 2px 1px',
    fontFamily: ilT.mono,
    textAlign: 'center'
  }
}, v.style))))), React.createElement("div", {
  style: {
    flexShrink: 0,
    padding: '10px 22px',
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    background: ilT.panel,
    borderTop: `1px solid ${ilT.borderSoft}`,
    fontSize: 11.5,
    color: ilT.textMute
  }
}, React.createElement("span", null, "4 credits used \xB7 96 remaining this month"), React.createElement("div", {
  style: {
    flex: 1
  }
}), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11,
    color: ilT.textMute
  }
}, "Discard"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11.5,
    padding: '7px 14px',
    background: ilT.accent,
    color: '#fff',
    borderRadius: 6,
    fontWeight: 500
  }
}, "Keep + apply Studio white to all 12")));
const PhonePhotoInspector = () => React.createElement(React.Fragment, null, React.createElement("div", {
  style: {
    padding: '14px 16px',
    borderBottom: `1px solid ${ilT.borderSoft}`
  }
}, React.createElement(Caps, {
  t: ilT
}, "AI \xB7 Studio mode"), React.createElement("div", {
  style: {
    fontSize: 14,
    fontWeight: 600,
    marginTop: 2
  }
}, "Linden \xB7 phone shot")), React.createElement(InspectorGroup, {
  t: ilT,
  title: "What we'll do"
}, React.createElement(Toggle, {
  label: "Remove busy background",
  sub: "Detected: bedside table",
  checked: true,
  t: ilT
}), React.createElement(Toggle, {
  label: "Color correct",
  sub: "Warm tone \u2192 neutral",
  checked: true,
  t: ilT
}), React.createElement(Toggle, {
  label: "Straighten + crop",
  sub: "Center the product",
  checked: true,
  t: ilT
}), React.createElement(Toggle, {
  label: "Add subtle shadow",
  sub: "Match your other product shots",
  checked: true,
  t: ilT
}), React.createElement(Toggle, {
  label: "Match Atelier style",
  sub: "From your existing studio photos",
  checked: true,
  t: ilT
})), React.createElement(InspectorGroup, {
  t: ilT,
  title: "Style reference"
}, React.createElement("div", {
  style: {
    fontSize: 11,
    color: ilT.textMute,
    lineHeight: 1.5,
    marginBottom: 8
  }
}, "We learned your visual style from these 18 existing Atelier shots:"), React.createElement("div", {
  style: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: 4
  }
}, [30, 50, 120, 35, 60, 90, 110, 40].map((h, i) => React.createElement("div", {
  key: i,
  style: {
    aspectRatio: '1'
  }
}, React.createElement(Img, {
  hue: h,
  kind: "product",
  onWhite: true
})))), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11,
    color: ilT.accent,
    marginTop: 8
  }
}, "Manage style reference \u2192")), React.createElement(InspectorGroup, {
  t: ilT,
  title: "Output"
}, React.createElement(InspectorRow, {
  t: ilT,
  label: "Format"
}, React.createElement(InspValue, {
  t: ilT
}, "JPG \xB7 2400px sq")), React.createElement(InspectorRow, {
  t: ilT,
  label: "Save as"
}, React.createElement(InspValue, {
  t: ilT
}, "P1 \xB7 packshot"))));
const Toggle = ({
  label,
  sub,
  checked
}) => React.createElement("div", {
  style: {
    display: 'flex',
    gap: 9,
    padding: '4px 0'
  }
}, React.createElement("div", {
  style: {
    width: 26,
    height: 14,
    borderRadius: 8,
    background: checked ? ilT.accent : ilT.panelMute,
    position: 'relative',
    flexShrink: 0,
    marginTop: 2,
    border: checked ? 'none' : `1px solid ${ilT.border}`
  }
}, React.createElement("div", {
  style: {
    position: 'absolute',
    top: 1,
    left: checked ? 13 : 1,
    width: 11,
    height: 11,
    borderRadius: 999,
    background: '#fff',
    boxShadow: '0 1px 2px rgba(0,0,0,0.15)'
  }
})), React.createElement("div", {
  style: {
    flex: 1,
    minWidth: 0
  }
}, React.createElement("div", {
  style: {
    fontSize: 11.5,
    color: ilT.text
  }
}, label), React.createElement("div", {
  style: {
    fontSize: 10.5,
    color: ilT.textMute,
    marginTop: 1,
    lineHeight: 1.4
  }
}, sub)));
const ScrLibPhone = () => React.createElement("div", {
  style: {
    width: '100%',
    height: '100%',
    background: ilT.bg,
    color: ilT.text,
    fontFamily: ilT.font,
    display: 'flex',
    flexDirection: 'column'
  }
}, React.createElement(RcTopBar, {
  t: ilT
}), React.createElement("div", {
  style: {
    flex: 1,
    display: 'flex',
    minHeight: 0
  }
}, React.createElement("div", {
  style: {
    width: 300,
    flexShrink: 0,
    background: ilT.panel,
    borderRight: `1px solid ${ilT.border}`,
    display: 'flex',
    overflow: 'hidden'
  }
}, React.createElement(RcTabRail, {
  active: "assets",
  t: ilT
}), React.createElement("div", {
  style: {
    flex: 1,
    overflow: 'auto'
  }
}, React.createElement(AssetsPanel, null))), React.createElement(PhonePhotoCanvas, null), React.createElement("div", {
  style: {
    width: 280,
    flexShrink: 0,
    background: ilT.panel,
    borderLeft: `1px solid ${ilT.border}`,
    overflow: 'auto'
  }
}, React.createElement(PhonePhotoInspector, null))), React.createElement(RcPageRail, {
  t: ilT
}));
const SmartImportPopover = () => React.createElement("div", {
  style: {
    position: 'absolute',
    top: 70,
    right: 24,
    width: 360,
    background: ilT.panel,
    border: `1px solid ${ilT.border}`,
    borderRadius: 10,
    boxShadow: '0 20px 60px rgba(60,52,30,0.20)',
    overflow: 'hidden',
    zIndex: 10
  }
}, React.createElement("div", {
  style: {
    padding: '14px 16px',
    borderBottom: `1px solid ${ilT.borderSoft}`
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 8
  }
}, React.createElement("div", {
  style: {
    width: 22,
    height: 22,
    borderRadius: 5,
    background: ilT.accentSoft,
    display: 'grid',
    placeItems: 'center'
  }
}, React.createElement("svg", {
  width: "13",
  height: "13",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: ilT.accent,
  strokeWidth: "2"
}, React.createElement("path", {
  d: "M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4"
}), React.createElement("circle", {
  cx: "12",
  cy: "12",
  r: "3"
}))), React.createElement(Caps, {
  t: ilT
}, "Smart image picker")), React.createElement("div", {
  style: {
    fontSize: 14,
    fontWeight: 600,
    marginTop: 4
  }
}, "Choose images for 47 Hands products"), React.createElement("div", {
  style: {
    fontSize: 11.5,
    color: ilT.textMute,
    marginTop: 4,
    lineHeight: 1.45
  }
}, "Pick one rule. Produlog applies it to every product and keeps it updated as your library grows.")), React.createElement("div", {
  style: {
    padding: '10px 12px',
    display: 'flex',
    flexDirection: 'column',
    gap: 6
  }
}, [{
  id: 'p1',
  title: 'Use primary photo (P1)',
  sub: 'The packshot. Clean, consistent.',
  sel: true,
  badge: 'Recommended'
}, {
  id: 'life',
  title: 'Lifestyle when available',
  sub: 'Fall back to P1 if none. Mixed look.'
}, {
  id: 'best',
  title: 'Best for this template',
  sub: 'AI picks per product, per page layout.'
}, {
  id: 'pick',
  title: 'Let me pick per product',
  sub: 'Manual. Most control. Slowest.'
}].map(o => React.createElement("div", {
  key: o.id,
  style: {
    padding: '10px 12px',
    borderRadius: 7,
    background: o.sel ? ilT.accentSoft : 'transparent',
    border: `1px solid ${o.sel ? ilT.accent : ilT.borderSoft}`,
    cursor: 'pointer',
    display: 'flex',
    gap: 10,
    alignItems: 'flex-start'
  }
}, React.createElement("div", {
  style: {
    width: 14,
    height: 14,
    borderRadius: 999,
    marginTop: 1,
    border: `1.5px solid ${o.sel ? ilT.accent : ilT.border}`,
    background: o.sel ? ilT.accent : ilT.panel,
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0
  }
}, o.sel && React.createElement("div", {
  style: {
    width: 5,
    height: 5,
    borderRadius: 999,
    background: '#fff'
  }
})), React.createElement("div", {
  style: {
    flex: 1
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 6
  }
}, React.createElement("div", {
  style: {
    fontSize: 12.5,
    fontWeight: 500
  }
}, o.title), o.badge && React.createElement(Pill, {
  t: ilT,
  tone: "accent",
  style: {
    fontSize: 9
  }
}, o.badge)), React.createElement("div", {
  style: {
    fontSize: 11,
    color: ilT.textMute,
    marginTop: 2
  }
}, o.sub))))), React.createElement("div", {
  style: {
    padding: '12px 16px',
    background: ilT.panelMute,
    borderTop: `1px solid ${ilT.borderSoft}`
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 6
  }
}, React.createElement(Caps, {
  t: ilT
}, "Coverage with this rule"), React.createElement("div", {
  style: {
    fontSize: 11,
    fontFamily: ilT.mono,
    color: ilT.text,
    fontWeight: 600
  }
}, "43 / 47")), React.createElement("div", {
  style: {
    height: 5,
    background: ilT.border,
    borderRadius: 999,
    overflow: 'hidden'
  }
}, React.createElement("div", {
  style: {
    height: '100%',
    width: '91%',
    background: ilT.accent
  }
})), React.createElement("div", {
  style: {
    fontSize: 10.5,
    color: ilT.textMute,
    marginTop: 6,
    lineHeight: 1.45
  }
}, "4 products have no P1 yet. ", React.createElement("span", {
  style: {
    color: ilT.accent,
    fontWeight: 500,
    cursor: 'pointer'
  }
}, "Fix with AI \u2192"), " (uses 4 credits) or ", React.createElement("span", {
  style: {
    color: ilT.text,
    fontWeight: 500,
    cursor: 'pointer'
  }
}, "show as placeholder"), ".")), React.createElement("div", {
  style: {
    padding: '12px 16px',
    borderTop: `1px solid ${ilT.borderSoft}`,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between'
  }
}, React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11.5,
    color: ilT.textMute
  }
}, "Cancel"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 12.5,
    color: '#fff',
    background: ilT.accent,
    padding: '7px 16px',
    borderRadius: 6,
    fontWeight: 500
  }
}, "Apply to 47 products")));
const SmartImportInspector = () => React.createElement(React.Fragment, null, React.createElement("div", {
  style: {
    padding: '14px 16px',
    borderBottom: `1px solid ${ilT.borderSoft}`
  }
}, React.createElement(Caps, {
  t: ilT
}, "Page \xB7 04"), React.createElement("div", {
  style: {
    fontSize: 14,
    fontWeight: 600,
    marginTop: 2
  }
}, "Hands \xB7 products")), React.createElement(InspectorGroup, {
  t: ilT,
  title: "Image source"
}, React.createElement("div", {
  style: {
    padding: '10px 11px',
    background: ilT.accentSoft,
    border: `1px solid ${ilT.accent}`,
    borderRadius: 6
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 6
  }
}, React.createElement(RcIcon, {
  t: ilT,
  c: ilT.accent,
  size: 12,
  d: React.createElement(React.Fragment, null, React.createElement("rect", {
    x: "3",
    y: "3",
    width: "18",
    height: "18",
    rx: "2"
  }), React.createElement("path", {
    d: "m21 15-5-5L5 21"
  }), React.createElement("circle", {
    cx: "9",
    cy: "9",
    r: "2"
  }))
}), React.createElement(Caps, {
  t: ilT,
  color: ilT.accent
}, "Bound to library")), React.createElement("div", {
  style: {
    fontSize: 11,
    color: ilT.textMute,
    marginTop: 6,
    lineHeight: 1.45
  }
}, "Each card pulls ", React.createElement("strong", {
  style: {
    color: ilT.text,
    fontFamily: ilT.mono,
    fontWeight: 500
  }
}, "product.images.P1"), ". New uploads tagged P1 appear automatically."))), React.createElement(InspectorGroup, {
  t: ilT,
  title: "Per-card overrides"
}, React.createElement("div", {
  style: {
    fontSize: 11,
    color: ilT.textMute,
    lineHeight: 1.5
  }
}, React.createElement("strong", {
  style: {
    color: ilT.text
  }
}, "1 product"), " on this page uses a different image than the rule."), React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '8px 10px',
    background: ilT.panelMute,
    borderRadius: 6
  }
}, React.createElement("div", {
  style: {
    width: 22,
    height: 28
  }
}, React.createElement(Img, {
  hue: 30,
  kind: "lifestyle"
})), React.createElement("div", {
  style: {
    flex: 1
  }
}, React.createElement("div", {
  style: {
    fontSize: 11.5,
    fontFamily: ilT.serif,
    fontStyle: 'italic'
  }
}, "Cedar Mist"), React.createElement("div", {
  style: {
    fontSize: 10,
    color: ilT.textMute,
    fontFamily: ilT.mono,
    marginTop: 1
  }
}, "lifestyle \xB7 DTL-02")), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 10,
    color: ilT.accent
  }
}, "Reset"))));
const SmartImportCanvas = () => React.createElement("div", {
  style: {
    flex: 1,
    background: ilT.bg,
    display: 'flex',
    flexDirection: 'column',
    position: 'relative',
    overflow: 'hidden'
  }
}, React.createElement("div", {
  style: {
    height: 38,
    flexShrink: 0,
    borderBottom: `1px solid ${ilT.borderSoft}`,
    background: ilT.panel,
    display: 'flex',
    alignItems: 'center',
    padding: '0 14px',
    gap: 14,
    color: ilT.textMute,
    fontSize: 11.5
  }
}, React.createElement("span", {
  style: {
    fontFamily: ilT.mono
  }
}, "04 / 16 \xB7 Hands \xB7 products spread"), React.createElement("div", {
  style: {
    flex: 1
  }
})), React.createElement("div", {
  style: {
    flex: 1,
    display: 'grid',
    placeItems: 'center',
    overflow: 'hidden',
    position: 'relative'
  }
}, React.createElement("div", {
  style: {
    width: 540,
    height: 380,
    background: ilT.paper,
    position: 'relative',
    boxShadow: '0 14px 40px rgba(60,52,30,0.10)',
    padding: '38px 36px 30px',
    display: 'flex',
    flexDirection: 'column'
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 18
  }
}, React.createElement("div", {
  style: {
    fontFamily: ilT.serif,
    fontSize: 26,
    fontStyle: 'italic',
    letterSpacing: '-0.02em'
  }
}, "Hands"), React.createElement("div", {
  style: {
    fontFamily: ilT.mono,
    fontSize: 9.5,
    color: ilT.textMute,
    textTransform: 'uppercase',
    letterSpacing: '0.1em'
  }
}, "04 \xB7 Spring '26")), React.createElement("div", {
  style: {
    flex: 1,
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gridTemplateRows: 'repeat(2, 1fr)',
    gap: 12
  }
}, [{
  name: 'Cedar Mist',
  hue: 30,
  p: 24
}, {
  name: 'Sage No. 3',
  hue: 130,
  p: 28
}, {
  name: 'Tobacco Vetiver',
  hue: 40,
  p: 26
}, {
  name: 'Linden',
  hue: 70,
  p: 22
}, {
  name: 'Birch',
  hue: 90,
  p: 20
}, {
  name: 'Pine Wash',
  hue: 150,
  p: 24
}].map(p => React.createElement("div", {
  key: p.name,
  style: {
    position: 'relative'
  }
}, React.createElement("div", {
  style: {
    width: '100%',
    aspectRatio: '1',
    marginBottom: 6
  }
}, React.createElement(Img, {
  hue: p.hue,
  kind: "product",
  onWhite: true
})), React.createElement("div", {
  style: {
    fontFamily: ilT.serif,
    fontSize: 11,
    fontStyle: 'italic'
  }
}, p.name), React.createElement("div", {
  style: {
    fontFamily: ilT.mono,
    fontSize: 8.5,
    color: ilT.textMute,
    marginTop: 1
  }
}, "$", p.p))))), React.createElement(SmartImportPopover, null)));
const ScrLibSmartImport = () => React.createElement("div", {
  style: {
    width: '100%',
    height: '100%',
    background: ilT.bg,
    color: ilT.text,
    fontFamily: ilT.font,
    display: 'flex',
    flexDirection: 'column'
  }
}, React.createElement(RcTopBar, {
  t: ilT
}), React.createElement("div", {
  style: {
    flex: 1,
    display: 'flex',
    minHeight: 0
  }
}, React.createElement("div", {
  style: {
    width: 300,
    flexShrink: 0,
    background: ilT.panel,
    borderRight: `1px solid ${ilT.border}`,
    display: 'flex',
    overflow: 'hidden'
  }
}, React.createElement(RcTabRail, {
  active: "pages",
  t: ilT
}), React.createElement("div", {
  style: {
    flex: 1,
    overflow: 'auto',
    padding: 14
  }
}, React.createElement(Caps, {
  t: ilT
}, "Linked to library"), React.createElement("div", {
  style: {
    fontSize: 12,
    color: ilT.textMute,
    marginTop: 6,
    lineHeight: 1.5
  }
}, "All product images on this catalog live in your Asset library. Update once, every catalog updates."), React.createElement("div", {
  style: {
    marginTop: 14,
    padding: '10px 12px',
    background: ilT.accentSoft,
    borderRadius: 6
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 6
  }
}, React.createElement(RcIcon, {
  t: ilT,
  c: ilT.accent,
  size: 12,
  d: React.createElement(React.Fragment, null, React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "9"
  }), React.createElement("path", {
    d: "M9 12l2 2 4-4"
  }))
}), React.createElement("span", {
  style: {
    fontSize: 11,
    fontWeight: 500,
    color: ilT.accent
  }
}, "Library mode")), React.createElement("div", {
  style: {
    fontSize: 10.5,
    color: ilT.textMute,
    marginTop: 6,
    lineHeight: 1.45
  }
}, "287 images bound to products \xB7 4 placeholders pending")))), React.createElement(SmartImportCanvas, null), React.createElement("div", {
  style: {
    width: 280,
    flexShrink: 0,
    background: ilT.panel,
    borderLeft: `1px solid ${ilT.border}`,
    overflow: 'auto'
  }
}, React.createElement(SmartImportInspector, null))), React.createElement(RcPageRail, {
  t: ilT
}));
Object.assign(window, {
  ScrLibrary,
  ScrLibBackground,
  ScrLibPhone,
  ScrLibSmartImport
});
})();

/* === variants/scr-ai-thread.jsx === */
(function(){
const aT = rcLT;
const Sparkle = ({
  size = 11,
  color,
  style
}) => React.createElement("svg", {
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: color || aT.accent,
  strokeWidth: "1.7",
  strokeLinecap: "round",
  strokeLinejoin: "round",
  style: style
}, React.createElement("path", {
  d: "M12 3l1.7 4.3 4.3 1.7-4.3 1.7L12 15l-1.7-4.3L6 9l4.3-1.7L12 3z"
}), React.createElement("path", {
  d: "M19 14l.8 2 2 .8-2 .8L19 19.6l-.8-1.8-2-.8 2-.8L19 14z"
}));
const AiTrigger = ({
  style,
  active
}) => React.createElement("div", {
  style: {
    width: 18,
    height: 18,
    borderRadius: 4,
    background: active ? aT.accent : aT.accentSoft,
    display: 'grid',
    placeItems: 'center',
    cursor: 'pointer',
    flexShrink: 0,
    ...style
  }
}, React.createElement(Sparkle, {
  size: 11,
  color: active ? '#fff' : aT.accent
}));
const DestPill = ({
  name,
  color,
  status
}) => React.createElement("div", {
  style: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    padding: '4px 8px',
    borderRadius: 5,
    background: aT.panel,
    border: `1px solid ${aT.borderSoft}`,
    fontSize: 11
  }
}, React.createElement("div", {
  style: {
    width: 12,
    height: 12,
    borderRadius: 3,
    background: color,
    display: 'grid',
    placeItems: 'center',
    color: '#fff',
    fontWeight: 700,
    fontSize: 8,
    fontFamily: aT.mono
  }
}, name[0]), React.createElement("span", {
  style: {
    color: aT.text,
    fontWeight: 500
  }
}, name), status === 'synced' && React.createElement("span", {
  style: {
    width: 5,
    height: 5,
    borderRadius: 999,
    background: '#3a8a4a'
  }
}), status === 'pending' && React.createElement("span", {
  style: {
    width: 5,
    height: 5,
    borderRadius: 999,
    background: aT.warn
  }
}));
const SotTopStrip = () => React.createElement("div", {
  style: {
    flexShrink: 0,
    padding: '12px 18px',
    background: aT.panel,
    borderBottom: `1px solid ${aT.borderSoft}`,
    display: 'flex',
    alignItems: 'center',
    gap: 16
  }
}, React.createElement("div", null, React.createElement(Caps, {
  t: aT
}, "Source of Truth \xB7 Products"), React.createElement("div", {
  style: {
    fontSize: 18,
    fontWeight: 600,
    marginTop: 2,
    fontFamily: aT.serif,
    fontStyle: 'italic',
    letterSpacing: '-0.01em'
  }
}, "Atelier Studio \xB7 312 products")), React.createElement("div", {
  style: {
    flex: 1
  }
}), React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 8
  }
}, React.createElement(Caps, {
  t: aT
}, "Pushed to"), React.createElement(DestPill, {
  name: "Shopify",
  color: "#7ab55c",
  status: "synced"
}), React.createElement(DestPill, {
  name: "Etsy",
  color: "#f1641e",
  status: "synced"
}), React.createElement(DestPill, {
  name: "Squarespace",
  color: "#222",
  status: "pending"
}), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11,
    padding: '5px 10px',
    border: `1px dashed ${aT.border}`,
    borderRadius: 5,
    color: aT.textMute
  }
}, "+ Destination")));
const SotToolbar = () => React.createElement("div", {
  style: {
    flexShrink: 0,
    padding: '8px 18px',
    borderBottom: `1px solid ${aT.borderSoft}`,
    background: aT.panel,
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    fontSize: 11.5,
    color: aT.textMute
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '5px 11px',
    background: aT.panelMute,
    borderRadius: 5,
    minWidth: 180
  }
}, React.createElement(RcIcon, {
  t: aT,
  size: 11,
  d: React.createElement(React.Fragment, null, React.createElement("circle", {
    cx: "11",
    cy: "11",
    r: "7"
  }), React.createElement("path", {
    d: "m21 21-4.3-4.3"
  }))
}), React.createElement("span", {
  style: {
    fontSize: 11
  }
}, "Search 312\u2026")), React.createElement(Pill, {
  t: aT
}, "Hands"), React.createElement(Pill, {
  t: aT
}, "In stock"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11,
    color: aT.textDim
  }
}, "+ Filter"), React.createElement("div", {
  style: {
    flex: 1
  }
}), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11,
    padding: '5px 10px',
    color: aT.text,
    display: 'flex',
    alignItems: 'center',
    gap: 5
  }
}, React.createElement(Sparkle, {
  size: 11
}), " Ask Produlog", React.createElement("span", {
  style: {
    marginLeft: 4,
    padding: '1px 5px',
    background: aT.panelMute,
    borderRadius: 3,
    fontFamily: aT.mono,
    fontSize: 9.5,
    color: aT.textMute
  }
}, "\u2318K")), React.createElement("div", {
  style: {
    width: 1,
    height: 16,
    background: aT.borderSoft
  }
}), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11,
    padding: '5px 10px',
    border: `1px solid ${aT.border}`,
    borderRadius: 5
  }
}, "Export CSV"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11,
    padding: '5px 10px',
    background: aT.accent,
    color: '#fff',
    borderRadius: 5,
    fontWeight: 500
  }
}, "Push to destinations"));
const COLS_SOT = [{
  id: 'sel',
  label: '',
  w: 36
}, {
  id: 'img',
  label: 'IMG',
  w: 48
}, {
  id: 'sku',
  label: 'SKU',
  w: 96
}, {
  id: 'name',
  label: 'NAME',
  w: 150
}, {
  id: 'cat',
  label: 'CAT',
  w: 64
}, {
  id: 'price',
  label: 'PRICE',
  w: 72
}, {
  id: 'desc',
  label: 'DESCRIPTION',
  w: 290
}, {
  id: 'tags',
  label: 'TAGS',
  w: 180
}, {
  id: 'sync',
  label: 'PUSHED TO',
  w: 120
}];
const SOT_ROWS = [{
  sku: 'HND-0421',
  name: 'Cedar Mist',
  cat: 'Hands',
  price: 24,
  hue: 30,
  desc: 'Forest air after light rain. A hand soap that smells like the path home from the studio.',
  tags: ['hands', 'soap', 'cedar', 'spring'],
  sync: ['S', 'E', 'Q'],
  aiActive: 'name'
}, {
  sku: 'HND-0418',
  name: 'Sage No. 3',
  cat: 'Hands',
  price: 28,
  hue: 130,
  desc: 'Bright kitchen herb soap — green, clean, leaves no residue.',
  tags: ['hands', 'soap', 'sage'],
  sync: ['S', 'E']
}, {
  sku: 'HND-0415',
  name: 'Tobacco Vetiver',
  cat: 'Hands',
  price: 26,
  hue: 40,
  desc: 'Smoky, slightly sweet. Our most-requested gift bar.',
  tags: ['hands', 'gift', 'warm'],
  sync: ['S', 'E'],
  aiActive: 'desc'
}, {
  sku: 'HND-0411',
  name: 'Linden',
  cat: 'Hands',
  price: 22,
  hue: 70,
  desc: 'Soft floral with a long, quiet lather.',
  tags: ['hands', 'floral', 'soft'],
  sync: ['S']
}, {
  sku: 'HND-0408',
  name: 'Birch',
  cat: 'Hands',
  price: 22,
  hue: 90,
  desc: '',
  tags: [],
  sync: [],
  aiActive: 'tags'
}, {
  sku: 'HND-0405',
  name: 'Pine Wash',
  cat: 'Hands',
  price: 24,
  hue: 150,
  desc: 'Concentrated. A few drops go a long way.',
  tags: ['hands', 'concentrate', 'pine'],
  sync: ['S', 'E']
}, {
  sku: 'HND-0402',
  name: 'Salt Rose',
  cat: 'Hands',
  price: 30,
  hue: 350,
  desc: 'Coarse exfoliant with rosehip.',
  tags: ['hands', 'scrub', 'rose'],
  sync: ['S']
}];
const TableHead = () => React.createElement("div", {
  style: {
    display: 'flex',
    flexShrink: 0,
    background: aT.panelMute,
    borderBottom: `1px solid ${aT.border}`,
    fontFamily: aT.mono,
    fontSize: 10,
    letterSpacing: '0.05em',
    color: aT.textMute
  }
}, COLS_SOT.map(c => React.createElement("div", {
  key: c.id,
  style: {
    width: c.w,
    padding: '9px 10px',
    flexShrink: 0,
    borderRight: `1px solid ${aT.borderSoft}`
  }
}, c.label)));
const SyncDots = ({
  pushed
}) => React.createElement("div", {
  style: {
    display: 'flex',
    gap: 4
  }
}, [{
  k: 'S',
  color: '#7ab55c'
}, {
  k: 'E',
  color: '#f1641e'
}, {
  k: 'Q',
  color: '#222'
}].map(d => React.createElement("div", {
  key: d.k,
  style: {
    width: 14,
    height: 14,
    borderRadius: 3,
    background: pushed.includes(d.k) ? d.color : aT.panelMute,
    color: pushed.includes(d.k) ? '#fff' : aT.textDim,
    display: 'grid',
    placeItems: 'center',
    fontSize: 8.5,
    fontFamily: aT.mono,
    fontWeight: 700
  }
}, d.k)));
const TagChip = ({
  children,
  aiSuggested
}) => React.createElement("span", {
  style: {
    padding: '2px 6px',
    fontSize: 10,
    fontFamily: aT.mono,
    background: aiSuggested ? aT.accentSoft : aT.panelMute,
    color: aiSuggested ? aT.accent : aT.textMute,
    border: aiSuggested ? `1px dashed ${aT.accent}` : 'none',
    borderRadius: 3
  }
}, children);
const Cell = ({
  children,
  w,
  mono,
  dim,
  accent,
  style
}) => React.createElement("div", {
  style: {
    width: w,
    padding: '8px 10px',
    flexShrink: 0,
    borderRight: `1px solid ${aT.borderSoft}`,
    fontSize: 11.5,
    fontFamily: mono ? aT.mono : aT.font,
    color: accent ? aT.accent : dim ? aT.textDim : aT.text,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    position: 'relative',
    ...style
  }
}, children);
const TableRow = ({
  row,
  selected
}) => React.createElement("div", {
  style: {
    display: 'flex',
    flexShrink: 0,
    borderBottom: `1px solid ${aT.borderSoft}`,
    background: selected ? aT.accentSoft : aT.panel,
    position: 'relative'
  }
}, React.createElement(Cell, {
  w: 36,
  style: {
    borderRight: `1px solid ${aT.borderSoft}`
  }
}, React.createElement(Checkbox, {
  checked: selected,
  t: aT
})), React.createElement(Cell, {
  w: 48,
  style: {
    padding: 6
  }
}, React.createElement("div", {
  style: {
    width: 36,
    height: 36,
    background: row.desc ? `oklch(0.84 0.05 ${row.hue})` : aT.panelMute,
    backgroundImage: row.desc ? 'repeating-linear-gradient(135deg, rgba(0,0,0,.04) 0 1px, transparent 1px 6px)' : 'none',
    display: 'grid',
    placeItems: 'center'
  }
}, !row.desc && React.createElement("svg", {
  width: "14",
  height: "14",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: aT.textDim,
  strokeWidth: "1.5"
}, React.createElement("rect", {
  x: "3",
  y: "3",
  width: "18",
  height: "18",
  rx: "2"
}), React.createElement("circle", {
  cx: "9",
  cy: "9",
  r: "2"
}), React.createElement("path", {
  d: "m21 15-5-5L5 21"
})))), React.createElement(Cell, {
  w: 96,
  mono: true,
  dim: true
}, row.sku), React.createElement(Cell, {
  w: 150,
  style: {
    ...(row.aiActive === 'name' ? {
      background: aT.accentSoft
    } : {}),
    borderRight: `1px solid ${aT.borderSoft}`
  }
}, React.createElement("span", {
  style: {
    fontStyle: 'italic',
    fontFamily: aT.serif,
    flex: 1,
    overflow: 'hidden',
    textOverflow: 'ellipsis'
  }
}, row.name), row.aiActive === 'name' && React.createElement(AiTrigger, {
  active: true
})), React.createElement(Cell, {
  w: 64,
  dim: true
}, row.cat), React.createElement(Cell, {
  w: 72,
  mono: true
}, "$", row.price, ".00"), React.createElement(Cell, {
  w: 290,
  dim: !row.desc,
  style: {
    ...(row.aiActive === 'desc' ? {
      background: aT.accentSoft
    } : {})
  }
}, React.createElement("span", {
  style: {
    flex: 1,
    overflow: 'hidden',
    textOverflow: 'ellipsis'
  }
}, row.desc || React.createElement("span", {
  style: {
    color: aT.textDim,
    fontStyle: 'italic'
  }
}, "Empty")), (selected || row.aiActive === 'desc') && React.createElement(AiTrigger, {
  active: row.aiActive === 'desc'
})), React.createElement(Cell, {
  w: 180,
  style: {
    ...(row.aiActive === 'tags' ? {
      background: aT.accentSoft
    } : {}),
    gap: 4
  }
}, row.aiActive === 'tags' ? React.createElement(React.Fragment, null, React.createElement(TagChip, {
  aiSuggested: true
}, "hands"), React.createElement(TagChip, {
  aiSuggested: true
}, "birch"), React.createElement(TagChip, {
  aiSuggested: true
}, "woody"), React.createElement(Sparkle, {
  size: 10
})) : row.tags.length > 0 ? React.createElement(React.Fragment, null, row.tags.slice(0, 3).map(t => React.createElement(TagChip, {
  key: t
}, t)), row.tags.length > 3 && React.createElement("span", {
  style: {
    fontSize: 10,
    color: aT.textDim
  }
}, "+", row.tags.length - 3)) : React.createElement("span", {
  style: {
    color: aT.textDim,
    fontStyle: 'italic',
    fontSize: 11
  }
}, "\u2014")), React.createElement(Cell, {
  w: 120
}, React.createElement(SyncDots, {
  pushed: row.sync
})));
const AiSuggestionBubble = () => React.createElement("div", {
  style: {
    position: 'absolute',
    top: 168,
    left: 502,
    width: 360,
    background: aT.panel,
    border: `1px solid ${aT.accent}`,
    borderRadius: 8,
    boxShadow: '0 14px 36px rgba(124, 92, 255, 0.20)',
    overflow: 'hidden',
    zIndex: 10
  }
}, React.createElement("div", {
  style: {
    padding: '10px 14px',
    background: aT.accentSoft,
    display: 'flex',
    alignItems: 'center',
    gap: 7,
    borderBottom: `1px solid ${aT.borderSoft}`
  }
}, React.createElement(Sparkle, {
  size: 12
}), React.createElement("span", {
  style: {
    fontSize: 11,
    fontFamily: aT.mono,
    color: aT.accent,
    fontWeight: 500,
    letterSpacing: '0.04em',
    textTransform: 'uppercase'
  }
}, "AI \xB7 Rewrite"), React.createElement("span", {
  style: {
    fontSize: 10,
    color: aT.textMute,
    marginLeft: 'auto',
    fontFamily: aT.mono
  }
}, "0.4s \xB7 0.001 credits")), React.createElement("div", {
  style: {
    padding: '10px 14px 0',
    display: 'flex',
    gap: 6
  }
}, ['Shorter', 'SEO-fy', 'Make luxe', 'Translate', 'Tone'].map((v, i) => React.createElement("span", {
  key: v,
  style: {
    padding: '4px 9px',
    fontSize: 10.5,
    fontFamily: aT.mono,
    background: i === 2 ? aT.text : aT.panelMute,
    color: i === 2 ? aT.panel : aT.textMute,
    borderRadius: 4,
    cursor: 'pointer'
  }
}, v))), React.createElement("div", {
  style: {
    padding: '12px 14px'
  }
}, React.createElement("div", {
  style: {
    fontSize: 12.5,
    color: aT.text,
    lineHeight: 1.55,
    fontFamily: aT.serif,
    fontStyle: 'italic'
  }
}, "\"An evening rain on cedar planks. A hand soap that pulls the studio's quiet into the house \u2014 slow lather, lingering finish.\""), React.createElement("div", {
  style: {
    marginTop: 10,
    display: 'flex',
    alignItems: 'center',
    gap: 8
  }
}, React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11.5,
    padding: '6px 14px',
    background: aT.accent,
    color: '#fff',
    borderRadius: 5,
    fontWeight: 500
  }
}, "Use"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11.5,
    padding: '6px 12px',
    border: `1px solid ${aT.border}`,
    borderRadius: 5
  }
}, "Try again"), React.createElement("div", {
  style: {
    flex: 1
  }
}), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11,
    color: aT.textMute
  }
}, "Apply to 47 Hands \u2192"))));
const SotInspector = () => React.createElement(React.Fragment, null, React.createElement("div", {
  style: {
    padding: '14px 16px',
    borderBottom: `1px solid ${aT.borderSoft}`
  }
}, React.createElement(Caps, {
  t: aT
}, "Selected \xB7 1 product"), React.createElement("div", {
  style: {
    fontSize: 16,
    fontWeight: 600,
    marginTop: 2,
    fontFamily: aT.serif,
    fontStyle: 'italic'
  }
}, "Cedar Mist"), React.createElement("div", {
  style: {
    fontSize: 11,
    color: aT.textMute,
    fontFamily: aT.mono,
    marginTop: 2
  }
}, "HND-0421 \xB7 Hands")), React.createElement(InspectorGroup, {
  t: aT,
  title: "AI assistant"
}, React.createElement(AiQuickItem, {
  icon: React.createElement("svg", {
    width: "13",
    height: "13",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: aT.accent,
    strokeWidth: "1.6",
    strokeLinecap: "round"
  }, React.createElement("path", {
    d: "M4 7V4h16v3M9 20h6M12 4v16"
  })),
  title: "Rewrite description",
  sub: "3 tones available"
}), React.createElement(AiQuickItem, {
  icon: React.createElement("svg", {
    width: "13",
    height: "13",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: aT.accent,
    strokeWidth: "1.6",
    strokeLinecap: "round"
  }, React.createElement("path", {
    d: "m5 8 6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6"
  })),
  title: "Translate to language",
  sub: "Swedish, German, Japanese\u2026"
}), React.createElement(AiQuickItem, {
  icon: React.createElement("svg", {
    width: "13",
    height: "13",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: aT.accent,
    strokeWidth: "1.6",
    strokeLinecap: "round"
  }, React.createElement("path", {
    d: "M20.6 14.6 21 12l-2.6-1L17 8l-2.6.4L12 6 9.6 8.4 7 8l-1.4 3L3 12l.4 2.6L1 17l2.6 1L5 21l2.6-.4L10 23l2.4-2.4L15 21l1.4-3 2.6-1z"
  })),
  title: "Suggest tags",
  sub: "From product photo + name",
  badge: "auto"
}), React.createElement(AiQuickItem, {
  icon: React.createElement("svg", {
    width: "13",
    height: "13",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: aT.accent,
    strokeWidth: "1.6",
    strokeLinecap: "round"
  }, React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "9"
  }), React.createElement("path", {
    d: "M9 12l2 2 4-4"
  })),
  title: "SEO check for Etsy",
  sub: "Title, tags, description"
}), React.createElement(AiQuickItem, {
  icon: React.createElement("svg", {
    width: "13",
    height: "13",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: aT.accent,
    strokeWidth: "1.6",
    strokeLinecap: "round"
  }, React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "3"
  }), React.createElement("path", {
    d: "M12 1v6M12 17v6M4.22 4.22l4.24 4.24M15.54 15.54l4.24 4.24M1 12h6M17 12h6"
  })),
  title: "Generate variants",
  sub: "Different image angles"
})), React.createElement(InspectorGroup, {
  t: aT,
  title: "Where this product lives"
}, React.createElement("div", {
  style: {
    fontSize: 11,
    color: aT.textMute,
    lineHeight: 1.5
  }
}, "Used in ", React.createElement("strong", {
  style: {
    color: aT.text
  }
}, "1 catalog"), ", pushed to ", React.createElement("strong", {
  style: {
    color: aT.text
  }
}, "2 stores"), "."), React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '6px 8px',
    background: aT.panelMute,
    borderRadius: 5,
    fontSize: 11
  }
}, React.createElement("div", {
  style: {
    width: 18,
    height: 22,
    background: '#c9a380',
    flexShrink: 0
  }
}), React.createElement("span", {
  style: {
    flex: 1,
    fontStyle: 'italic',
    fontFamily: aT.serif
  }
}, "Spring '26"), React.createElement("span", {
  style: {
    color: aT.textDim,
    fontFamily: aT.mono,
    fontSize: 9.5
  }
}, "p.04"))), React.createElement(InspectorGroup, {
  t: aT,
  title: "Change history"
}, React.createElement("div", {
  style: {
    fontSize: 10.5,
    color: aT.textMute,
    lineHeight: 1.6
  }
}, React.createElement("div", null, React.createElement("span", {
  style: {
    fontFamily: aT.mono
  }
}, "2h"), " \xB7 You edited price"), React.createElement("div", null, React.createElement("span", {
  style: {
    fontFamily: aT.mono
  }
}, "1d"), " \xB7 AI rewrote description"), React.createElement("div", null, React.createElement("span", {
  style: {
    fontFamily: aT.mono
  }
}, "3d"), " \xB7 Imported from CSV"))));
const AiQuickItem = ({
  icon,
  title,
  sub,
  badge
}) => React.createElement("div", {
  style: {
    display: 'flex',
    gap: 9,
    padding: '6px 0',
    cursor: 'pointer',
    alignItems: 'flex-start'
  }
}, React.createElement("div", {
  style: {
    width: 22,
    height: 22,
    borderRadius: 5,
    background: aT.accentSoft,
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0
  }
}, icon), React.createElement("div", {
  style: {
    flex: 1,
    minWidth: 0
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 6
  }
}, React.createElement("div", {
  style: {
    fontSize: 12,
    color: aT.text
  }
}, title), badge && React.createElement(Pill, {
  t: aT,
  tone: "accent",
  style: {
    fontSize: 9
  }
}, badge)), React.createElement("div", {
  style: {
    fontSize: 10.5,
    color: aT.textMute,
    marginTop: 2
  }
}, sub)));
const DataTabRail = ({
  active
}) => {
  const tabs = [{
    id: 'products',
    label: 'Products'
  }, {
    id: 'images',
    label: 'Images'
  }, {
    id: 'brand',
    label: 'Brand'
  }, {
    id: 'catalogs',
    label: 'Catalogs'
  }, {
    id: 'dest',
    label: 'Destinations'
  }];
  return React.createElement("div", {
    style: {
      width: 64,
      flexShrink: 0,
      background: aT.panelDeep,
      borderRight: `1px solid ${aT.border}`,
      display: 'flex',
      flexDirection: 'column',
      paddingTop: 6
    }
  }, tabs.map(tab => React.createElement("div", {
    key: tab.id,
    style: {
      padding: '12px 0',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 4,
      position: 'relative',
      cursor: 'pointer',
      background: active === tab.id ? aT.panel : 'transparent'
    }
  }, active === tab.id && React.createElement("div", {
    style: {
      position: 'absolute',
      left: 0,
      top: 6,
      bottom: 6,
      width: 2,
      background: aT.accent,
      borderRadius: '0 2px 2px 0'
    }
  }), React.createElement(DataTabIcon, {
    kind: tab.id,
    active: active === tab.id
  }), React.createElement("div", {
    style: {
      fontSize: 9.5,
      fontFamily: aT.mono,
      color: active === tab.id ? aT.text : aT.textDim,
      letterSpacing: '0.02em'
    }
  }, tab.label))));
};
const DataTabIcon = ({
  kind,
  active
}) => {
  const c = active ? aT.accent : aT.textMute;
  const d = {
    products: React.createElement(React.Fragment, null, React.createElement("rect", {
      x: "3",
      y: "6",
      width: "18",
      height: "14",
      rx: "1"
    }), React.createElement("path", {
      d: "M3 10h18M8 6V4h8v2"
    })),
    images: React.createElement(React.Fragment, null, React.createElement("rect", {
      x: "3",
      y: "3",
      width: "18",
      height: "18",
      rx: "1"
    }), React.createElement("circle", {
      cx: "9",
      cy: "9",
      r: "2"
    }), React.createElement("path", {
      d: "m21 15-5-5L5 21"
    })),
    brand: React.createElement(React.Fragment, null, React.createElement("circle", {
      cx: "12",
      cy: "12",
      r: "9"
    }), React.createElement("circle", {
      cx: "12",
      cy: "12",
      r: "4",
      fill: c
    })),
    catalogs: React.createElement(React.Fragment, null, React.createElement("rect", {
      x: "5",
      y: "3",
      width: "11",
      height: "14",
      rx: "1"
    }), React.createElement("path", {
      d: "M9 7h4M9 11h4M9 15h2"
    })),
    dest: React.createElement(React.Fragment, null, React.createElement("polygon", {
      points: "3 11 22 2 13 21 11 13 3 11"
    }))
  }[kind];
  return React.createElement("svg", {
    width: "18",
    height: "18",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: c,
    strokeWidth: "1.6",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }, d);
};
const ScrAiInline = () => React.createElement("div", {
  style: {
    width: '100%',
    height: '100%',
    background: aT.bg,
    color: aT.text,
    fontFamily: aT.font,
    display: 'flex',
    flexDirection: 'column'
  }
}, React.createElement(RcTopBar, {
  t: aT
}), React.createElement("div", {
  style: {
    flex: 1,
    display: 'flex',
    minHeight: 0
  }
}, React.createElement(DataTabRail, {
  active: "products"
}), React.createElement("div", {
  style: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    background: aT.bg,
    position: 'relative'
  }
}, React.createElement(SotTopStrip, null), React.createElement(SotToolbar, null), React.createElement("div", {
  style: {
    flex: 1,
    overflow: 'auto',
    background: aT.panel,
    position: 'relative'
  }
}, React.createElement(TableHead, null), SOT_ROWS.map(r => React.createElement(TableRow, {
  key: r.sku,
  row: r,
  selected: r.sku === 'HND-0421'
}))), React.createElement(AiSuggestionBubble, null)), React.createElement("div", {
  style: {
    width: 300,
    flexShrink: 0,
    background: aT.panel,
    borderLeft: `1px solid ${aT.border}`,
    overflow: 'auto'
  }
}, React.createElement(SotInspector, null))));
const AskExample = ({
  icon,
  query,
  sub,
  result,
  sel
}) => React.createElement("div", {
  style: {
    padding: '12px 14px',
    borderRadius: 7,
    background: sel ? aT.accentSoft : 'transparent',
    border: sel ? `1px solid ${aT.accent}` : '1px solid transparent',
    cursor: 'pointer',
    display: 'flex',
    gap: 12,
    alignItems: 'flex-start'
  }
}, React.createElement("div", {
  style: {
    width: 26,
    height: 26,
    borderRadius: 6,
    background: sel ? aT.accent : aT.panelMute,
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0
  }
}, React.cloneElement(icon, {
  stroke: sel ? '#fff' : aT.textMute
})), React.createElement("div", {
  style: {
    flex: 1,
    minWidth: 0
  }
}, React.createElement("div", {
  style: {
    fontSize: 13,
    color: aT.text,
    fontFamily: aT.font,
    lineHeight: 1.3
  }
}, query), React.createElement("div", {
  style: {
    fontSize: 11,
    color: aT.textMute,
    marginTop: 3
  }
}, sub)), result && React.createElement("div", {
  style: {
    fontSize: 10.5,
    fontFamily: aT.mono,
    color: aT.textDim,
    flexShrink: 0,
    alignSelf: 'center'
  }
}, result));
const AskGroup = ({
  label,
  children
}) => React.createElement("div", {
  style: {
    padding: '6px 8px'
  }
}, React.createElement("div", {
  style: {
    padding: '4px 12px',
    fontSize: 10,
    fontFamily: aT.mono,
    color: aT.textDim,
    textTransform: 'uppercase',
    letterSpacing: '0.06em'
  }
}, label), children);
const AskBar = () => React.createElement("div", {
  style: {
    position: 'absolute',
    top: 80,
    left: '50%',
    transform: 'translateX(-50%)',
    width: 620,
    background: aT.panel,
    border: `1px solid ${aT.border}`,
    borderRadius: 14,
    boxShadow: '0 30px 80px rgba(60,52,30,0.30)',
    overflow: 'hidden',
    zIndex: 20
  }
}, React.createElement("div", {
  style: {
    padding: '18px 22px',
    borderBottom: `1px solid ${aT.borderSoft}`,
    display: 'flex',
    alignItems: 'center',
    gap: 14
  }
}, React.createElement(Sparkle, {
  size: 18,
  color: aT.accent
}), React.createElement("div", {
  style: {
    flex: 1,
    fontSize: 17,
    color: aT.text,
    lineHeight: 1,
    fontFamily: aT.font,
    letterSpacing: '-0.005em',
    display: 'flex',
    alignItems: 'center',
    gap: 1
  }
}, "translate Hands descriptions to Swedish", React.createElement("span", {
  style: {
    width: 1.5,
    height: 17,
    background: aT.accent,
    animation: 'blink 1s infinite'
  }
})), React.createElement("span", {
  style: {
    padding: '3px 8px',
    background: aT.panelMute,
    borderRadius: 4,
    fontFamily: aT.mono,
    fontSize: 11,
    color: aT.textMute
  }
}, "esc")), React.createElement("div", {
  style: {
    padding: '12px 22px',
    background: aT.accentSoft,
    borderBottom: `1px solid ${aT.borderSoft}`,
    display: 'flex',
    alignItems: 'center',
    gap: 12
  }
}, React.createElement("div", {
  style: {
    flex: 1
  }
}, React.createElement("div", {
  style: {
    fontSize: 12,
    color: aT.accent,
    fontWeight: 500
  }
}, "Will translate 47 descriptions \xB7 EN \u2192 SV \xB7 ~ 6 sec"), React.createElement("div", {
  style: {
    fontSize: 11,
    color: aT.textMute,
    marginTop: 3,
    lineHeight: 1.45
  }
}, "Saved as language variant. Originals untouched. You can review each before publishing.")), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 12,
    padding: '7px 14px',
    background: aT.accent,
    color: '#fff',
    borderRadius: 6,
    fontWeight: 500
  }
}, "Run \u21B5")), React.createElement("div", {
  style: {
    maxHeight: 340,
    overflow: 'auto'
  }
}, React.createElement(AskGroup, {
  label: "Did you mean"
}, React.createElement(AskExample, {
  sel: true,
  icon: React.createElement("svg", {
    width: "13",
    height: "13",
    viewBox: "0 0 24 24",
    fill: "none",
    strokeWidth: "1.8"
  }, React.createElement("path", {
    d: "M5 8h14M9 4l-4 8 4 8M12 22l4-10-4-10"
  })),
  query: "Translate 47 Hands descriptions \xB7 EN \u2192 Swedish",
  sub: "Stored as language variant"
}), React.createElement(AskExample, {
  icon: React.createElement("svg", {
    width: "13",
    height: "13",
    viewBox: "0 0 24 24",
    fill: "none",
    strokeWidth: "1.8"
  }, React.createElement("path", {
    d: "M5 8h14M9 4l-4 8 4 8M12 22l4-10-4-10"
  })),
  query: "Translate 312 products \xB7 EN \u2192 Swedish",
  sub: "All categories, not just Hands"
})), React.createElement(AskGroup, {
  label: "Other things you might want"
}, React.createElement(AskExample, {
  icon: React.createElement("svg", {
    width: "13",
    height: "13",
    viewBox: "0 0 24 24",
    fill: "none",
    strokeWidth: "1.8"
  }, React.createElement("circle", {
    cx: "11",
    cy: "11",
    r: "7"
  }), React.createElement("path", {
    d: "m21 21-4.3-4.3"
  })),
  query: "Find Hands products without lifestyle photos",
  sub: "Filter the table",
  result: "12 results"
}), React.createElement(AskExample, {
  icon: React.createElement("svg", {
    width: "13",
    height: "13",
    viewBox: "0 0 24 24",
    fill: "none",
    strokeWidth: "1.8"
  }, React.createElement("path", {
    d: "M4 7V4h16v3M9 20h6M12 4v16"
  })),
  query: "Rewrite all Hands descriptions in a more luxe tone",
  sub: "Bulk rewrite \xB7 review before applying"
}), React.createElement(AskExample, {
  icon: React.createElement("svg", {
    width: "13",
    height: "13",
    viewBox: "0 0 24 24",
    fill: "none",
    strokeWidth: "1.8"
  }, React.createElement("polygon", {
    points: "3 11 22 2 13 21 11 13 3 11"
  })),
  query: "Push all Hands updates to Etsy",
  sub: "Only changed fields, since last sync",
  result: "47 will sync"
})), React.createElement(AskGroup, {
  label: "Recent"
}, React.createElement(AskExample, {
  icon: React.createElement("svg", {
    width: "13",
    height: "13",
    viewBox: "0 0 24 24",
    fill: "none",
    strokeWidth: "1.8"
  }, React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "9"
  }), React.createElement("path", {
    d: "M12 7v5l3 2"
  })),
  query: "Make Spring '26 cover headline more poetic",
  sub: "Yesterday \xB7 cover updated"
}), React.createElement(AskExample, {
  icon: React.createElement("svg", {
    width: "13",
    height: "13",
    viewBox: "0 0 24 24",
    fill: "none",
    strokeWidth: "1.8"
  }, React.createElement("circle", {
    cx: "12",
    cy: "12",
    r: "9"
  }), React.createElement("path", {
    d: "M12 7v5l3 2"
  })),
  query: "Clean 12 phone photos and tag them",
  sub: "3 days ago \xB7 12 images updated"
}))), React.createElement("div", {
  style: {
    padding: '10px 22px',
    borderTop: `1px solid ${aT.borderSoft}`,
    background: aT.panelMute,
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    fontSize: 10.5,
    color: aT.textMute,
    fontFamily: aT.mono
  }
}, React.createElement("span", null, React.createElement("kbd", {
  style: kbdStyle
}, "\u2191\u2193"), " navigate"), React.createElement("span", null, React.createElement("kbd", {
  style: kbdStyle
}, "\u21B5"), " run"), React.createElement("span", null, React.createElement("kbd", {
  style: kbdStyle
}, "\u21E5"), " refine"), React.createElement("div", {
  style: {
    flex: 1
  }
}), React.createElement("span", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 5
  }
}, React.createElement(Sparkle, {
  size: 9.5
}), "Produlog AI \xB7 learns from your edits")));
const kbdStyle = {
  padding: '1px 5px',
  background: aT.panel,
  border: `1px solid ${aT.border}`,
  borderRadius: 3,
  fontFamily: 'inherit',
  fontSize: 10
};
const ScrAiCommandBar = () => React.createElement("div", {
  style: {
    width: '100%',
    height: '100%',
    background: aT.bg,
    color: aT.text,
    fontFamily: aT.font,
    display: 'flex',
    flexDirection: 'column',
    position: 'relative'
  }
}, React.createElement("div", {
  style: {
    position: 'absolute',
    inset: 0,
    filter: 'blur(1.5px)',
    opacity: 0.55,
    pointerEvents: 'none'
  }
}, React.createElement(RcTopBar, {
  t: aT
}), React.createElement("div", {
  style: {
    display: 'flex',
    height: 'calc(100% - 48px)'
  }
}, React.createElement(DataTabRail, {
  active: "products"
}), React.createElement("div", {
  style: {
    flex: 1,
    background: aT.panel
  }
}, React.createElement(SotTopStrip, null), React.createElement(SotToolbar, null), React.createElement(TableHead, null), SOT_ROWS.slice(0, 5).map(r => React.createElement(TableRow, {
  key: r.sku,
  row: r
}))))), React.createElement("div", {
  style: {
    position: 'absolute',
    inset: 0,
    background: 'rgba(20, 18, 14, 0.18)',
    pointerEvents: 'none'
  }
}), React.createElement(AskBar, null));
const AiCss = () => React.createElement("style", {
  dangerouslySetInnerHTML: {
    __html: `
    @keyframes blink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0; } }
    @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    @keyframes pulse { 0%, 100% { opacity: 0.4; } 50% { opacity: 1; } }
  `
  }
});
const ScrAiInlineWrapped = () => React.createElement(React.Fragment, null, React.createElement(AiCss, null), React.createElement(ScrAiInline, null));
const ScrAiCommandBarWrapped = () => React.createElement(React.Fragment, null, React.createElement(AiCss, null), React.createElement(ScrAiCommandBar, null));
Object.assign(window, {
  ScrAiInline: ScrAiInlineWrapped,
  ScrAiCommandBar: ScrAiCommandBarWrapped,
  Sparkle,
  AiTrigger,
  DestPill,
  SotTopStrip,
  SotToolbar,
  TableHead,
  TableRow,
  SOT_ROWS,
  DataTabRail,
  AiQuickItem,
  aT
});
})();

/* === variants/scr-ai-architecture.jsx === */
(function(){
const aT2 = rcLT;
const BATCH_ROWS = [{
  sku: 'HND-0421',
  name: 'Cedar Mist',
  en: 'Forest air after light rain. A hand soap that smells like the path home from the studio.',
  sv: 'Skogsluft efter ett lätt regn. En handtvål som doftar som vägen hem från ateljén.',
  status: 'review'
}, {
  sku: 'HND-0418',
  name: 'Sage No. 3',
  en: 'Bright kitchen herb soap — green, clean, leaves no residue.',
  sv: 'Frisk köksörttvål — grön, ren, lämnar inga rester.',
  status: 'accepted'
}, {
  sku: 'HND-0415',
  name: 'Tobacco Vetiver',
  en: 'Smoky, slightly sweet. Our most-requested gift bar.',
  sv: 'Rökig, lätt söt. Vår mest efterfrågade presenttvål.',
  status: 'accepted'
}, {
  sku: 'HND-0411',
  name: 'Linden',
  en: 'Soft floral with a long, quiet lather.',
  sv: 'Mjuk blomdoft med ett långt, stilla lödder.',
  status: 'accepted'
}, {
  sku: 'HND-0408',
  name: 'Birch',
  en: '',
  sv: '—',
  status: 'skipped'
}, {
  sku: 'HND-0405',
  name: 'Pine Wash',
  en: 'Concentrated. A few drops go a long way.',
  sv: 'Koncentrerad. Några droppar räcker långt.',
  status: 'accepted'
}, {
  sku: 'HND-0402',
  name: 'Salt Rose',
  en: 'Coarse exfoliant with rosehip.',
  sv: 'Grov peeling med nyponolja.',
  status: 'running'
}, {
  sku: 'HND-0399',
  name: 'Juniper Smoke',
  en: 'A dry, smoky scent for winter mornings.',
  sv: '',
  status: 'queued'
}, {
  sku: 'HND-0396',
  name: 'Honey & Oat',
  en: 'Soothing, slightly sweet, with rolled oats for gentle exfoliation.',
  sv: '',
  status: 'queued'
}];
const StatusDot = ({
  status
}) => {
  const map = {
    accepted: {
      color: '#3a8a4a',
      label: 'Accepted'
    },
    review: {
      color: aT2.accent,
      label: 'Review'
    },
    running: {
      color: aT2.warn,
      label: 'Translating…'
    },
    queued: {
      color: aT2.textDim,
      label: 'Queued'
    },
    skipped: {
      color: aT2.textDim,
      label: 'Skipped'
    }
  }[status];
  return React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      fontSize: 10.5,
      color: map.color,
      fontFamily: aT2.mono
    }
  }, status === 'running' ? React.createElement("div", {
    style: {
      width: 8,
      height: 8,
      borderRadius: 999,
      border: `1.5px solid ${map.color}`,
      borderRightColor: 'transparent',
      animation: 'spin 0.9s linear infinite'
    }
  }) : React.createElement("div", {
    style: {
      width: 5,
      height: 5,
      borderRadius: 999,
      background: map.color
    }
  }), map.label);
};
const DiffRow = ({
  row
}) => React.createElement("div", {
  style: {
    padding: '14px 18px',
    borderBottom: `1px solid ${aT2.borderSoft}`,
    background: row.status === 'review' ? aT2.accentSoft : aT2.panel
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 10
  }
}, React.createElement("span", {
  style: {
    fontSize: 10,
    fontFamily: aT2.mono,
    color: aT2.textDim
  }
}, row.sku), React.createElement("span", {
  style: {
    fontSize: 13,
    fontFamily: aT2.serif,
    fontStyle: 'italic'
  }
}, row.name)), React.createElement(StatusDot, {
  status: row.status
})), row.status !== 'queued' && row.status !== 'skipped' && React.createElement("div", {
  style: {
    display: 'grid',
    gridTemplateColumns: '1fr 12px 1fr',
    gap: 12,
    alignItems: 'flex-start'
  }
}, React.createElement("div", null, React.createElement(Caps, {
  t: aT2,
  style: {
    fontSize: 9
  }
}, "EN"), React.createElement("div", {
  style: {
    fontSize: 11.5,
    color: aT2.textMute,
    marginTop: 4,
    lineHeight: 1.55
  }
}, row.en)), React.createElement("div", {
  style: {
    display: 'grid',
    placeItems: 'center',
    alignSelf: 'center',
    color: aT2.textDim
  }
}, React.createElement(RcIcon, {
  t: aT2,
  size: 11,
  d: React.createElement(React.Fragment, null, React.createElement("path", {
    d: "M5 12h14"
  }), React.createElement("path", {
    d: "M13 5l7 7-7 7"
  }))
})), React.createElement("div", null, React.createElement(Caps, {
  t: aT2,
  style: {
    fontSize: 9
  }
}, "SV"), React.createElement("div", {
  style: {
    fontSize: 11.5,
    color: aT2.text,
    marginTop: 4,
    lineHeight: 1.55,
    fontFamily: aT2.serif,
    fontStyle: 'italic'
  }
}, row.sv))), row.status === 'queued' && React.createElement("div", {
  style: {
    fontSize: 11,
    color: aT2.textDim,
    lineHeight: 1.5
  }
}, row.en), row.status === 'skipped' && React.createElement("div", {
  style: {
    fontSize: 11,
    color: aT2.textDim,
    fontStyle: 'italic'
  }
}, "No description to translate"), row.status === 'review' && React.createElement("div", {
  style: {
    display: 'flex',
    gap: 6,
    marginTop: 12
  }
}, React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11,
    padding: '5px 11px',
    background: aT2.accent,
    color: '#fff',
    borderRadius: 5,
    fontWeight: 500
  }
}, "Use this"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11,
    padding: '5px 11px',
    border: `1px solid ${aT2.border}`,
    borderRadius: 5
  }
}, "Edit"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11,
    padding: '5px 11px',
    border: `1px solid ${aT2.border}`,
    borderRadius: 5
  }
}, "Try variation"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11,
    padding: '5px 9px',
    color: aT2.textMute
  }
}, "Skip")));
const BatchHeader = () => React.createElement("div", {
  style: {
    flexShrink: 0,
    padding: '16px 22px',
    background: aT2.panel,
    borderBottom: `1px solid ${aT2.borderSoft}`,
    display: 'flex',
    alignItems: 'flex-start',
    gap: 18
  }
}, React.createElement("div", {
  style: {
    width: 36,
    height: 36,
    borderRadius: 8,
    background: aT2.accentSoft,
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0
  }
}, React.createElement(Sparkle, {
  size: 18
})), React.createElement("div", {
  style: {
    flex: 1
  }
}, React.createElement(Caps, {
  t: aT2
}, "AI batch \xB7 Translate"), React.createElement("div", {
  style: {
    fontSize: 16,
    fontWeight: 600,
    marginTop: 3
  }
}, "47 Hands descriptions \xB7 English \u2192 Swedish"), React.createElement("div", {
  style: {
    fontSize: 11.5,
    color: aT2.textMute,
    marginTop: 5,
    lineHeight: 1.5
  }
}, "Stored as language variant. Originals untouched. Auto-accept when confidence is high \u2014 review only the rest.")), React.createElement("div", {
  style: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: 6
  }
}, React.createElement(Pill, {
  t: aT2,
  tone: "ok"
}, React.createElement("span", {
  style: {
    width: 5,
    height: 5,
    borderRadius: 999,
    background: '#3a8a4a'
  }
}), " 32 auto-accepted"), React.createElement(Pill, {
  t: aT2,
  tone: "accent"
}, React.createElement("span", {
  style: {
    width: 5,
    height: 5,
    borderRadius: 999,
    background: aT2.accent
  }
}), " 1 needs review"), React.createElement(Pill, {
  t: aT2
}, React.createElement("span", {
  style: {
    width: 5,
    height: 5,
    borderRadius: 999,
    background: aT2.textDim
  }
}), " 14 queued")));
const BatchProgressBar = () => React.createElement("div", {
  style: {
    flexShrink: 0,
    padding: '12px 22px',
    background: aT2.panel,
    borderBottom: `1px solid ${aT2.borderSoft}`,
    display: 'flex',
    alignItems: 'center',
    gap: 14
  }
}, React.createElement("div", {
  style: {
    flex: 1,
    height: 5,
    background: aT2.border,
    borderRadius: 999,
    overflow: 'hidden',
    position: 'relative'
  }
}, React.createElement("div", {
  style: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: '70%',
    background: aT2.accent
  }
}), React.createElement("div", {
  style: {
    position: 'absolute',
    left: '70%',
    top: 0,
    bottom: 0,
    width: 3,
    background: aT2.accent,
    animation: 'pulse 1.4s ease-in-out infinite'
  }
})), React.createElement("span", {
  style: {
    fontSize: 11,
    fontFamily: aT2.mono,
    color: aT2.text
  }
}, "33 / 47"), React.createElement("span", {
  style: {
    fontSize: 11,
    fontFamily: aT2.mono,
    color: aT2.textMute
  }
}, "~ 4 sec left"), React.createElement("span", {
  style: {
    width: 1,
    height: 14,
    background: aT2.borderSoft
  }
}), React.createElement("span", {
  style: {
    fontSize: 11,
    fontFamily: aT2.mono,
    color: aT2.textMute
  }
}, "0.12 credits used"));
const BatchInspector = () => React.createElement(React.Fragment, null, React.createElement("div", {
  style: {
    padding: '14px 16px',
    borderBottom: `1px solid ${aT2.borderSoft}`
  }
}, React.createElement(Caps, {
  t: aT2
}, "Batch settings"), React.createElement("div", {
  style: {
    fontSize: 14,
    fontWeight: 600,
    marginTop: 3
  }
}, "Translation")), React.createElement(InspectorGroup, {
  t: aT2,
  title: "From / to"
}, React.createElement(InspectorRow, {
  t: aT2,
  label: "From"
}, React.createElement(InspValue, {
  t: aT2
}, "English (auto)")), React.createElement(InspectorRow, {
  t: aT2,
  label: "To"
}, React.createElement(InspValue, {
  t: aT2
}, "Swedish \xB7 sv-SE")), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11,
    color: aT2.accent,
    padding: '2px 0'
  }
}, "+ Add another language")), React.createElement(InspectorGroup, {
  t: aT2,
  title: "Tone & style"
}, React.createElement(InspectorRow, {
  t: aT2,
  label: "Tone"
}, React.createElement(Segmented, {
  t: aT2,
  options: ['Brand', 'Neutral', 'Casual'],
  value: "Brand"
})), React.createElement("div", {
  style: {
    padding: '8px 10px',
    background: aT2.panelMute,
    borderRadius: 5,
    fontSize: 10.5,
    color: aT2.textMute,
    lineHeight: 1.5
  }
}, "Brand voice learned from 86 of your existing Atelier descriptions. Calm, sensory, short sentences.")), React.createElement(InspectorGroup, {
  t: aT2,
  title: "Confidence"
}, React.createElement(InspectorRow, {
  t: aT2,
  label: "Auto-accept"
}, React.createElement(Segmented, {
  t: aT2,
  options: ['High', 'Medium', 'None'],
  value: "High"
})), React.createElement("div", {
  style: {
    fontSize: 10.5,
    color: aT2.textMute,
    lineHeight: 1.5
  }
}, "High confidence translations apply automatically. Lower confidence comes to you for review.")), React.createElement(InspectorGroup, {
  t: aT2,
  title: "Where it lands"
}, React.createElement("div", {
  style: {
    fontSize: 11,
    color: aT2.textMute,
    lineHeight: 1.5
  }
}, "Stored on each product as ", React.createElement("span", {
  style: {
    fontFamily: aT2.mono,
    color: aT2.text
  }
}, "description.sv"), ". Used automatically when a Swedish catalog or store is selected."), React.createElement("div", {
  style: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4
  }
}, React.createElement(CheckbookItem, {
  label: "Spring '26 SV catalog",
  checked: true
}), React.createElement(CheckbookItem, {
  label: "Shopify \xB7 SE store",
  checked: true
}), React.createElement(CheckbookItem, {
  label: "Squarespace \xB7 multilang"
}))));
const CheckbookItem = ({
  label,
  checked
}) => React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 8
  }
}, React.createElement(Checkbox, {
  checked: checked,
  t: aT2
}), React.createElement("span", {
  style: {
    fontSize: 11.5,
    color: checked ? aT2.text : aT2.textMute
  }
}, label));
const ScrAiBatch = () => React.createElement("div", {
  style: {
    width: '100%',
    height: '100%',
    background: aT2.bg,
    color: aT2.text,
    fontFamily: aT2.font,
    display: 'flex',
    flexDirection: 'column'
  }
}, React.createElement(RcTopBar, {
  t: aT2
}), React.createElement("div", {
  style: {
    flex: 1,
    display: 'flex',
    minHeight: 0
  }
}, React.createElement(DataTabRail, {
  active: "products"
}), React.createElement("div", {
  style: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0
  }
}, React.createElement(BatchHeader, null), React.createElement(BatchProgressBar, null), React.createElement("div", {
  style: {
    flex: 1,
    overflow: 'auto'
  }
}, BATCH_ROWS.map(r => React.createElement(DiffRow, {
  key: r.sku,
  row: r
}))), React.createElement("div", {
  style: {
    flexShrink: 0,
    padding: '12px 22px',
    borderTop: `1px solid ${aT2.borderSoft}`,
    background: aT2.panel,
    display: 'flex',
    alignItems: 'center',
    gap: 10
  }
}, React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 11.5,
    color: aT2.textMute
  }
}, "Pause batch"), React.createElement("div", {
  style: {
    flex: 1
  }
}), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 12,
    padding: '8px 14px',
    border: `1px solid ${aT2.border}`,
    borderRadius: 6
  }
}, "Review later"), React.createElement("button", {
  style: {
    all: 'unset',
    cursor: 'pointer',
    fontSize: 12,
    padding: '8px 14px',
    background: aT2.accent,
    color: '#fff',
    borderRadius: 6,
    fontWeight: 500
  }
}, "Accept all 32 & finish"))), React.createElement("div", {
  style: {
    width: 300,
    flexShrink: 0,
    background: aT2.panel,
    borderLeft: `1px solid ${aT2.border}`,
    overflow: 'auto'
  }
}, React.createElement(BatchInspector, null))));
const ArchHeader = () => React.createElement("div", {
  style: {
    padding: '24px 32px 18px',
    borderBottom: `1px solid ${aT2.borderSoft}`,
    background: aT2.panel
  }
}, React.createElement(Caps, {
  t: aT2
}, "AI architecture \xB7 internal reference"), React.createElement("div", {
  style: {
    fontFamily: aT2.serif,
    fontSize: 28,
    fontStyle: 'italic',
    letterSpacing: '-0.02em',
    marginTop: 6,
    color: aT2.text
  }
}, "What runs where, and what it costs."), React.createElement("div", {
  style: {
    fontSize: 12.5,
    color: aT2.textMute,
    marginTop: 8,
    maxWidth: 700,
    lineHeight: 1.55
  }
}, "Produlog wraps several GenAI services behind one credit currency. Users see ", React.createElement("strong", {
  style: {
    color: aT2.text
  }
}, "credits"), ". We see provider routing, caching, and fallbacks."));
const TextChip = ({
  children,
  style
}) => React.createElement("div", {
  style: {
    padding: '4px 9px',
    background: aT2.panel,
    border: `1px solid ${aT2.border}`,
    borderRadius: 5,
    fontSize: 10.5,
    fontFamily: aT2.mono,
    color: aT2.text,
    ...style
  }
}, children);
const ServiceCard = ({
  name,
  role,
  models,
  cost,
  latency,
  cached,
  accent
}) => React.createElement("div", {
  style: {
    background: aT2.panel,
    border: `1px solid ${aT2.border}`,
    borderRadius: 8,
    padding: 14,
    display: 'flex',
    flexDirection: 'column',
    gap: 10
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 10
  }
}, React.createElement("div", {
  style: {
    width: 28,
    height: 28,
    borderRadius: 6,
    background: accent + '20',
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0
  }
}, React.createElement("div", {
  style: {
    width: 12,
    height: 12,
    borderRadius: 3,
    background: accent
  }
})), React.createElement("div", {
  style: {
    flex: 1,
    minWidth: 0
  }
}, React.createElement("div", {
  style: {
    fontSize: 12,
    fontWeight: 600
  }
}, name), React.createElement("div", {
  style: {
    fontSize: 10.5,
    color: aT2.textMute,
    marginTop: 1,
    lineHeight: 1.4
  }
}, role))), React.createElement("div", {
  style: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 4
  }
}, models.map(m => React.createElement(TextChip, {
  key: m,
  style: {
    fontSize: 9.5,
    padding: '2px 6px'
  }
}, m))), React.createElement("div", {
  style: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTop: `1px solid ${aT2.borderSoft}`,
    fontSize: 10,
    fontFamily: aT2.mono,
    color: aT2.textMute
  }
}, React.createElement("span", null, cost), React.createElement("span", null, latency), cached && React.createElement("span", {
  style: {
    color: '#3a8a4a'
  }
}, cached)));
const FlowNode = ({
  title,
  sub,
  accent,
  style
}) => React.createElement("div", {
  style: {
    padding: '10px 14px',
    background: aT2.panel,
    border: `2px solid ${accent || aT2.border}`,
    borderRadius: 8,
    display: 'flex',
    flexDirection: 'column',
    gap: 3,
    minWidth: 130,
    boxShadow: '0 2px 8px rgba(60,52,30,0.04)',
    ...style
  }
}, React.createElement("div", {
  style: {
    fontSize: 11.5,
    fontWeight: 600,
    color: aT2.text
  }
}, title), sub && React.createElement("div", {
  style: {
    fontSize: 10,
    color: aT2.textMute,
    fontFamily: aT2.mono
  }
}, sub));
const ScrAiArchitecture = () => React.createElement("div", {
  style: {
    width: '100%',
    height: '100%',
    background: aT2.bg,
    color: aT2.text,
    fontFamily: aT2.font,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden'
  }
}, React.createElement(ArchHeader, null), React.createElement("div", {
  style: {
    flex: 1,
    overflow: 'auto',
    padding: '24px 32px'
  }
}, React.createElement(Caps, {
  t: aT2,
  style: {
    marginBottom: 14
  }
}, "Request flow"), React.createElement("div", {
  style: {
    background: aT2.panel,
    border: `1px solid ${aT2.border}`,
    borderRadius: 10,
    padding: '28px 24px',
    position: 'relative',
    marginBottom: 28
  }
}, React.createElement("div", {
  style: {
    display: 'grid',
    gridTemplateColumns: '1fr 28px 1.2fr 28px 1.4fr',
    gap: 0,
    alignItems: 'center'
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8
  }
}, React.createElement(Caps, {
  t: aT2,
  style: {
    marginBottom: 4
  }
}, "User action"), React.createElement(FlowNode, {
  title: "Rewrite description",
  sub: "from \u2726 inline"
}), React.createElement(FlowNode, {
  title: "Translate batch",
  sub: "from \u2318K"
}), React.createElement(FlowNode, {
  title: "Remove background",
  sub: "from image library"
}), React.createElement(FlowNode, {
  title: "Phone \u2192 studio",
  sub: "from image library"
}), React.createElement(FlowNode, {
  title: "Generate variant",
  sub: "from product card"
}), React.createElement(FlowNode, {
  title: "Suggest tags",
  sub: "auto \xB7 background"
})), React.createElement("div", {
  style: {
    display: 'flex',
    justifyContent: 'center'
  }
}, React.createElement("svg", {
  width: "28",
  height: "14",
  viewBox: "0 0 28 14",
  fill: "none"
}, React.createElement("path", {
  d: "M2 7h22M20 3l4 4-4 4",
  stroke: aT2.textDim,
  strokeWidth: "1.4",
  strokeLinecap: "round"
}))), React.createElement("div", {
  style: {
    background: aT2.accentSoft,
    border: `1.5px solid ${aT2.accent}`,
    borderRadius: 10,
    padding: 16,
    display: 'flex',
    flexDirection: 'column',
    gap: 10
  }
}, React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 6
  }
}, React.createElement(Sparkle, {
  size: 13
}), React.createElement("div", {
  style: {
    fontSize: 13,
    fontWeight: 600
  }
}, "Produlog AI layer")), React.createElement(FlowItem, {
  icon: "route",
  title: "Route",
  sub: "Pick provider \xB7 cost vs. quality"
}), React.createElement(FlowItem, {
  icon: "brand",
  title: "Brand context",
  sub: "Inject style ref + tone"
}), React.createElement(FlowItem, {
  icon: "cache",
  title: "Cache",
  sub: "Hash inputs \xB7 72h"
}), React.createElement(FlowItem, {
  icon: "meter",
  title: "Meter",
  sub: "Tally credits \xB7 per workspace"
}), React.createElement(FlowItem, {
  icon: "fall",
  title: "Fallback",
  sub: "If provider fails \xB7 retry on B"
}), React.createElement(FlowItem, {
  icon: "audit",
  title: "Audit",
  sub: "Log inputs for \u2018change history\u2019"
})), React.createElement("div", {
  style: {
    display: 'flex',
    justifyContent: 'center'
  }
}, React.createElement("svg", {
  width: "28",
  height: "14",
  viewBox: "0 0 28 14",
  fill: "none"
}, React.createElement("path", {
  d: "M2 7h22M20 3l4 4-4 4",
  stroke: aT2.textDim,
  strokeWidth: "1.4",
  strokeLinecap: "round"
}))), React.createElement("div", {
  style: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8
  }
}, React.createElement(Caps, {
  t: aT2,
  style: {
    marginBottom: 4
  }
}, "Providers"), React.createElement(ProviderRow, {
  accent: "#d77c5c",
  name: "Anthropic Claude",
  use: "Text \xB7 rewrite, brand tone, computed fields"
}), React.createElement(ProviderRow, {
  accent: "#10a37f",
  name: "OpenAI GPT",
  use: "Text \xB7 long-form, SEO drafts"
}), React.createElement(ProviderRow, {
  accent: "#0084ff",
  name: "DeepL",
  use: "Translation \xB7 31 languages"
}), React.createElement(ProviderRow, {
  accent: "#7e3ff2",
  name: "Replicate \xB7 BiRefNet",
  use: "Image \xB7 cutout / bg remove"
}), React.createElement(ProviderRow, {
  accent: "#ff5252",
  name: "FAL \xB7 Recraft / Flux",
  use: "Image \xB7 scene swap, gen variants"
}), React.createElement(ProviderRow, {
  accent: "#6b6960",
  name: "Local \xB7 sharp + ML.js",
  use: "Resize, format, basic OCR"
})))), React.createElement(Caps, {
  t: aT2,
  style: {
    marginBottom: 14
  }
}, "Operation \xB7 credits \xB7 user-facing cost"), React.createElement("div", {
  style: {
    background: aT2.panel,
    border: `1px solid ${aT2.border}`,
    borderRadius: 10,
    overflow: 'hidden',
    marginBottom: 24
  }
}, React.createElement("div", {
  style: {
    display: 'grid',
    gridTemplateColumns: '2fr 1.5fr 1fr 1fr 1fr',
    background: aT2.panelMute,
    padding: '10px 16px',
    fontSize: 10,
    fontFamily: aT2.mono,
    color: aT2.textMute,
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    borderBottom: `1px solid ${aT2.border}`
  }
}, React.createElement("div", null, "Operation"), React.createElement("div", null, "Primary provider"), React.createElement("div", null, "Credits"), React.createElement("div", null, "Latency"), React.createElement("div", null, "Cached?")), [{
  op: 'Rewrite description (single)',
  prov: 'Claude Haiku',
  credits: '0.001',
  lat: '0.4s',
  cache: '72h hash'
}, {
  op: 'Translate · per description',
  prov: 'DeepL',
  credits: '0.0003',
  lat: '0.1s',
  cache: 'forever'
}, {
  op: 'Suggest tags (image + name)',
  prov: 'Claude Sonnet · Vision',
  credits: '0.002',
  lat: '0.6s',
  cache: 'forever'
}, {
  op: 'SEO check · Etsy',
  prov: 'GPT-4o-mini',
  credits: '0.002',
  lat: '0.5s',
  cache: '24h'
}, {
  op: 'Background remove',
  prov: 'BiRefNet on Replicate',
  credits: '0.01',
  lat: '1.8s',
  cache: 'forever'
}, {
  op: 'Scene swap (white → marble)',
  prov: 'FAL · Flux Kontext',
  credits: '0.05',
  lat: '4s',
  cache: 'forever'
}, {
  op: 'Phone photo → studio',
  prov: 'FAL · Recraft v3',
  credits: '0.08',
  lat: '6s',
  cache: 'forever'
}, {
  op: 'Generate angle variant',
  prov: 'FAL · Flux + edit',
  credits: '0.10',
  lat: '8s',
  cache: 'forever'
}].map((r, i) => React.createElement("div", {
  key: i,
  style: {
    display: 'grid',
    gridTemplateColumns: '2fr 1.5fr 1fr 1fr 1fr',
    padding: '10px 16px',
    fontSize: 11.5,
    borderBottom: i < 7 ? `1px solid ${aT2.borderSoft}` : 'none',
    alignItems: 'center'
  }
}, React.createElement("div", {
  style: {
    color: aT2.text
  }
}, r.op), React.createElement("div", {
  style: {
    color: aT2.textMute
  }
}, r.prov), React.createElement("div", {
  style: {
    fontFamily: aT2.mono,
    color: aT2.text
  }
}, r.credits), React.createElement("div", {
  style: {
    fontFamily: aT2.mono,
    color: aT2.textMute
  }
}, r.lat), React.createElement("div", {
  style: {
    fontFamily: aT2.mono,
    color: '#3a8a4a'
  }
}, r.cache)))), React.createElement("div", {
  style: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: 14,
    marginBottom: 20
  }
}, React.createElement(PlanCard, {
  plan: "Starter",
  price: "Free",
  credits: "20",
  rough: "\u2248 2 phone photos cleaned"
}), React.createElement(PlanCard, {
  plan: "Studio",
  price: "$29 / mo",
  credits: "500",
  rough: "\u2248 50 phone photos + unlimited text",
  highlight: true
}), React.createElement(PlanCard, {
  plan: "Atelier",
  price: "$99 / mo",
  credits: "2 500",
  rough: "\u2248 Whole catalog generated + reserved capacity"
})), React.createElement("div", {
  style: {
    padding: '14px 18px',
    background: aT2.panel,
    border: `1px solid ${aT2.border}`,
    borderRadius: 8,
    display: 'flex',
    gap: 12,
    alignItems: 'flex-start'
  }
}, React.createElement("div", {
  style: {
    width: 28,
    height: 28,
    borderRadius: 6,
    background: aT2.accentSoft,
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0
  }
}, React.createElement("svg", {
  width: "14",
  height: "14",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: aT2.accent,
  strokeWidth: "1.8"
}, React.createElement("circle", {
  cx: "12",
  cy: "12",
  r: "9"
}), React.createElement("path", {
  d: "M12 7v6M12 17h.01"
}))), React.createElement("div", {
  style: {
    flex: 1,
    fontSize: 12,
    color: aT2.textMute,
    lineHeight: 1.55
  }
}, React.createElement("strong", {
  style: {
    color: aT2.text
  }
}, "Bring your own key (BYOK)"), " available on Atelier plan \u2014 connect your own Anthropic, OpenAI, FAL keys and pay providers directly. Reduces Produlog credit usage by ~ 80%. Useful for teams already on enterprise GenAI contracts."))));
const FlowItem = ({
  icon,
  title,
  sub
}) => {
  const d = {
    route: React.createElement(React.Fragment, null, React.createElement("path", {
      d: "M3 12h4l3-9 4 18 3-9h4"
    })),
    brand: React.createElement(React.Fragment, null, React.createElement("circle", {
      cx: "12",
      cy: "12",
      r: "9"
    }), React.createElement("circle", {
      cx: "12",
      cy: "12",
      r: "4"
    })),
    cache: React.createElement(React.Fragment, null, React.createElement("path", {
      d: "M21 12c0 4-4 8-9 8s-9-4-9-8 4-8 9-8 9 4 9 8z"
    }), React.createElement("path", {
      d: "M12 4v8l4 2"
    })),
    meter: React.createElement(React.Fragment, null, React.createElement("path", {
      d: "M3 21h18M5 17h2v4H5zM10 13h2v8h-2zM15 9h2v12h-2zM20 5h2v16h-2z"
    })),
    fall: React.createElement(React.Fragment, null, React.createElement("polyline", {
      points: "23 4 23 10 17 10"
    }), React.createElement("path", {
      d: "M3.51 9a9 9 0 0 1 14.85-3.36L23 10"
    })),
    audit: React.createElement(React.Fragment, null, React.createElement("path", {
      d: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"
    }), React.createElement("polyline", {
      points: "14 2 14 8 20 8"
    }), React.createElement("path", {
      d: "M9 14h6M9 18h4"
    }))
  }[icon];
  return React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 9
    }
  }, React.createElement("div", {
    style: {
      width: 22,
      height: 22,
      borderRadius: 5,
      background: aT2.panel,
      display: 'grid',
      placeItems: 'center',
      flexShrink: 0
    }
  }, React.createElement("svg", {
    width: "12",
    height: "12",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: aT2.accent,
    strokeWidth: "1.6",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }, d)), React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, React.createElement("div", {
    style: {
      fontSize: 11.5,
      fontWeight: 500,
      color: aT2.text
    }
  }, title), React.createElement("div", {
    style: {
      fontSize: 10,
      color: aT2.textMute,
      fontFamily: aT2.mono,
      marginTop: 1
    }
  }, sub)));
};
const ProviderRow = ({
  accent,
  name,
  use
}) => React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '8px 11px',
    background: aT2.panel,
    border: `1px solid ${aT2.border}`,
    borderRadius: 7
  }
}, React.createElement("div", {
  style: {
    width: 8,
    height: 24,
    borderRadius: 2,
    background: accent,
    flexShrink: 0
  }
}), React.createElement("div", {
  style: {
    flex: 1,
    minWidth: 0
  }
}, React.createElement("div", {
  style: {
    fontSize: 11.5,
    fontWeight: 600
  }
}, name), React.createElement("div", {
  style: {
    fontSize: 10.5,
    color: aT2.textMute,
    marginTop: 1
  }
}, use)));
const PlanCard = ({
  plan,
  price,
  credits,
  rough,
  highlight
}) => React.createElement("div", {
  style: {
    padding: 16,
    background: aT2.panel,
    border: highlight ? `2px solid ${aT2.accent}` : `1px solid ${aT2.border}`,
    borderRadius: 8,
    position: 'relative'
  }
}, highlight && React.createElement("div", {
  style: {
    position: 'absolute',
    top: -10,
    left: 14,
    background: aT2.accent,
    color: '#fff',
    fontSize: 9.5,
    fontFamily: aT2.mono,
    padding: '2px 8px',
    borderRadius: 4,
    letterSpacing: '0.04em'
  }
}, "POPULAR"), React.createElement(Caps, {
  t: aT2
}, plan), React.createElement("div", {
  style: {
    fontFamily: aT2.serif,
    fontSize: 22,
    fontStyle: 'italic',
    marginTop: 4,
    color: aT2.text
  }
}, price), React.createElement("div", {
  style: {
    marginTop: 12,
    padding: '10px 12px',
    background: aT2.panelMute,
    borderRadius: 5
  }
}, React.createElement("div", {
  style: {
    fontSize: 18,
    fontFamily: aT2.mono,
    color: aT2.text,
    fontWeight: 600
  }
}, credits), React.createElement("div", {
  style: {
    fontSize: 10,
    color: aT2.textMute,
    marginTop: 2
  }
}, "credits / month")), React.createElement("div", {
  style: {
    fontSize: 11,
    color: aT2.textMute,
    marginTop: 10,
    lineHeight: 1.5
  }
}, rough));
const ScrAiInjectCss = () => React.createElement("style", {
  dangerouslySetInnerHTML: {
    __html: `
    @keyframes blink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0; } }
    @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    @keyframes pulse { 0%, 100% { opacity: 0.4; } 50% { opacity: 1; } }
  `
  }
});
const ScrAiBatchWrapped = () => React.createElement(React.Fragment, null, React.createElement(ScrAiInjectCss, null), React.createElement(ScrAiBatch, null));
const ScrAiArchWrapped = () => React.createElement(React.Fragment, null, React.createElement(ScrAiInjectCss, null), React.createElement(ScrAiArchitecture, null));
Object.assign(window, {
  ScrAiBatch: ScrAiBatchWrapped,
  ScrAiArchitecture: ScrAiArchWrapped,
  ScrAiInjectCss
});
})();

/* === inline App from index.html === */
(function(){
const ART_W = 1320;
const ART_H = 820;
const App = () => /*#__PURE__*/React.createElement(DesignCanvas, null, /*#__PURE__*/React.createElement(DCSection, {
  id: "intro",
  title: "V\xE4nsterpanel \u2014 utforskningar",
  subtitle: "Tre riktningar, samma app \xB7 klicka maximera-ikonen f\xF6r fullsk\xE4rm"
}, /*#__PURE__*/React.createElement(DCArtboard, {
  id: "brief",
  label: "Brief & l\xE4sanvisning",
  width: 460,
  height: ART_H,
  style: {
    background: '#fffdf6'
  }
}, /*#__PURE__*/React.createElement("div", {
  style: {
    width: '100%',
    height: '100%',
    padding: '36px 32px',
    boxSizing: 'border-box',
    fontFamily: 'Geist, system-ui',
    color: '#2a261c',
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
    overflow: 'auto'
  }
}, /*#__PURE__*/React.createElement("div", {
  style: {
    fontSize: 11,
    fontFamily: 'Geist Mono, monospace',
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
    color: '#8a7a5a'
  }
}, "Sammanfattning"), /*#__PURE__*/React.createElement("div", {
  style: {
    fontSize: 22,
    fontWeight: 600,
    lineHeight: 1.2,
    letterSpacing: '-0.01em'
  }
}, "Tre riktningar att v\xE4lja mellan \u2014 eller blanda"), /*#__PURE__*/React.createElement("div", {
  style: {
    fontSize: 13.5,
    lineHeight: 1.55,
    color: '#5a4c38'
  }
}, "Alla tre l\xF6ser samma fyra grundproblem fr\xE5n analysen: typografi & f\xE4rger p\xE5 flera st\xE4llen, otydligt arbetsfl\xF6de, g\xF6md mall-v\xE4ljare, samt fr\xE5nkopplad data-vy."), /*#__PURE__*/React.createElement("div", {
  style: {
    height: 1,
    background: '#e6dfcc',
    margin: '6px 0'
  }
}), [{
  n: '1',
  t: 'Steps',
  body: 'Ljus, novis-först. Numrerad wizard (1–5). Mall är hjälte i steg 1. Power-läge når-bart längst ner. Bäst för: snabbt resultat, första gången.',
  tag: 'CANVA-VIBE',
  color: '#7c5cff'
}, {
  n: '2',
  t: 'Smart',
  body: 'Mörk, AI-driven. Kommandofält + förslag-chips uppe. "47 products × 6 columns"-rad kopplar data till design. Brand Kit fast-pinnad nedtill som sanningskälla.',
  tag: 'LINEAR-VIBE',
  color: '#d8f24a'
}, {
  n: '3',
  t: 'Studio',
  body: 'Ljus, power-user. Outline-rail + alltid-synlig detaljpanel + element-inspector till höger. Tät, numerisk, Adobe/Figma-känsla. Bäst för: full kontroll.',
  tag: 'ADOBE-VIBE',
  color: '#2563eb'
}].map(v => /*#__PURE__*/React.createElement("div", {
  key: v.n,
  style: {
    display: 'flex',
    gap: 12
  }
}, /*#__PURE__*/React.createElement("div", {
  style: {
    width: 24,
    height: 24,
    background: v.color,
    color: v.color === '#d8f24a' ? '#0a0a0a' : '#fff',
    borderRadius: 6,
    display: 'grid',
    placeItems: 'center',
    fontWeight: 600,
    fontSize: 12,
    flexShrink: 0
  }
}, v.n), /*#__PURE__*/React.createElement("div", {
  style: {
    flex: 1
  }
}, /*#__PURE__*/React.createElement("div", {
  style: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 8,
    marginBottom: 2
  }
}, /*#__PURE__*/React.createElement("div", {
  style: {
    fontSize: 15,
    fontWeight: 600
  }
}, v.t), /*#__PURE__*/React.createElement("div", {
  style: {
    fontSize: 9.5,
    fontFamily: 'Geist Mono, monospace',
    padding: '1.5px 5px',
    background: v.color,
    color: v.color === '#d8f24a' ? '#0a0a0a' : '#fff',
    borderRadius: 3,
    letterSpacing: '0.05em'
  }
}, v.tag)), /*#__PURE__*/React.createElement("div", {
  style: {
    fontSize: 12.5,
    lineHeight: 1.5,
    color: '#5a4c38'
  }
}, v.body)))), /*#__PURE__*/React.createElement("div", {
  style: {
    height: 1,
    background: '#e6dfcc',
    margin: '6px 0'
  }
}), /*#__PURE__*/React.createElement("div", {
  style: {
    fontSize: 11,
    fontFamily: 'Geist Mono, monospace',
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
    color: '#8a7a5a'
  }
}, "Gemensamma flytt"), /*#__PURE__*/React.createElement("ul", {
  style: {
    fontSize: 12.5,
    lineHeight: 1.55,
    color: '#5a4c38',
    margin: 0,
    paddingLeft: 18
  }
}, /*#__PURE__*/React.createElement("li", null, "Brand Kit blir ", /*#__PURE__*/React.createElement("b", null, "k\xE4lla till sanning"), " f\xF6r typsnitt + f\xE4rger + logga."), /*#__PURE__*/React.createElement("li", null, "Typography och Colors finns inte l\xE4ngre dubbelt \u2014 de bor i Brand Kit och appliceras automatiskt."), /*#__PURE__*/React.createElement("li", null, "Data-fliken \xE4r inte l\xE4ngre en separat v\xE4rld \u2014 produkturval syns alltid i design-vyn."), /*#__PURE__*/React.createElement("li", null, "Page Size blir ett mindre setup-val, inte j\xE4mb\xF6rdigt med design-beslut."), /*#__PURE__*/React.createElement("li", null, "\"Click any text to edit\" \xE4r inte l\xE4ngre en tooltip \u2014 det syns i en dedikerad inspector-panel."))))), /*#__PURE__*/React.createElement(DCSection, {
  id: "variants",
  title: "V\xE4nsterpanel \u2014 tre varianter",
  subtitle: "App-kontext visas s\xE5 panelen ses d\xE4r den faktiskt lever"
}, /*#__PURE__*/React.createElement(DCArtboard, {
  id: "v1",
  label: "V1 \xB7 Steps \u2014 ljus, wizard, novis-f\xF6rst",
  width: ART_W,
  height: ART_H
}, /*#__PURE__*/React.createElement(V1Steps, null)), /*#__PURE__*/React.createElement(DCArtboard, {
  id: "v2",
  label: "V2 \xB7 Smart \u2014 m\xF6rk, AI + adaptiv",
  width: ART_W,
  height: ART_H
}, /*#__PURE__*/React.createElement(V2Smart, null)), /*#__PURE__*/React.createElement(DCArtboard, {
  id: "v3",
  label: "V3 \xB7 Studio \u2014 ljus, power-user, dens",
  width: ART_W,
  height: ART_H
}, /*#__PURE__*/React.createElement(V3Studio, null))), /*#__PURE__*/React.createElement(DCSection, {
  id: "adaptive",
  title: "V4 \xB7 Adaptive \u2014 Simple som default, Pro n\xE4r det beh\xF6vs",
  subtitle: "Klicka togglen i toppen f\xF6r att v\xE4xla mellan l\xE4gen \u2014 eller anv\xE4nd \u201CSwitch to Pro mode\u201D-l\xE4nken l\xE4ngst ner i Simple-l\xE4get"
}, /*#__PURE__*/React.createElement(DCArtboard, {
  id: "v4-simple",
  label: "Default \xB7 Simple mode (V1-vibe)",
  width: 1420,
  height: ART_H
}, /*#__PURE__*/React.createElement(V4Adaptive, null)), /*#__PURE__*/React.createElement(DCArtboard, {
  id: "v4-pro",
  label: "Pro mode (V3-vibe) \u2014 togga med pillet i toppen",
  width: 1420,
  height: ART_H
}, /*#__PURE__*/React.createElement(V4AdaptivePro, null))), /*#__PURE__*/React.createElement(DCSection, {
  id: "deep-dives",
  title: "Mellanlandningar \u2014 fyra fl\xF6den i detalj",
  subtitle: "Hur det ser ut n\xE4r anv\xE4ndaren tar n\xE4sta steg in i en specifik del av appen"
}, /*#__PURE__*/React.createElement(DCArtboard, {
  id: "inline",
  label: "\u2460 Klick p\xE5 text i preview \u2014 inline-popup",
  width: 1420,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrInlineEdit, null)), /*#__PURE__*/React.createElement(DCArtboard, {
  id: "templates",
  label: "\u2461 Browse all templates \u2014 fullscreen-galleri",
  width: 1420,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrTemplates, null)), /*#__PURE__*/React.createElement(DCArtboard, {
  id: "data",
  label: "\u2462 Pick products & data \u2014 rader \xD7 kolumner",
  width: 1420,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrDataPicker, null)), /*#__PURE__*/React.createElement(DCArtboard, {
  id: "brand",
  label: "\u2463 Brand Kit \u2014 sanningsk\xE4llan med 'where applied'",
  width: 1420,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrBrandKit, null))), /*#__PURE__*/React.createElement(DCSection, {
  id: "templates-v2",
  title: "Template gallery v2 \u2014 mallar med full design-DNA",
  subtitle: "Varje mall har palett + typsnitt + layout-rytm. Klick \u2192 detalj-vy med stor preview och alla designval."
}, /*#__PURE__*/React.createElement(DCArtboard, {
  id: "gallery",
  label: "Gallery \u2014 6 mallar med palett + typsnitt synligt",
  width: 1420,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrTemplateGalleryV2, null)), /*#__PURE__*/React.createElement(DCArtboard, {
  id: "detail-atelier",
  label: "Detail: Atelier (serif, terracotta)",
  width: 1420,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrTemplateDetail, null)), /*#__PURE__*/React.createElement(DCArtboard, {
  id: "detail-bauhaus",
  label: "Detail: Bauhaus Block (primaries, bold)",
  width: 1420,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrTemplateDetailBauhaus, null))), /*#__PURE__*/React.createElement(DCSection, {
  id: "composition",
  title: "Composition system \u2014 catalog = Template \xD7 Data \xD7 Content \xD7 Pages",
  subtitle: "The structural answer to \u2018how is Produlog different from Canva\u2019. Everything outside the catalog is reusable."
}, /*#__PURE__*/React.createElement(DCArtboard, {
  id: "comp-model",
  label: "\u2460 Mental model \u2014 how a catalog is built",
  width: 1420,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrCompMentalModel, null)), /*#__PURE__*/React.createElement(DCArtboard, {
  id: "comp-products",
  label: "\u2461 Content \xB7 Products \u2014 filter as first-class",
  width: 1420,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrCompProductSelection, null)), /*#__PURE__*/React.createElement(DCArtboard, {
  id: "comp-binding",
  label: "\u2462 Free element + smart binding \u2014 the Canva escape hatch",
  width: 1420,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrCompFreeBinding, null)), /*#__PURE__*/React.createElement(DCArtboard, {
  id: "comp-editorial",
  label: "\u2463 Editorial library \u2014 workspace-level, reusable",
  width: 1420,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrCompEditorialLibrary, null)), /*#__PURE__*/React.createElement(DCArtboard, {
  id: "comp-rhythm",
  label: "\u2464 Layout rhythm engine \u2014 template proposes, you adjust",
  width: 1420,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrCompRhythm, null)), /*#__PURE__*/React.createElement(DCArtboard, {
  id: "comp-override",
  label: "\u2465 Per-product override \u2014 break the rhythm for one product",
  width: 1420,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrCompOverride, null)), /*#__PURE__*/React.createElement(DCArtboard, {
  id: "comp-density",
  label: "\u2466 Depth spectrum \u2014 same content, 4 catalogs",
  width: 1420,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrCompDensity, null))), /*#__PURE__*/React.createElement(DCSection, {
  id: "reconcile",
  title: "Reconcile \u2014 composition concepts in the real app shell, light mode",
  subtitle: "The v2a editor structure (top bar \xB7 tabbed sidebar \xB7 canvas \xB7 inspector \xB7 page rail) re-skinned in the paper/purple language we landed on. Same shell, four states."
}, /*#__PURE__*/React.createElement(DCArtboard, {
  id: "rc-shell",
  label: "\u2460 App shell, light mode \u2014 orientation",
  width: 1420,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrReconcileShell, null)), /*#__PURE__*/React.createElement(DCArtboard, {
  id: "rc-content",
  label: "\u2461 Content tab \u2014 product selection promoted to first-class",
  width: 1420,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrReconcileContent, null)), /*#__PURE__*/React.createElement(DCArtboard, {
  id: "rc-binding",
  label: "\u2462 Smart binding popover \u2014 free element bound to a campaign field",
  width: 1420,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrReconcileBinding, null)), /*#__PURE__*/React.createElement(DCArtboard, {
  id: "rc-override",
  label: "\u2463 Per-product override popover \u2014 break the rhythm for one product",
  width: 1420,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrReconcileOverride, null)), /*#__PURE__*/React.createElement(DCArtboard, {
  id: "rc-dark",
  label: "\u2464 Dark mode preview \u2014 same shell, token swap (proof, not committed)",
  width: 900,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrReconcileDark, null))), /*#__PURE__*/React.createElement(DCSection, {
  id: "binding-deep",
  title: "Smart binding \u2014 deep dive",
  subtitle: "The killer concept. Four artboards exploring what makes Produlog a superset of Canva: pattern detection, computed fields, drift review, lifecycle."
}, /*#__PURE__*/React.createElement(DCArtboard, {
  id: "bd-batch",
  label: "\u2460 Batch binding \u2014 Produlog detects the repeating pattern and proposes the mapping",
  width: 1420,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrBindBatch, null)), /*#__PURE__*/React.createElement(DCArtboard, {
  id: "bd-computed",
  label: "\u2461 Computed field \u2014 expression builder with live preview, optional save as workspace field",
  width: 1420,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrBindComputed, null)), /*#__PURE__*/React.createElement(DCArtboard, {
  id: "bd-drift",
  label: "\u2462 Data drift \u2014 Database changed, review and accept per binding",
  width: 1420,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrBindDrift, null)), /*#__PURE__*/React.createElement(DCArtboard, {
  id: "bd-lifecycle",
  label: "\u2463 Lifecycle \u2014 Live \xB7 Freeze \xB7 Unbind \xB7 Re-bind, plus broken-binding recovery",
  width: 1420,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrBindLifecycle, null))), /*#__PURE__*/React.createElement(DCSection, {
  id: "onboarding",
  title: "First-run \u2014 spreadsheet in, catalog out",
  subtitle: "The full promise demonstrated in 5 screens. From an empty workspace to a finished catalog by step 5. CSV / Shopify / Squarespace all converge to the same flow after sign-in."
}, /*#__PURE__*/React.createElement(DCArtboard, {
  id: "ob-source",
  label: "\u2460 Source picker \u2014 CSV is fastest, but Shopify / Squarespace / Etsy / Woo / Airtable all work",
  width: 1380,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrObSource, null)), /*#__PURE__*/React.createElement(DCArtboard, {
  id: "ob-map",
  label: "\u2461 Column mapping \u2014 6 of 7 auto-detected, friendly questions for the rest",
  width: 1380,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrObMap, null)), /*#__PURE__*/React.createElement(DCArtboard, {
  id: "ob-review",
  label: "\u2462 Magic moment \u2014 'we see 312 products in 4 categories' with friendly issue callout",
  width: 1380,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrObReview, null)), /*#__PURE__*/React.createElement(DCArtboard, {
  id: "ob-template",
  label: "\u2463 Template picker \u2014 every preview shows YOUR products, not stock photos",
  width: 1380,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrObTemplate, null)), /*#__PURE__*/React.createElement(DCArtboard, {
  id: "ob-voila",
  label: "\u2464 Voil\xE0 \u2014 first catalog rendered, the wizard falls away into the editor",
  width: 1420,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrObVoila, null))), /*#__PURE__*/React.createElement(DCSection, {
  id: "image-library",
  title: "Image library \u2014 smart structure + AI cleanup",
  subtitle: "The Assets tab as a first-class workspace. Auto-organized by product / category / campaign, with AI tools that turn phone photos into studio shots. Bridges back into catalogs through Smart import."
}, /*#__PURE__*/React.createElement(DCArtboard, {
  id: "il-overview",
  label: "\u2460 Library overview \u2014 smart groups + tags + 'needs attention', no folder-building required",
  width: 1420,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrLibrary, null)), /*#__PURE__*/React.createElement(DCArtboard, {
  id: "il-bg",
  label: "\u2461 Background editor \u2014 swap to studio white, sand, marble, ink, or custom prompt",
  width: 1420,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrLibBackground, null)), /*#__PURE__*/React.createElement(DCArtboard, {
  id: "il-phone",
  label: "\u2462 Phone photo \u2192 product photo \u2014 trained on YOUR existing studio shots",
  width: 1420,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrLibPhone, null)), /*#__PURE__*/React.createElement(DCArtboard, {
  id: "il-smart",
  label: "\u2463 Smart import \u2014 'P1 from library' as a rule for 47 products, with coverage check",
  width: 1420,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrLibSmartImport, null))), /*#__PURE__*/React.createElement(DCSection, {
  id: "ai-thread",
  title: "AI as a thread \u2014 not a section",
  subtitle: "AI isn't a feature, it's a verb. The same \u2726 affordance lives next to every editable field; a \u2318K bar accepts natural language; batches are reviewable; and behind it all is one credit currency mapping to several GenAI providers."
}, /*#__PURE__*/React.createElement(DCArtboard, {
  id: "ai-inline",
  label: "\u2460 AI inline in Source of Truth \u2014 \u2726 per cell, rewrite suggestion appears in place",
  width: 1480,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrAiInline, null)), /*#__PURE__*/React.createElement(DCArtboard, {
  id: "ai-ask",
  label: "\u2461 Ask Produlog (\u2318K) \u2014 natural-language commands across data, images, catalogs, destinations",
  width: 1480,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrAiCommandBar, null)), /*#__PURE__*/React.createElement(DCArtboard, {
  id: "ai-batch",
  label: "\u2462 AI batch \u2014 translate 47 descriptions to Swedish, mid-run, with diff review",
  width: 1480,
  height: ART_H
}, /*#__PURE__*/React.createElement(ScrAiBatch, null)), /*#__PURE__*/React.createElement(DCArtboard, {
  id: "ai-arch",
  label: "\u2463 Architecture \u2014 internal reference: providers, costs, caching, BYOK plan",
  width: 1320,
  height: 920
}, /*#__PURE__*/React.createElement(ScrAiArchitecture, null))));
ReactDOM.createRoot(document.getElementById('root')).render(/*#__PURE__*/React.createElement(App, null));
})();