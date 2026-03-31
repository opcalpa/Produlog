import { useState, useRef } from 'react'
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
  const contactRef = useRef(null)

  function handleSubmit(e) {
    e.preventDefault()
    onSubmit({ email, password, isSignUp })
  }

  return (
    <div className="min-h-screen bg-white text-gray-900 overflow-x-hidden">
      {/* Nav */}
      <nav className="fixed top-0 w-full z-50 bg-white/80 backdrop-blur-md border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <img src="/logo.png" alt="Produlog" className="w-8 h-8" />
            <span className="text-xl font-semibold tracking-tight">Produlog</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => contactRef.current?.scrollIntoView({ behavior: 'smooth' })}
              className="text-sm text-gray-500 hover:text-gray-900 transition-colors px-3 py-2"
            >
              Contact
            </button>
            <button
              onClick={() => setShowLogin(true)}
              className="text-sm text-gray-600 hover:text-gray-900 transition-colors px-4 py-2"
            >
              Log in
            </button>
            <button
              onClick={() => { setShowLogin(true); setIsSignUp(true); }}
              className="text-sm bg-gray-900 text-white px-5 py-2.5 rounded-full hover:bg-gray-800 transition-colors"
            >
              Get started
            </button>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="pt-40 pb-24 px-6">
        <div className="max-w-5xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-blue-50 text-blue-700 rounded-full text-xs font-medium mb-8">
            <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-pulse" />
            AI-powered product management
          </div>
          <h1 className="text-6xl sm:text-7xl lg:text-8xl font-semibold tracking-tight leading-[0.95] mb-8">
            Product catalogs,
            <br />
            <span className="text-blue-600">instantly.</span>
          </h1>
          <p className="text-xl sm:text-2xl text-gray-500 max-w-2xl leading-relaxed mb-12">
            Gather all your product data in one place. Create brand-aligned catalogs in seconds. Share with anyone, anywhere.
          </p>
          <div className="flex flex-wrap gap-4">
            <button
              onClick={() => { setShowLogin(true); setIsSignUp(true); }}
              className="group bg-gray-900 text-white px-8 py-4 rounded-full text-base font-medium hover:bg-gray-800 transition-all hover:shadow-lg hover:shadow-gray-900/20"
            >
              Start for free
              <span className="inline-block ml-2 transition-transform group-hover:translate-x-1">&rarr;</span>
            </button>
            <button
              onClick={() => navigate('/demo')}
              className="px-8 py-4 rounded-full text-base font-medium text-blue-600 border border-blue-200 hover:border-blue-300 hover:bg-blue-50 transition-all"
            >
              Try Demo
            </button>
            <a
              href="#features"
              className="px-8 py-4 rounded-full text-base font-medium text-gray-600 border border-gray-200 hover:border-gray-300 hover:bg-gray-50 transition-all"
            >
              See how it works
            </a>
          </div>
        </div>
      </section>

      {/* Product preview */}
      <section className="px-6 pb-32">
        <div className="max-w-6xl mx-auto">
          <div className="relative rounded-2xl overflow-hidden bg-gradient-to-br from-gray-50 to-gray-100 border border-gray-200 shadow-2xl shadow-gray-200/50">
            <div className="absolute inset-0 bg-gradient-to-tr from-blue-50/50 via-transparent to-purple-50/30" />
            <div className="relative p-8 sm:p-12">
              {/* Mock UI */}
              <div className="bg-white rounded-xl shadow-lg border border-gray-100 overflow-hidden">
                {/* Mock nav bar */}
                <div className="border-b border-gray-100 px-6 py-3 flex items-center gap-4">
                  <div className="flex gap-1.5">
                    <div className="w-3 h-3 rounded-full bg-red-400" />
                    <div className="w-3 h-3 rounded-full bg-yellow-400" />
                    <div className="w-3 h-3 rounded-full bg-green-400" />
                  </div>
                  <div className="flex gap-6 ml-4">
                    <span className="text-xs font-medium text-blue-600">Tables</span>
                    <span className="text-xs text-gray-400">Catalog</span>
                    <span className="text-xs text-gray-400">Images</span>
                  </div>
                </div>
                {/* Mock table — responsive: hide SKU + Category on mobile */}
                <div className="p-4 sm:p-6 overflow-x-auto">
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 sm:gap-3 mb-3 min-w-0">
                    <div className="hidden sm:block text-xs font-semibold text-gray-400 uppercase tracking-wider">SKU</div>
                    <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Product</div>
                    <div className="hidden sm:block text-xs font-semibold text-gray-400 uppercase tracking-wider">Category</div>
                    <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Price</div>
                    <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Status</div>
                  </div>
                  {[
                    ['PL-001', 'Minimal Desk Lamp', 'Lighting', '$129', 'Active'],
                    ['PL-002', 'Oak Coffee Table', 'Furniture', '$449', 'Active'],
                    ['PL-003', 'Ceramic Vase Set', 'Decor', '$89', 'Draft'],
                    ['PL-004', 'Linen Throw Pillow', 'Textiles', '$59', 'Active'],
                  ].map(([sku, name, cat, price, status]) => (
                    <div key={sku} className="grid grid-cols-3 sm:grid-cols-5 gap-2 sm:gap-3 py-2.5 border-t border-gray-50 min-w-0">
                      <span className="hidden sm:block text-xs text-gray-400 font-mono truncate">{sku}</span>
                      <span className="text-sm text-gray-800 font-medium truncate">{name}</span>
                      <span className="hidden sm:block text-xs text-gray-500 truncate">{cat}</span>
                      <span className="text-sm text-gray-700">{price}</span>
                      <span className={`text-xs font-medium ${status === 'Active' ? 'text-emerald-600' : 'text-amber-500'}`}>{status}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="px-6 pb-32">
        <div className="max-w-6xl mx-auto">
          <p className="text-xs font-semibold uppercase tracking-widest text-blue-600 mb-4">Everything you need</p>
          <h2 className="text-4xl sm:text-5xl font-semibold tracking-tight mb-20">
            From data to catalog
            <br />in one workflow.
          </h2>

          <div className="grid sm:grid-cols-3 gap-12">
            {[
              {
                icon: (
                  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3.375 19.5h17.25m-17.25 0a1.125 1.125 0 0 1-1.125-1.125M3.375 19.5h7.5c.621 0 1.125-.504 1.125-1.125m-9.75 0V5.625m0 12.75v-1.5c0-.621.504-1.125 1.125-1.125m18.375 2.625V5.625m0 12.75c0 .621-.504 1.125-1.125 1.125m1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125m0 3.75h-7.5A1.125 1.125 0 0 1 12 18.375m9.75-12.75c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125m19.5 0v1.5c0 .621-.504 1.125-1.125 1.125M2.25 5.625v1.5c0 .621.504 1.125 1.125 1.125m0 0h17.25m-17.25 0h7.5c.621 0 1.125.504 1.125 1.125M3.375 8.25c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125m17.25-3.75h-7.5c-.621 0-1.125.504-1.125 1.125m8.625-1.125c.621 0 1.125.504 1.125 1.125v1.5c0 .621-.504 1.125-1.125 1.125m-17.25 0h7.5m-7.5 0c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125M12 10.875v-1.5m0 1.5c0 .621-.504 1.125-1.125 1.125M12 10.875c0 .621.504 1.125 1.125 1.125m-2.25 0c.621 0 1.125.504 1.125 1.125M13.125 12h7.5m-7.5 0c-.621 0-1.125.504-1.125 1.125M20.625 12c.621 0 1.125.504 1.125 1.125v1.5c0 .621-.504 1.125-1.125 1.125m-17.25 0h7.5M12 14.625v-1.5m0 1.5c0 .621-.504 1.125-1.125 1.125M12 14.625c0 .621.504 1.125 1.125 1.125m-2.25 0c.621 0 1.125.504 1.125 1.125m0 0v1.5c0 .621-.504 1.125-1.125 1.125M2.25 12c0-.621.504-1.125 1.125-1.125" />
                  </svg>
                ),
                title: 'Centralized data',
                desc: 'All your product information in structured, searchable tables. Import from CSV or build from scratch.'
              },
              {
                icon: (
                  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9.53 16.122a3 3 0 0 0-5.78 1.128 2.25 2.25 0 0 1-2.4 2.245 4.5 4.5 0 0 0 8.4-2.245c0-.399-.078-.78-.22-1.128Zm0 0a15.998 15.998 0 0 0 3.388-1.62m-5.043-.025a15.994 15.994 0 0 1 1.622-3.395m3.42 3.42a15.995 15.995 0 0 0 4.764-4.648l3.876-5.814a1.151 1.151 0 0 0-1.597-1.597L14.146 6.32a15.996 15.996 0 0 0-4.649 4.763m3.42 3.42a6.776 6.776 0 0 0-3.42-3.42" />
                  </svg>
                ),
                title: 'Brand-aligned catalogs',
                desc: 'Six design presets, custom brand kits, master elements. Your catalogs match your brand — every time.'
              },
              {
                icon: (
                  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15a4.5 4.5 0 0 0 4.5 4.5H18a3.75 3.75 0 0 0 1.332-7.257 3 3 0 0 0-3.758-3.848 5.25 5.25 0 0 0-10.233 2.33A4.502 4.502 0 0 0 2.25 15Z" />
                  </svg>
                ),
                title: 'Cloud synced',
                desc: 'Your data is always safe and accessible. Work from any device with automatic cloud synchronization.'
              },
            ].map(({ icon, title, desc }) => (
              <div key={title} className="group">
                <div className="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center text-gray-600 mb-5 group-hover:bg-blue-50 group-hover:text-blue-600 transition-colors">
                  {icon}
                </div>
                <h3 className="text-lg font-semibold mb-2">{title}</h3>
                <p className="text-gray-500 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Workflow section */}
      <section className="px-6 pb-32">
        <div className="max-w-6xl mx-auto">
          <div className="bg-gray-950 rounded-3xl p-12 sm:p-16 text-white">
            <p className="text-xs font-semibold uppercase tracking-widest text-blue-400 mb-4">How it works</p>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight mb-16">Three steps to your catalog.</h2>
            <div className="grid sm:grid-cols-3 gap-12">
              {[
                { step: '01', title: 'Add your products', desc: 'Import a CSV or enter data directly into the product table. Add images from the media library.' },
                { step: '02', title: 'Design your catalog', desc: 'Choose a preset, apply your brand kit, drag pages into order. Undo anything with Ctrl+Z.' },
                { step: '03', title: 'Export & share', desc: 'Export as PDF or share via link. Your catalog stays updated as your data changes.' },
              ].map(({ step, title, desc }) => (
                <div key={step}>
                  <span className="text-sm font-mono text-blue-400 mb-4 block">{step}</span>
                  <h3 className="text-lg font-semibold mb-3">{title}</h3>
                  <p className="text-gray-400 leading-relaxed text-sm">{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-6 pb-32">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-4xl sm:text-5xl font-semibold tracking-tight mb-6">
            Ready to build your
            <br />product catalog?
          </h2>
          <p className="text-xl text-gray-500 mb-10">Start free. No credit card required.</p>
          <button
            onClick={() => { setShowLogin(true); setIsSignUp(true); }}
            className="group bg-blue-600 text-white px-10 py-4 rounded-full text-base font-medium hover:bg-blue-700 transition-all hover:shadow-lg hover:shadow-blue-600/25"
          >
            Get started now
            <span className="inline-block ml-2 transition-transform group-hover:translate-x-1">&rarr;</span>
          </button>
        </div>
      </section>

      {/* Contact */}
      <section ref={contactRef} id="contact" className="px-6 py-24 bg-gray-50">
        <div className="max-w-lg mx-auto">
          <h2 className="text-3xl font-semibold tracking-tight text-center mb-3">Get in touch</h2>
          <p className="text-gray-500 text-center mb-8">Questions, feedback, or just want to say hello? We'd love to hear from you.</p>

          {contactSent ? (
            <div className="text-center py-12">
              <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-green-50 flex items-center justify-center">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2"><polyline points="20 6 9 17 4 12" /></svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-800 mb-2">Message sent!</h3>
              <p className="text-sm text-gray-500">We'll get back to you at <strong>{contactEmail}</strong> as soon as possible.</p>
            </div>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!contactEmail || !contactMessage) return;
                setContactSending(true);
                // Send via mailto fallback (works without backend)
                // In production, replace with Supabase Edge Function or email API
                try {
                  const subject = encodeURIComponent(`Produlog Contact: ${contactEmail}`);
                  const body = encodeURIComponent(`From: ${contactEmail}\n\n${contactMessage}`);
                  window.location.href = `mailto:hello@getprodulog.com?subject=${subject}&body=${body}`;
                  // Also try to store in Supabase if available
                  try {
                    const { supabase } = await import('../../lib/supabase');
                    await supabase.from('contact_messages').insert({
                      email: contactEmail,
                      message: contactMessage,
                    });
                  } catch {}
                  setContactSent(true);
                } catch {
                  setContactSent(true);
                }
                setContactSending(false);
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full border border-gray-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Message</label>
                <textarea
                  required
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  placeholder="Tell us what's on your mind..."
                  rows={4}
                  className="w-full border border-gray-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
                />
              </div>
              <button
                type="submit"
                disabled={contactSending}
                className="w-full bg-gray-900 text-white py-3 rounded-xl text-sm font-medium hover:bg-gray-800 transition-colors disabled:opacity-50"
              >
                {contactSending ? 'Sending...' : 'Send message'}
              </button>
              <p className="text-center text-xs text-gray-400">
                Or email us directly at <a href="mailto:hello@getprodulog.com" className="text-blue-600 hover:underline">hello@getprodulog.com</a>
              </p>
            </form>
          )}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-100 px-6 py-12">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <img src="/logo.png" alt="Produlog" className="w-6 h-6" />
            <span className="text-sm font-medium text-gray-500">Produlog</span>
          </div>
          <div className="flex items-center gap-4">
            <a href="#contact" onClick={(e) => { e.preventDefault(); contactRef.current?.scrollIntoView({ behavior: 'smooth' }); }} className="text-xs text-gray-400 hover:text-gray-600 transition-colors">Contact</a>
            <a href="/privacy-policy" className="text-xs text-gray-400 hover:text-gray-600 transition-colors">Privacy Policy</a>
            <a href="/tos" className="text-xs text-gray-400 hover:text-gray-600 transition-colors">Terms of Service</a>
            <span className="text-xs text-gray-400">&copy; {new Date().getFullYear()} Produlog</span>
          </div>
        </div>
      </footer>

      {/* Login Modal */}
      {showLogin && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowLogin(false)} />
          <form
            onSubmit={handleSubmit}
            className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 p-8 space-y-4"
          >
            <button
              type="button"
              onClick={() => setShowLogin(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
              </svg>
            </button>

            <div className="text-center mb-6">
              <img src="/logo.png" alt="Produlog" className="w-12 h-12 mx-auto mb-4" />
              <h2 className="text-2xl font-semibold">
                {isSignUp ? 'Create your account' : 'Welcome back'}
              </h2>
              <p className="text-sm text-gray-500 mt-1">
                {isSignUp ? 'Start building product catalogs' : 'Sign in to your Produlog account'}
              </p>
            </div>

            {/* Google login */}
            <button
              type="button"
              onClick={onGoogleLogin}
              className="w-full flex items-center justify-center gap-3 border border-gray-200 rounded-xl px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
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
              <span className="text-xs text-gray-400">or</span>
              <div className="flex-1 h-px bg-gray-200" />
            </div>

            <input
              type="email" value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="Email"
              className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-blue-200 focus:border-blue-400 outline-none transition-all"
              required
            />
            <input
              type="password" value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-blue-200 focus:border-blue-400 outline-none transition-all"
              required
            />
            {error && <p className="text-red-500 text-xs bg-red-50 p-3 rounded-xl">{error}</p>}
            {resetSent && <p className="text-green-600 text-xs bg-green-50 p-3 rounded-xl">Password reset email sent! Check your inbox.</p>}
            {!isSignUp && (
              <button
                type="button"
                onClick={async () => {
                  if (!email) return
                  await onForgotPassword(email)
                  setResetSent(true)
                }}
                className="text-xs text-gray-500 hover:text-blue-600 transition-colors"
              >
                Forgot password?
              </button>
            )}
            <button className="w-full bg-gray-900 text-white py-3 rounded-xl hover:bg-gray-800 text-sm font-medium transition-colors">
              {isSignUp ? 'Create account' : 'Sign in'}
            </button>
            <button
              type="button"
              onClick={() => { setIsSignUp(!isSignUp); setResetSent(false); }}
              className="w-full text-xs text-gray-500 hover:text-blue-600 py-1 transition-colors"
            >
              {isSignUp ? 'Already have an account? Sign in' : "Don't have an account? Create one"}
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
