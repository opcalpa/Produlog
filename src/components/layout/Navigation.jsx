import { useState, useRef, useEffect } from 'react';
import { NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '../../lib/supabase';

export default function Navigation() {
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const isTable = location.pathname === '/';
  const currentView = searchParams.get('view') || 'all';

  // Close dropdown on outside click
  useEffect(() => {
    if (!open) return;
    function handleClick(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  function handleNav(view) {
    setOpen(false);
    navigate(view === 'all' ? '/' : `/?view=${view}`);
  }

  const linkClass = (active) =>
    `px-4 py-2 rounded-md text-sm font-medium transition-colors ${
      active
        ? 'bg-indigo-600 text-white'
        : 'text-gray-600 hover:bg-gray-100'
    }`;

  const viewLabel = isTable && currentView !== 'all'
    ? currentView === 'products' ? 'Products' : 'Categories'
    : 'Tables';

  return (
    <nav className="bg-white border-b border-gray-200 px-6 py-3 flex items-center gap-2 sticky top-0 z-40">
      <span className="text-lg font-bold text-indigo-600 mr-6">Produlog</span>

      {/* Table dropdown */}
      <div className="relative" ref={dropdownRef}>
        <button
          onClick={() => setOpen(!open)}
          className={`${linkClass(isTable)} inline-flex items-center gap-1`}
        >
          {viewLabel}
          <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor" className={`transition-transform ${open ? 'rotate-180' : ''}`}>
            <path d="M4.427 6.427a.75.75 0 0 1 1.06-.073L8 8.572l2.513-2.218a.75.75 0 1 1 .994 1.125l-3 2.647a.75.75 0 0 1-.994 0l-3-2.647a.75.75 0 0 1-.086-1.052z" />
          </svg>
        </button>
        {open && (
          <div className="absolute left-0 top-full mt-1 bg-white border border-gray-200 rounded-md shadow-lg py-1 min-w-[180px] z-50">
            <button
              onClick={() => handleNav('all')}
              className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-50 flex items-center justify-between ${
                isTable && currentView === 'all' ? 'text-indigo-600 font-medium' : 'text-gray-700'
              }`}
            >
              All Tables
              {isTable && currentView === 'all' && <span className="text-indigo-500">✓</span>}
            </button>
            <button
              onClick={() => handleNav('products')}
              className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-50 flex items-center justify-between ${
                isTable && currentView === 'products' ? 'text-indigo-600 font-medium' : 'text-gray-700'
              }`}
            >
              Product Table
              {isTable && currentView === 'products' && <span className="text-indigo-500">✓</span>}
            </button>
            <button
              onClick={() => handleNav('categories')}
              className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-50 flex items-center justify-between ${
                isTable && currentView === 'categories' ? 'text-indigo-600 font-medium' : 'text-gray-700'
              }`}
            >
              Category Table
              {isTable && currentView === 'categories' && <span className="text-indigo-500">✓</span>}
            </button>
          </div>
        )}
      </div>

      <NavLink to="/catalog" className={({ isActive }) => linkClass(isActive)}>
        Catalog
      </NavLink>

      <NavLink to="/images" className={({ isActive }) => linkClass(isActive)}>
        Images
      </NavLink>

      <div className="ml-auto flex items-center gap-2">
        <NavLink to="/profile" className={({ isActive }) => linkClass(isActive)} title="Profile">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
        </NavLink>
        <button
          onClick={() => supabase.auth.signOut()}
          className="text-xs text-gray-400 hover:text-red-500 px-2 py-1 transition-colors"
          title="Sign out"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
        </button>
      </div>
    </nav>
  );
}
