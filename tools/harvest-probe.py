"""OBEROENDE PLATTFORMSTEST — vad kan vi hamta ur en butiks-URL, utan browser?

Matter varje komponent en full katalog behover, over manga butiker och manga
plattformar. Ingen browser-rendering, ingen modell: bara fetch + parse, alltsa
det som ar gratis och aldrig kan fastna i en renderingsko.

Per butik:
  produkter      Shopify /products.json, annars JSON-LD Product, annars 0
  produktbilder  antal bilder pa de hamtade produkterna
  miljobilder    filnamn som skvallrar om lifestyle/kampanj/lookbook
  logga          JSON-LD Organization.logo, <link rel=icon>, header-img
  om-text        varumarkesberattelsen (plattformsoberoende regel)
  om-bild        bildkandidater pa om-sidan
  webb-url       kanonisk adress
  socialt        instagram/facebook/tiktok/youtube/linkedin/pinterest/x
  adress         JSON-LD PostalAddress, annars sidfotsregex
  e-post         mailto: — hello@/info@/order@ prioriteras
"""
import re, sys, json, urllib.request, urllib.parse, concurrent.futures

UA = {'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/151 Safari/537.36',
      'Accept-Language': 'en;q=0.9'}
TAG = re.compile(r'<[^>]+>')
LINK = re.compile(r'<a\b[^>]*href=["\']([^"\']+)["\'][^>]*>(.*?)</a>', re.S | re.I)
ABOUT = re.compile(r'\b(about\s?us|about|our story|vår historia|om oss|the story|who we are)\b', re.I)
NOISE = re.compile(r'\b(shipping|delivery|returns?|refunds?|cookies?|privacy|terms|VAT|duties|payment|newsletter|subscribe|credit card|klarna|frakt|retur|villkor|integritet|copyright|all rights reserved)\b', re.I)
CODE = re.compile(r'[{};]|function\s|var\s|=>|\|\||self\.__')
MOOD = re.compile(r'(lifestyle|campaign|lookbook|editorial|mood|story|banner|hero|wearing|model)', re.I)
SOCIAL = {
    'instagram': r'instagram\.com/([A-Za-z0-9_.]+)',
    'facebook': r'facebook\.com/([A-Za-z0-9_.\-]+)',
    'tiktok': r'tiktok\.com/@([A-Za-z0-9_.]+)',
    'youtube': r'youtube\.com/(@?[A-Za-z0-9_\-/]+)',
    'linkedin': r'linkedin\.com/(?:company|in)/([A-Za-z0-9_\-]+)',
    'pinterest': r'pinterest\.[a-z.]+/([A-Za-z0-9_\-]+)',
    'twitter': r'(?:twitter|x)\.com/([A-Za-z0-9_]+)',
}
ENT = [('&amp;', '&'), ('&#39;', "'"), ('&rsquo;', '’'), ('&nbsp;', ' '), ('&quot;', '"'),
       ('&ndash;', '–'), ('&mdash;', '—'), ('&#x27;', "'"), ('&#x2F;', '/')]


def get(url, timeout=25, binary=False):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        raw = r.read()
    return raw if binary else raw.decode('utf-8', 'ignore')


def deent(t):
    for a, b in ENT:
        t = t.replace(a, b)
    return re.sub(r'\s+', ' ', t).strip()


def jsonld(html):
    """Alla JSON-LD-block. Plattformsoberoende: Shopify, Woo, Squarespace,
    Centra och de flesta huvudlosa sajter skriver samma schema.org."""
    out = []
    for m in re.findall(r'<script[^>]+type=["\']application/ld\+json["\'][^>]*>(.*?)</script>', html, re.S | re.I):
        try:
            d = json.loads(m.strip())
        except Exception:
            continue
        out.extend(d if isinstance(d, list) else [d])
    # @graph packar ofta in allt
    flat = []
    for d in out:
        if isinstance(d, dict) and '@graph' in d and isinstance(d['@graph'], list):
            flat.extend(d['@graph'])
        else:
            flat.append(d)
    return [d for d in flat if isinstance(d, dict)]


