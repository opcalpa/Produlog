import { useState, useRef, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'

export default function LandingPage({ onGoogleLogin, onSubmit, onForgotPassword, error }) {
  const navigate = useNavigate()
  const [showLogin, setShowLogin] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSignUp, setIsSignUp] = useState(false)
  const [resetSent, setResetSent] = useState(false)
  const [contactEmail, setContactEmail] = useState('')
  const [contactMessage, setContactMessage] = useState('')
  const [contactSent, setContactSent] = useState(false)
  const [contactSending, setContactSending] = useState(false)
  const [previewTab, setPreviewTab] = useState('tables')
  const [hasUserClickedTab, setHasUserClickedTab] = useState(false)
  const previewRef = useRef(null)
  const contactRef = useRef(null)

  // Auto-switch to catalog tab when scrolling the preview into view
  useEffect(() => {
    if (hasUserClickedTab) return;
    const el = previewRef.current;
    if (!el) return;
    let switched = false;
    function handleScroll() {
      if (switched || hasUserClickedTab) return;
      const rect = el.getBoundingClientRect();
      const viewH = window.innerHeight;
      // Trigger when the top of the preview reaches the upper 40% of the viewport
      if (rect.top < viewH * 0.4 && rect.bottom > 0) {
        switched = true;
        setPreviewTab('catalog');
        // Switch to images after another 1.5s if still auto
        setTimeout(() => {
          if (!hasUserClickedTab) setPreviewTab('images');
          setTimeout(() => {
            if (!hasUserClickedTab) setPreviewTab('catalog');
          }, 1500);
        }, 1500);
      }
    }
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [hasUserClickedTab]);

  const handleTabClick = useCallback((tab) => {
    setPreviewTab(tab);
    setHasUserClickedTab(true);
  }, []);

  function handleSubmit(e) {
    e.preventDefault()
    onSubmit({ email, password, isSignUp })
  }

  return (
    <div className="min-h-screen bg-white text-gray-900 overflow-x-hidden" style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>
      {/* Nav — Condé Nast style: minimal, uppercase, wide spacing */}
      <nav className="fixed top-0 w-full z-50 bg-white/90 backdrop-blur-md border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <img src="/logo.png" alt="Produlog" className="w-7 h-7" />
            <span className="text-lg font-semibold tracking-tight">Produlog</span>
          </div>
          <div className="hidden sm:flex items-center gap-8">
            <a href="#features" className="text-[11px] uppercase tracking-[0.15em] text-gray-500 hover:text-gray-900 transition-colors">Features</a>
            <a href="#how" className="text-[11px] uppercase tracking-[0.15em] text-gray-500 hover:text-gray-900 transition-colors">How it works</a>
            <button onClick={() => contactRef.current?.scrollIntoView({ behavior: 'smooth' })} className="text-[11px] uppercase tracking-[0.15em] text-gray-500 hover:text-gray-900 transition-colors">Contact</button>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={() => setShowLogin(true)} className="text-[11px] uppercase tracking-[0.12em] text-gray-500 hover:text-gray-900 transition-colors px-3 py-2">
              Log in
            </button>
            <button
              onClick={() => { setShowLogin(true); setIsSignUp(true); }}
              className="text-[11px] uppercase tracking-[0.12em] border border-gray-900 text-gray-900 px-5 py-2 hover:bg-gray-900 hover:text-white transition-all"
            >
              Get started
            </button>
          </div>
        </div>
      </nav>

      {/* Hero — massive serif headline, Condé Nast style */}
      <section className="pt-32 sm:pt-40 pb-16 sm:pb-24 px-6">
        <div className="max-w-5xl mx-auto text-center">
          <h1
            className="text-5xl sm:text-7xl lg:text-[5.5rem] leading-[1.05] mb-8 tracking-tight"
            style={{ fontFamily: "'Playfair Display', Georgia, serif", fontWeight: 400 }}
          >
            Beautiful product catalogs,<br />
            <em className="not-italic" style={{ fontStyle: 'italic' }}>effortlessly.</em>
          </h1>
          <p className="text-base sm:text-lg text-gray-500 max-w-xl mx-auto leading-relaxed mb-12" style={{ fontFamily: "'Inter', sans-serif" }}>
            From product data to publication-ready catalogs in minutes.
            Designed for brands that care about how they present.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <button
              onClick={() => { setShowLogin(true); setIsSignUp(true); }}
              className="group bg-gray-900 text-white px-8 py-3.5 text-[11px] uppercase tracking-[0.15em] hover:bg-gray-800 transition-all"
            >
              Start for free
              <span className="inline-block ml-2 transition-transform group-hover:translate-x-1">&rarr;</span>
            </button>
            <button
              onClick={() => navigate('/demo')}
              className="px-8 py-3.5 text-[11px] uppercase tracking-[0.15em] text-gray-600 border border-gray-300 hover:border-gray-900 hover:text-gray-900 transition-all"
            >
              Try the demo
            </button>
          </div>
        </div>
      </section>

      {/* Interactive product preview */}
      <section ref={previewRef} className="px-6 pb-24 sm:pb-32">
        <div className="max-w-5xl mx-auto">
          <div className="border border-gray-200 overflow-hidden transition-all duration-500">
            {/* Tab bar */}
            <div className="border-b border-gray-100 px-6 py-3 flex items-center gap-4">
              <div className="flex gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full bg-red-400 hover:bg-red-500 transition-colors cursor-default" />
                <div className="w-2.5 h-2.5 rounded-full bg-yellow-400 hover:bg-yellow-500 transition-colors cursor-default" />
                <div className="w-2.5 h-2.5 rounded-full bg-green-400 hover:bg-green-500 transition-colors cursor-default" />
              </div>
              <div className="flex gap-6 ml-4">
                {['tables', 'catalog', 'images'].map((tab) => (
                  <button
                    key={tab}
                    onClick={() => handleTabClick(tab)}
                    className={`text-[10px] uppercase tracking-[0.12em] transition-colors ${
                      previewTab === tab ? 'font-medium text-gray-900' : 'text-gray-400 hover:text-gray-600'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {/* Tab content with transition */}
            <div className="transition-all duration-300 ease-out">
              {/* TABLES tab */}
              {previewTab === 'tables' && (
                <div className="p-4 sm:p-6 overflow-x-auto">
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 sm:gap-3 mb-3 min-w-0">
                    {['SKU', 'Product', 'Category', 'Price', 'Status'].map((h, i) => (
                      <div key={h} className={`text-[10px] uppercase tracking-[0.12em] text-gray-400 ${i === 0 || i === 2 ? 'hidden sm:block' : ''}`}>{h}</div>
                    ))}
                  </div>
                  {[
                    ['PL-001', 'Minimal Desk Lamp', 'Lighting', '$129', 'Active'],
                    ['PL-002', 'Oak Coffee Table', 'Furniture', '$449', 'Active'],
                    ['PL-003', 'Ceramic Vase Set', 'Decor', '$89', 'Draft'],
                    ['PL-004', 'Linen Throw Pillow', 'Textiles', '$59', 'Active'],
                  ].map(([sku, name, cat, price, status]) => (
                    <div key={sku} className="grid grid-cols-3 sm:grid-cols-5 gap-2 sm:gap-3 py-3 border-t border-gray-100 min-w-0 hover:bg-gray-50 transition-colors cursor-default group">
                      <span className="hidden sm:block text-xs text-gray-400 font-mono truncate group-hover:text-gray-600 transition-colors">{sku}</span>
                      <span className="text-sm text-gray-900 truncate">{name}</span>
                      <span className="hidden sm:block text-xs text-gray-500 truncate">{cat}</span>
                      <span className="text-sm text-gray-700 group-hover:font-medium transition-all">{price}</span>
                      <span className={`text-[10px] uppercase tracking-wider font-medium ${status === 'Active' ? 'text-gray-900' : 'text-gray-400'}`}>{status}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* CATALOG tab — editorial lookbook preview */}
              {previewTab === 'catalog' && (
                <div className="p-6 sm:p-8">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-6">
                    {[
                      { name: 'Minimal Desk Lamp', price: '$129', bg: '#f5f0eb' },
                      { name: 'Oak Coffee Table', price: '$449', bg: '#ede8e0' },
                      { name: 'Ceramic Vase Set', price: '$89', bg: '#e8ede8' },
                      { name: 'Linen Throw Pillow', price: '$59', bg: '#eae8f0' },
                      { name: 'Marble Bookends', price: '$199', bg: '#f0ebe5' },
                      { name: 'Brass Wall Sconce', price: '$179', bg: '#e5e8ed' },
                    ].map(({ name, price, bg }) => (
                      <div key={name} className="group cursor-default">
                        <div
                          className="aspect-[3/4] mb-3 overflow-hidden transition-transform duration-500 group-hover:scale-[1.02]"
                          style={{ backgroundColor: bg }}
                        >
                          <div className="w-full h-full flex items-center justify-center">
                            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#c0b8ae" strokeWidth="0.75" className="opacity-40">
                              <rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" />
                            </svg>
                          </div>
                        </div>
                        <p className="text-sm text-gray-900 group-hover:tracking-wide transition-all duration-300" style={{ fontFamily: "'Playfair Display', Georgia, serif" }}>{name}</p>
                        <p className="text-xs text-gray-400 mt-0.5">{price}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* IMAGES tab — image grid preview */}
              {previewTab === 'images' && (
                <div className="p-6 sm:p-8">
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                    {Array.from({ length: 12 }).map((_, i) => {
                      const hues = ['#f5f0eb', '#ede8e0', '#e8ede8', '#eae8f0', '#f0ebe5', '#e5e8ed', '#f2ece4', '#e6ebe8', '#ede6f0', '#f0ede5', '#e8ebed', '#eee8e2'];
                      return (
                        <div
                          key={i}
                          className="aspect-square overflow-hidden group cursor-default transition-transform duration-300 hover:scale-105"
                          style={{ backgroundColor: hues[i] }}
                        >
                          <div className="w-full h-full flex items-center justify-center opacity-30 group-hover:opacity-50 transition-opacity">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" className="text-gray-400">
                              <rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" />
                            </svg>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <p className="text-center text-[10px] uppercase tracking-[0.15em] text-gray-400 mt-4">12 assets in library</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Features — asymmetric editorial layout */}
      <section id="features" className="px-6 pb-24 sm:pb-32">
        <div className="max-w-5xl mx-auto">
          <p className="text-[10px] uppercase tracking-[0.2em] text-gray-400 mb-6">Capabilities</p>
          <h2
            className="text-3xl sm:text-5xl tracking-tight mb-20 max-w-lg"
            style={{ fontFamily: "'Playfair Display', Georgia, serif", fontWeight: 400, lineHeight: 1.15 }}
          >
            Everything you need, nothing you don't.
          </h2>

          <div className="grid sm:grid-cols-3 gap-16">
            {[
              { title: 'Centralized data', desc: 'All your product information in structured, searchable tables. Import from CSV or build from scratch.' },
              { title: 'Brand-aligned catalogs', desc: '19 design templates, custom brand kits, master elements. Your catalogs match your brand — every time.' },
              { title: 'Cloud synced', desc: 'Your data is always safe and accessible. Work from any device with automatic cloud synchronization.' },
            ].map(({ title, desc }) => (
              <div key={title}>
                <h3 className="text-lg font-medium mb-3 tracking-tight">{title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works — dark section, full-bleed like Condé Nast */}
      <section id="how" className="bg-gray-950 text-white py-24 sm:py-32 px-6">
        <div className="max-w-5xl mx-auto">
          <p className="text-[10px] uppercase tracking-[0.2em] text-gray-500 mb-6">How it works</p>
          <h2
            className="text-3xl sm:text-4xl tracking-tight mb-20"
            style={{ fontFamily: "'Playfair Display', Georgia, serif", fontWeight: 400 }}
          >
            Three steps to your catalog.
          </h2>
          <div className="grid sm:grid-cols-3 gap-16">
            {[
              { step: '01', title: 'Add your products', desc: 'Import a CSV or enter data directly. Add images from your library or Unsplash.' },
              { step: '02', title: 'Design your catalog', desc: 'Choose a template, apply your brand colors, arrange pages. Full creative control.' },
              { step: '03', title: 'Export & share', desc: 'Export as PDF or present directly. Your catalog stays updated as your data changes.' },
            ].map(({ step, title, desc }) => (
              <div key={step}>
                <span className="text-[10px] font-mono uppercase tracking-[0.15em] text-gray-500 mb-4 block">{step}</span>
                <h3 className="text-base font-medium mb-3 tracking-tight">{title}</h3>
                <p className="text-sm text-gray-400 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA — italic serif tagline, Condé Nast "We exist to..." style */}
      <section className="py-24 sm:py-32 px-6">
        <div className="max-w-3xl mx-auto text-center">
          <h2
            className="text-3xl sm:text-5xl mb-10 tracking-tight"
            style={{ fontFamily: "'Playfair Display', Georgia, serif", fontWeight: 400, fontStyle: 'italic', lineHeight: 1.2 }}
          >
            Ready to present your
            products beautifully?
          </h2>
          <button
            onClick={() => { setShowLogin(true); setIsSignUp(true); }}
            className="group border border-gray-900 text-gray-900 px-10 py-3.5 text-[11px] uppercase tracking-[0.15em] hover:bg-gray-900 hover:text-white transition-all"
          >
            Get started
            <span className="inline-block ml-2 transition-transform group-hover:translate-x-1">&rarr;</span>
          </button>
        </div>
      </section>

      {/* Contact — clean, minimal */}
      <section ref={contactRef} id="contact" className="px-6 py-24 border-t border-gray-100">
        <div className="max-w-lg mx-auto">
          <h2
            className="text-2xl sm:text-3xl tracking-tight text-center mb-3"
            style={{ fontFamily: "'Playfair Display', Georgia, serif", fontWeight: 400 }}
          >
            Get in touch
          </h2>
          <p className="text-sm text-gray-500 text-center mb-10">Questions, feedback, or partnerships.</p>

          {contactSent ? (
            <div className="text-center py-12">
              <h3 className="text-lg font-medium text-gray-800 mb-2">Message sent.</h3>
              <p className="text-sm text-gray-500">We'll respond at <strong>{contactEmail}</strong> shortly.</p>
            </div>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!contactEmail || !contactMessage) return;
                setContactSending(true);
                try {
                  const subject = encodeURIComponent(`Produlog Contact: ${contactEmail}`);
                  const body = encodeURIComponent(`From: ${contactEmail}\n\n${contactMessage}`);
                  window.location.href = `mailto:hello@getprodulog.com?subject=${subject}&body=${body}`;
                  try {
                    const { supabase } = await import('../../lib/supabase');
                    await supabase.from('contact_messages').insert({ email: contactEmail, message: contactMessage });
                  } catch {}
                  setContactSent(true);
                } catch { setContactSent(true); }
                setContactSending(false);
              }}
              className="space-y-4"
            >
              <input
                type="email" required value={contactEmail} onChange={(e) => setContactEmail(e.target.value)}
                placeholder="Email"
                className="w-full border border-gray-200 px-4 py-3 text-sm focus:outline-none focus:border-gray-900 transition-colors"
              />
              <textarea
                required value={contactMessage} onChange={(e) => setContactMessage(e.target.value)}
                placeholder="Your message..."
                rows={4}
                className="w-full border border-gray-200 px-4 py-3 text-sm focus:outline-none focus:border-gray-900 transition-colors resize-none"
              />
              <button
                type="submit" disabled={contactSending}
                className="w-full bg-gray-900 text-white py-3 text-[11px] uppercase tracking-[0.12em] hover:bg-gray-800 transition-colors disabled:opacity-50"
              >
                {contactSending ? 'Sending...' : 'Send message'}
              </button>
            </form>
          )}
        </div>
      </section>

      {/* Footer — minimal, editorial */}
      <footer className="border-t border-gray-100 px-6 py-10">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <img src="/logo.png" alt="Produlog" className="w-5 h-5 opacity-50" />
            <span className="text-xs text-gray-400">Produlog</span>
          </div>
          <div className="flex items-center gap-6">
            <a href="#contact" onClick={(e) => { e.preventDefault(); contactRef.current?.scrollIntoView({ behavior: 'smooth' }); }} className="text-[10px] uppercase tracking-[0.12em] text-gray-400 hover:text-gray-600 transition-colors">Contact</a>
            <a href="/privacy-policy" className="text-[10px] uppercase tracking-[0.12em] text-gray-400 hover:text-gray-600 transition-colors">Privacy</a>
            <a href="/tos" className="text-[10px] uppercase tracking-[0.12em] text-gray-400 hover:text-gray-600 transition-colors">Terms</a>
            <span className="text-[10px] text-gray-300">&copy; {new Date().getFullYear()}</span>
          </div>
        </div>
      </footer>

      {/* Login Modal — clean, sharp corners (editorial) */}
      {showLogin && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowLogin(false)} />
          <form
            onSubmit={handleSubmit}
            className="relative bg-white shadow-2xl w-full max-w-md mx-4 p-8 space-y-4"
          >
            <button
              type="button" onClick={() => setShowLogin(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
              </svg>
            </button>

            <div className="text-center mb-6">
              <img src="/logo.png" alt="Produlog" className="w-10 h-10 mx-auto mb-4" />
              <h2 className="text-xl" style={{ fontFamily: "'Playfair Display', Georgia, serif" }}>
                {isSignUp ? 'Create your account' : 'Welcome back'}
              </h2>
              <p className="text-xs text-gray-500 mt-2">
                {isSignUp ? 'Start building product catalogs' : 'Sign in to your account'}
              </p>
            </div>

            <button
              type="button" onClick={onGoogleLogin}
              className="w-full flex items-center justify-center gap-3 border border-gray-200 px-4 py-3 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
            >
              <svg width="18" height="18" viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
              </svg>
              Continue with Google
            </button>

            <div className="flex items-center gap-3">
              <div className="flex-1 h-px bg-gray-200" />
              <span className="text-[10px] text-gray-400 uppercase tracking-wider">or</span>
              <div className="flex-1 h-px bg-gray-200" />
            </div>

            <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Email"
              className="w-full border border-gray-200 px-4 py-3 text-sm focus:border-gray-900 outline-none transition-colors" required />
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Password"
              className="w-full border border-gray-200 px-4 py-3 text-sm focus:border-gray-900 outline-none transition-colors" required />

            {error && <p className="text-red-600 text-xs bg-red-50 p-3">{error}</p>}
            {resetSent && <p className="text-green-700 text-xs bg-green-50 p-3">Password reset email sent.</p>}
            {!isSignUp && (
              <button type="button" onClick={async () => { if (!email) return; await onForgotPassword(email); setResetSent(true); }}
                className="text-[10px] text-gray-400 hover:text-gray-900 transition-colors uppercase tracking-wider">
                Forgot password?
              </button>
            )}
            <button className="w-full bg-gray-900 text-white py-3 text-[11px] uppercase tracking-[0.12em] hover:bg-gray-800 transition-colors">
              {isSignUp ? 'Create account' : 'Sign in'}
            </button>
            <button type="button" onClick={() => { setIsSignUp(!isSignUp); setResetSent(false); }}
              className="w-full text-[10px] text-gray-400 hover:text-gray-900 py-1 transition-colors uppercase tracking-wider">
              {isSignUp ? 'Already have an account? Sign in' : "Don't have an account? Create one"}
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