def of_type(nodes, t):
    return [n for n in nodes if t.lower() in str(n.get('@type', '')).lower()]


# ── komponenter ────────────────────────────────────────────────────────────
def products(base, home_html):
    """1. Shopify-feed. 2. JSON-LD Product pa startsidan/kollektion."""
    try:
        d = json.loads(get(base.rstrip('/') + '/products.json?limit=250'))
        ps = d.get('products') or []
        if ps:
            imgs = sum(len(p.get('images') or []) for p in ps)
            mood = sum(1 for p in ps for i in (p.get('images') or []) if MOOD.search(i.get('src', '')))
            priced = sum(1 for p in ps if (p.get('variants') or [{}])[0].get('price'))
            return {'source': 'shopify-json', 'count': len(ps), 'images': imgs,
                    'mood_images': mood, 'with_price': priced}
    except Exception:
        pass
    nodes = jsonld(home_html)
    prods = of_type(nodes, 'Product')
    if prods:
        return {'source': 'jsonld', 'count': len(prods), 'images': sum(1 for p in prods if p.get('image')),
                'mood_images': 0, 'with_price': sum(1 for p in prods if p.get('offers'))}
    return {'source': None, 'count': 0, 'images': 0, 'mood_images': 0, 'with_price': 0}


def logo(base, home_html):
    for org in of_type(jsonld(home_html), 'Organization'):
        lg = org.get('logo')
        if isinstance(lg, dict):
            lg = lg.get('url')
        if lg:
            return {'found': True, 'from': 'jsonld', 'src': lg}
    m = re.search(r'<img\b[^>]*(?:src|data-src)=["\']([^"\']*logo[^"\']*)["\']', home_html, re.I)
    if m:
        return {'found': True, 'from': 'img-name', 'src': m.group(1)[:120]}
    m = re.search(r'<link[^>]+rel=["\'][^"\']*icon[^"\']*["\'][^>]*href=["\']([^"\']+)', home_html, re.I)
    if m:
        return {'found': True, 'from': 'favicon', 'src': m.group(1)[:120]}
    return {'found': False, 'from': None, 'src': None}


def about_url(home, base):
    exact, loose = None, None
    for href, label in LINK.findall(home):
        txt = TAG.sub(' ', label).strip()
        if not (ABOUT.search(txt) or re.search(r'/(pages/)?(about|our-story|om-oss)', href, re.I)):
            continue
        full = urllib.parse.urljoin(base, href)
        path = urllib.parse.urlparse(full).path.rstrip('/')
        # 🔑 Asket-fallet: /about/the-capsule-wardrobe vann over /about.
        # Fardre den GRUNDASTE traffen.
        if re.search(r'/(about|about-us|our-story)$', path, re.I):
            if exact is None or len(path) < len(urllib.parse.urlparse(exact).path):
                exact = full
        elif loose is None:
            loose = full
    return exact or loose


def story(html):
    body = re.sub(r'<(script|style|noscript|svg|nav|header|footer|form)\b.*?</\1>', ' ', html, flags=re.S | re.I)
    body = re.sub(r'<br\s*/?>', ' ', body, flags=re.I)
    chunks = []
    for raw in re.findall(r'>([^<>]{120,900})<', body):
        t = deent(raw)
        if len(t) < 120 or CODE.search(t) or NOISE.search(t) or t.count(' ') < 15:
            continue
        if t not in chunks:
            chunks.append(t)
    if not chunks:
        return None
    heads = [deent(TAG.sub(' ', m)) for m in re.findall(r'<h[1-6]\b[^>]*>(.*?)</h[1-6]>', body, re.S | re.I)]
    heads = [h for h in heads if 3 <= len(h) <= 90 and not NOISE.search(h)]
    text = '\n\n'.join(chunks[:3])
    return {'heading': heads[0] if heads else '', 'chars': len(text), 'text': text}


def page_images(html, base):
    out, seen = [], set()
    body = re.sub(r'<(script|style|noscript|header|footer|nav)\b.*?</\1>', ' ', html, flags=re.S | re.I)
    for src in re.findall(r'<img\b[^>]+(?:src|data-src|data-srcset)=["\']([^"\']+)["\']', body, re.I):
        src = src.replace('&amp;', '&').split(' ')[0]
        if re.search(r'flags?/|icon|logo|sprite|\.svg|_(\d{1,3})x(\d{1,3})?_crop|placeholder', src, re.I):
            continue
        full = ('https:' + src) if src.startswith('//') else urllib.parse.urljoin(base, src)
        k = re.sub(r'\?.*$', '', full)
        if k in seen:
            continue
        seen.add(k)
        out.append(full)
    return out


def contact(base, home_html, extra_html=''):
    both = home_html + extra_html
    res = {'website': base, 'social': {}, 'address': None, 'email': None, 'phone': None}
    for name, pat in SOCIAL.items():
        m = re.search(pat, both, re.I)
        if m and m.group(1).lower() not in ('sharer', 'share', 'intent', 'home', 'plugins'):
            res['social'][name] = m.group(0)
    nodes = jsonld(both)
    for org in of_type(nodes, 'Organization') + of_type(nodes, 'LocalBusiness') + of_type(nodes, 'Store'):
        a = org.get('address')
        if isinstance(a, dict):
            parts = [a.get('streetAddress'), a.get('postalCode'), a.get('addressLocality'), a.get('addressCountry')]
            parts = [str(p) for p in parts if p]
            if parts:
                res['address'] = ', '.join(parts)
        if org.get('email') and not res['email']:
            res['email'] = str(org['email']).replace('mailto:', '')
        if org.get('telephone') and not res['phone']:
            res['phone'] = str(org['telephone'])
        cp = org.get('contactPoint')
        cps = cp if isinstance(cp, list) else [cp] if isinstance(cp, dict) else []
        for c in cps:
            if c.get('email') and not res['email']:
                res['email'] = str(c['email']).replace('mailto:', '')
            if c.get('telephone') and not res['phone']:
                res['phone'] = str(c['telephone'])
    if not res['email']:
        mails = re.findall(r'mailto:([A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,})', both)
        mails += re.findall(r'\b([A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,})\b', both)
        rank = lambda m: (0 if re.match(r'(hello|hej|order|shop|contact|support|info|kundtjanst|care)@', m, re.I) else 1, len(m))
        mails = [m for m in mails if not re.search(r'(sentry|example|wixpress|\.png|\.jpg)', m, re.I)]
        if mails:
            res['email'] = sorted(set(mails), key=rank)[0]
    if not res['address']:
        m = re.search(r'([A-ZÅÄÖ][\wåäöÅÄÖ.\- ]{3,40}(?:gatan|vägen|gata|väg|street|str\.|road|allé|torg)\s*\d+[^<,]{0,12})[,<\s]{1,4}(\d{3}\s?\d{2})?\s*([A-ZÅÄÖ][\wåäöÅÄÖ\- ]{2,30})?', both)
        if m:
            res['address'] = deent(' '.join(p for p in m.groups() if p))[:90]
    return res


def probe(site):
    base = 'https://' + site.replace('https://', '').replace('http://', '').rstrip('/')
    r = {'site': site}
    try:
        home = get(base)
    except Exception as e:
        return {'site': site, 'error': f'home: {type(e).__name__}'}
    r['products'] = products(base, home)
    r['logo'] = logo(base, home)
    au = about_url(home, base)
    r['about_url'] = au
    about_html = ''
    if au:
        try:
            about_html = get(au)
            r['story'] = story(about_html)
            r['about_images'] = page_images(about_html, au)[:5]
        except Exception as e:
            r['story'] = None
            r['about_error'] = type(e).__name__
    else:
        r['story'] = None
        r['about_images'] = []
    r['contact'] = contact(base, home, about_html)
    return r


SITES = sys.argv[1:] or []
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
    results = list(ex.map(probe, SITES))
print(json.dumps(results, ensure_ascii=False, indent=1))
